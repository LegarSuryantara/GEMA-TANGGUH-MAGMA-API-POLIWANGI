const { test, before, beforeEach, after } = require("node:test");
const assert = require("node:assert/strict");
const { createNotificationDispatcher } = require("../api/service/notification.dispatcher.service");
const { PushError } = require("../api/service/push.sender.service");
const { createUser } = require("../api/database/user.database");
const { insertEvents } = require("../api/database/magma.database");
const { upsertSubscription, listSubscriptions } = require("../api/database/push.database");
const { setupTestDb, truncateTables } = require("./helpers/test.db");
const { testConfig } = require("./helpers/test.app");

const HOUR = 60 * 60 * 1000;
const DETECTED_AT = new Date("2026-12-11T03:00:00Z");
const VAPID = {
  VAPID_PUBLIC_KEY: "BPublicKeyUji_-123",
  VAPID_PRIVATE_KEY: "privateKeyUji_-456",
  VAPID_SUBJECT: "mailto:admin@gema.example.id",
};

let db;
let t;
let userCount;
const now = () => t;

before(async () => {
  db = await setupTestDb();
});
beforeEach(async () => {
  await truncateTables(db);
  t = DETECTED_AT.getTime() + 60 * 1000;
  userCount = 0;
});
after(() => db.destroy());

// Pengirim palsu: mencatat kiriman; perilaku bisa diatur per endpoint.
function stubSender(behavior = {}) {
  const calls = [];
  return {
    calls,
    async send(subscription, payload, options) {
      calls.push({ endpoint: subscription.endpoint, keys: subscription.keys, payload, options });
      const fn = behavior[subscription.endpoint];
      if (fn) await fn();
    },
  };
}

