// Pengirim notifikasi otomatis: kejadian baru di magma_events → warga yang lokasinya terkait
// (lihat notification.helper.js) → Web Push.
//
// - Satu alamat push menerima satu kejadian paling banyak sekali (push_deliveries).
// - Hanya kejadian yang terdeteksi setelah warga berlangganan, dan tidak lebih tua dari 24 jam.
// - Gagal sementara (jaringan, 429, 5xx) dicoba lagi di putaran berikutnya, maks 3 kali.
// - Alamat push kedaluwarsa (404/410) dihapus.
// Log hanya memuat id kejadian dan status HTTP: tidak ada alamat push atau lokasi warga.
const { selectRecipients, buildMessage } = require("../helpers/notification.helper");
const { PushError } = require("./push.sender.service");
const {
  listPendingEvents,
  listSubscriptions,
  markEventNotified,
  readDeliveries,
  saveDelivery,
  deleteSubscriptionById,
} = require("../database/push.database");

const MAX_EVENT_AGE_MS = 24 * 60 * 60 * 1000;
const MAX_ATTEMPTS = 3;
const SEND_BATCH = 10;
const DISPATCH_INTERVAL_MS = 60 * 1000;
// Batas waktu satu kiriman (cadangan bila sender tidak menyerah sendiri): satu alamat push yang
// tidak menjawab tidak boleh menahan notifikasi warga lain.
const SEND_TIMEOUT_MS = 15 * 1000;

const isExpired = (status) => status === 404 || status === 410;
const isTransient = (status) => status === null || status === 429 || status >= 500;

const toPushSubscription = (row) => ({ endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } });

function createNotificationDispatcher({
  config,
  db,
  sender,
  now = Date.now,
  log = console.error,
  timers = { setInterval, clearInterval },
  sendTimeoutMs = SEND_TIMEOUT_MS,
}) {
  let running = null;
  let again = false;
  let interval = null;

  // Kiriman yang melewati batas waktu dianggap gagal jaringan (dicoba lagi di putaran berikutnya).
  function sendWithTimeout(subscription, payload, options) {
    let timer;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new PushError(null)), sendTimeoutMs ?? SEND_TIMEOUT_MS);
    });
    return Promise.race([sender.send(subscription, payload, options), timeout]).finally(() => clearTimeout(timer));
  }

  // → { status: "sent" | "pending" | "failed" | "removed" }
  async function deliver(event, recipient, previous, at) {
    const { subscription } = recipient;
    const attempts = (previous?.attempts ?? 0) + 1;
    const message = buildMessage(event, recipient);
    const record = (status, lastStatus) =>
      saveDelivery(db, { eventId: event.id, subscriptionId: subscription.id, status, attempts, lastStatus, at });
    try {
      await sendWithTimeout(toPushSubscription(subscription), message.payload, {
        urgency: message.urgency,
        topic: `e${event.id}`,
      });
      await record("sent", 201);
      return "sent";
    } catch (err) {
      const status = Number.isInteger(err?.statusCode) ? err.statusCode : null;
      log(`[notifikasi] kejadian ${event.id} gagal dikirim: ${status ? `HTTP ${status}` : "jaringan"}`);
      if (isExpired(status)) {
        await deleteSubscriptionById(db, subscription.id);
        return "removed";
      }
      const retry = isTransient(status) && attempts < MAX_ATTEMPTS;
      await record(retry ? "pending" : "failed", status);
      return retry ? "pending" : "failed";
    }
  }

  async function dispatchEvent(event, subscriptions, at, totals) {
    if (at.getTime() - event.detected_at.getTime() > MAX_EVENT_AGE_MS) {
      await markEventNotified(db, event.id, at);
      return;
    }
    const eligible = subscriptions.filter((s) => s.created_at.getTime() <= event.detected_at.getTime());
    const deliveries = await readDeliveries(db, event.id);
    const todo = selectRecipients(event, eligible, config.push.radiusKm).filter((r) => {
      const previous = deliveries.get(r.subscription.id);
      return !previous || previous.status === "pending";
    });

    let pendingLeft = false;
    for (let i = 0; i < todo.length; i += SEND_BATCH) {
      const batch = todo.slice(i, i + SEND_BATCH);
      const results = await Promise.all(
        batch.map((r) => deliver(event, r, deliveries.get(r.subscription.id), at)),
      );
      results.forEach((result, index) => {
        if (result === "sent") totals.sent += 1;
        if (result === "failed") totals.failed += 1;
        if (result === "pending") pendingLeft = true;
        if (result === "removed") {
          totals.removed += 1;
          const gone = subscriptions.indexOf(batch[index].subscription);
          if (gone !== -1) subscriptions.splice(gone, 1);
        }
      });
    }
    if (!pendingLeft) await markEventNotified(db, event.id, at);
  }

  async function runOnce() {
    const totals = { sent: 0, failed: 0, removed: 0 };
    const events = await listPendingEvents(db);
    if (events.length === 0) return totals;
    const subscriptions = await listSubscriptions(db);
    const at = new Date(now());
    for (const event of events) await dispatchEvent(event, subscriptions, at, totals);
    return totals;
  }

  // Satu putaran berjalan pada satu waktu. Dipanggil saat sedang berjalan → satu putaran lagi
  // setelahnya (kejadian yang masuk di tengah putaran tidak menunggu timer).
  function dispatchPending() {
    if (running) {
      again = true;
      return running;
    }
    running = (async () => {
      let totals;
      do {
        again = false;
        totals = await runOnce();
      } while (again);
      return totals;
    })().finally(() => {
      running = null;
    });
    return running;
  }

  const safeDispatch = () =>
    dispatchPending().catch((err) => log(`[notifikasi] putaran gagal: ${err?.code ?? err?.name ?? "error"}`));

  // Putaran berkala mengulang kiriman yang tertunda dan kejadian yang terlewat saat proses mati.
  function start() {
    stop();
    safeDispatch();
    interval = timers.setInterval(safeDispatch, DISPATCH_INTERVAL_MS);
    interval?.unref?.();
  }

  // Menghentikan timer dan menunggu putaran yang sedang berjalan selesai mencatat kirimannya,
  // agar shutdown tidak meninggalkan kiriman terkirim-tapi-tidak-tercatat (dikirim ulang nanti).
  function stop() {
    if (interval) timers.clearInterval(interval);
    interval = null;
    return running ? running.then(() => {}, () => {}) : Promise.resolve();
  }

  return { dispatchPending, safeDispatch, start, stop };
}

module.exports = { createNotificationDispatcher };