function dispatcher(sender, { log = () => {}, sendTimeoutMs } = {}) {
  return createNotificationDispatcher({ config: testConfig(VAPID), db, sender, now, log, sendTimeoutMs });
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const within = (promise, ms) =>
  Promise.race([promise, sleep(ms).then(() => Promise.reject(new Error(`tidak selesai dalam ${ms} ms`)))]);

async function subscriber(endpoint, overrides = {}, createdAt = new Date(DETECTED_AT.getTime() - HOUR)) {
  userCount += 1;
  const user = await createUser(db, { name: "Uji", email: `u${userCount}@uji.id`, password_hash: "x", role: "warga" });
  return upsertSubscription(
    db,
    {
      user_id: user.id,
      endpoint,
      p256dh: "BPkey",
      auth: "authkey",
      lat: -7.6,
      lng: 110.45,
      volcano_krb: null,
      volcano_krb_level: null,
      in_tsunami_zone: false,
      ...overrides,
    },
    createdAt,
  );
}

const levelRise = (overrides = {}) => ({
  type: "LEVEL_CHANGED",
  ref: "MER:2->3:x",
  volcanoCode: "MER",
  levelFrom: 2,
  levelTo: 3,
  tsunamiPotential: false,
  title: "Merapi: Level II (Waspada) → Level III (Siaga)",
  occurredAt: DETECTED_AT,
  detectedAt: DETECTED_AT,
  payload: { code: "MER", name: "Merapi", level: 3 },
  ...overrides,
});

const MERAPI_A = "https://push.example.test/merapi-a";
const MERAPI_B = "https://push.example.test/merapi-b";
const ELSEWHERE = "https://push.example.test/semeru";

const notifiedAt = async () => (await db("magma_events").first("notified_at")).notified_at;

test("a level change is pushed to KRB subscribers only, once", async () => {
  await subscriber(MERAPI_A, { volcano_krb: "MERAPI" });
  await subscriber(MERAPI_B, { volcano_krb: "MERAPI" });
  await subscriber(ELSEWHERE, { volcano_krb: "SEMERU" });
  await insertEvents(db, [levelRise()]);
  const sender = stubSender();
  const d = dispatcher(sender);

  assert.deepEqual(await d.dispatchPending(), { sent: 2, failed: 0, removed: 0 });
  await d.dispatchPending();

  assert.deepEqual(sender.calls.map((c) => c.endpoint).sort(), [MERAPI_A, MERAPI_B]);
  assert.deepEqual(sender.calls[0].keys, { p256dh: "BPkey", auth: "authkey" });
  assert.ok(await notifiedAt());
});

test("a delivery already recorded is not sent again by a new dispatcher", async () => {
  await subscriber(MERAPI_A, { volcano_krb: "MERAPI" });
  await insertEvents(db, [levelRise()]);
  await dispatcher(stubSender()).dispatchPending();
  await db("magma_events").update({ notified_at: null }); // seakan proses mati sebelum menandai

  const sender = stubSender();
  await dispatcher(sender).dispatchPending();

  assert.equal(sender.calls.length, 0);
  assert.ok(await notifiedAt());
});

test("overlapping dispatch runs send once", async () => {
  await subscriber(MERAPI_A, { volcano_krb: "MERAPI" });
  await insertEvents(db, [levelRise()]);
  const sender = stubSender();
  const d = dispatcher(sender);

  await Promise.all([d.dispatchPending(), d.dispatchPending(), d.dispatchPending()]);

  assert.equal(sender.calls.length, 1);
});

test("subscribers created after the event receive nothing", async () => {
  await subscriber(MERAPI_A, { volcano_krb: "MERAPI" }, new Date(DETECTED_AT.getTime() + 1000));
  await insertEvents(db, [levelRise()]);
  const sender = stubSender();

  await dispatcher(sender).dispatchPending();

  assert.equal(sender.calls.length, 0);
  assert.ok(await notifiedAt());
});

test("events older than 24 hours are marked without sending", async () => {
  await subscriber(MERAPI_A, { volcano_krb: "MERAPI" }, new Date(DETECTED_AT.getTime() - 48 * HOUR));
  await insertEvents(db, [levelRise()]);
  t = DETECTED_AT.getTime() + 25 * HOUR;
  const sender = stubSender();

  await dispatcher(sender).dispatchPending();

  assert.equal(sender.calls.length, 0);
  assert.ok(await notifiedAt());
});

test("a 410 removes the subscription", async () => {
  await subscriber(MERAPI_A, { volcano_krb: "MERAPI" });
  await subscriber(MERAPI_B, { volcano_krb: "MERAPI" });
  await insertEvents(db, [levelRise()]);
  const sender = stubSender({
    [MERAPI_A]: () => {
      throw new PushError(410);
    },
  });

  const result = await dispatcher(sender).dispatchPending();

  assert.deepEqual(result, { sent: 1, failed: 0, removed: 1 });
  assert.deepEqual((await listSubscriptions(db)).map((s) => s.endpoint), [MERAPI_B]);
  assert.ok(await notifiedAt());
});

test("a 503 is retried up to 3 attempts then failed", async () => {
  await subscriber(MERAPI_A, { volcano_krb: "MERAPI" });
  await insertEvents(db, [levelRise()]);
  const sender = stubSender({
    [MERAPI_A]: () => {
      throw new PushError(503);
    },
  });
  const d = dispatcher(sender);

  await d.dispatchPending();
  assert.equal(await notifiedAt(), null);
  await d.dispatchPending();
  assert.equal(await notifiedAt(), null);
  const third = await d.dispatchPending();
  await d.dispatchPending();

  assert.equal(sender.calls.length, 3);
  assert.deepEqual(third, { sent: 0, failed: 1, removed: 0 });
  assert.ok(await notifiedAt());
  const [delivery] = await db("push_deliveries").select();
  assert.equal(delivery.status, "failed");
  assert.equal(delivery.attempts, 3);
  assert.equal(delivery.last_status, 503);
});

test("a network failure is retried, a 400 is not", async () => {
  await subscriber(MERAPI_A, { volcano_krb: "MERAPI" });
  await subscriber(MERAPI_B, { volcano_krb: "MERAPI" });
  await insertEvents(db, [levelRise()]);
  let networkDown = true;
  const sender = stubSender({
    [MERAPI_A]: () => {
      if (networkDown) throw new PushError(null);
    },
    [MERAPI_B]: () => {
      throw new PushError(400);
    },
  });
  const d = dispatcher(sender);

  assert.deepEqual(await d.dispatchPending(), { sent: 0, failed: 1, removed: 0 });
  networkDown = false;
  assert.deepEqual(await d.dispatchPending(), { sent: 1, failed: 0, removed: 0 });
  assert.deepEqual(sender.calls.map((c) => c.endpoint), [MERAPI_A, MERAPI_B, MERAPI_A]);
});

test("the payload carries the source line and urgency", async () => {
  await subscriber(MERAPI_A, { volcano_krb: "MERAPI" });
  await insertEvents(db, [levelRise()]);
  const sender = stubSender();

  await dispatcher(sender).dispatchPending();

  const [{ payload, options }] = sender.calls;
  const [{ id }] = await db("magma_events").select("id");
  assert.deepEqual(options, { urgency: "high", topic: `e${id}` });
  assert.equal(payload.title, "Merapi: Level II (Waspada) → Level III (Siaga)");
  assert.ok(payload.body.endsWith("Sumber: MAGMA Indonesia, PVMBG. Bukan kanal peringatan resmi PVMBG."));
  assert.equal(payload.source, "MAGMA Indonesia, PVMBG");
  assert.equal(payload.url, "/");
});

test("an earthquake reaches only subscribers within the radius", async () => {
  await subscriber(MERAPI_A, { lat: -7.6, lng: 110.45 });
  await subscriber(ELSEWHERE, { lat: -8.1, lng: 112.92 });
  await insertEvents(db, [
    {
      type: "NEW_EARTHQUAKE",
      ref: "q1",
      volcanoCode: null,
      levelFrom: null,
      levelTo: null,
      tsunamiPotential: false,
      title: "Gempa di Bantul",
      occurredAt: DETECTED_AT,
      detectedAt: DETECTED_AT,
      payload: { id: "q1", magnitude: 4.2, latitude: -7.9, longitude: 110.35, title: "Gempa di Bantul" },
    },
  ]);
  const sender = stubSender();

  await dispatcher(sender).dispatchPending();

  assert.deepEqual(sender.calls.map((c) => c.endpoint), [MERAPI_A]);
  assert.match(sender.calls[0].payload.title, /^Gempa M4,2 — ±35 km dari lokasi Anda$/);
});

test("log lines contain no endpoint", async () => {
  await subscriber(MERAPI_A, { volcano_krb: "MERAPI" });
  await insertEvents(db, [levelRise()]);
  const lines = [];
  const sender = stubSender({
    [MERAPI_A]: () => {
      throw new PushError(500);
    },
  });

  await dispatcher(sender, { log: (line) => lines.push(line) }).dispatchPending();

  assert.equal(lines.length, 1);
  assert.match(lines[0], /500/);
  assert.ok(!lines[0].includes("push.example.test"));
});

test("a push service that never answers does not block other alerts", async () => {
  await subscriber(MERAPI_A, { volcano_krb: "MERAPI" });
  await subscriber(MERAPI_B, { volcano_krb: "MERAPI" });
  await insertEvents(db, [levelRise()]);
  const sender = stubSender({ [MERAPI_A]: () => new Promise(() => {}) });
  const d = dispatcher(sender, { sendTimeoutMs: 50 });

  const result = await within(d.dispatchPending(), 2000);

  assert.deepEqual(result, { sent: 1, failed: 0, removed: 0 });
  const rows = await db("push_deliveries").orderBy("subscription_id").select("status", "attempts");
  assert.deepEqual(rows.map((r) => r.status).sort(), ["pending", "sent"]);
  await within(d.dispatchPending(), 2000); // putaran berikutnya tidak tergantung putaran yang macet
});

test("stop waits for the dispatch in progress", async () => {
  await subscriber(MERAPI_A, { volcano_krb: "MERAPI" });
  await insertEvents(db, [levelRise()]);
  const sender = stubSender({ [MERAPI_A]: () => sleep(100) });
  const d = dispatcher(sender);

  const running = d.dispatchPending();
  await sleep(20);
  await d.stop();

  const [delivery] = await db("push_deliveries").select("status");
  assert.equal(delivery?.status, "sent");
  await running;
});
