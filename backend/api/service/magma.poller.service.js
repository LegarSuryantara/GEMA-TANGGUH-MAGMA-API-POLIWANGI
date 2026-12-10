// Pemantau latar belakang: menarik setiap sumber MAGMA sesuai intervalnya, 24 jam, walau tidak ada
// pengunjung. Hasil disimpan di magma_cache; perubahan penting dicatat di magma_events.
//
// GET /api/magma/hazards hanya membaca cache, jadi request warga tidak pernah memanggil MAGMA.
// Gagal → cache lama tetap dipakai (tidak dihapus), satu baris log tanpa token/URL.
const {
  mapVolcanoList,
  mapVolcanoReports,
  mapEruption,
  mapEarthquakes,
  mapGroundMovements,
} = require("../helpers/magma.mapper.helper");
const { detectEvents, nextLevelState } = require("../helpers/magma.events.helper");
const { MagmaError } = require("./magma.token.service");
const { readCache, readFetchTimes, saveCache, insertEvents } = require("../database/magma.database");

const MINUTE = 60 * 1000;

// Interval mengikuti seberapa sering data MAGMA berubah. Total ±1.900 panggilan/hari (kuota 5.000).
const SOURCES = Object.freeze({
  eruption: { path: "/api/v2/volcano/ven/latest", intervalMs: 1 * MINUTE, map: mapEruption },
  // Pembanding level = level terakhir yang diketahui per gunung (baris cache "volcano-levels").
  "volcano-list": { path: "/api/v2/volcano/list", intervalMs: 5 * MINUTE, map: mapVolcanoList, stateKey: "volcano-levels", refreshOnChange: "volcano-var" },
  "volcano-var": { path: "/api/v2/volcano/var", intervalMs: 60 * MINUTE, map: mapVolcanoReports },
  earthquake: { path: "/api/v2/earthquake-tsunami", intervalMs: 15 * MINUTE, map: mapEarthquakes },
  "ground-movement": { path: "/api/v2/ground-movement", intervalMs: 30 * MINUTE, map: mapGroundMovements },
});

// Satu baris pendek: MagmaError aman ditampilkan utuh; error lain (mis. Knex, yang memuat SQL dan
// isi data) hanya kode + awal pesannya.
const LOG_MESSAGE_MAX = 160;
function describeError(err) {
  if (err instanceof MagmaError) return `${err.status} ${err.message}`;
  const message = String(err?.message ?? err).replace(/\s+/g, " ");
  const short = message.length > LOG_MESSAGE_MAX ? `${message.slice(0, LOG_MESSAGE_MAX)}…` : message;
  return `${err?.code ?? err?.name ?? "error"} ${short}`;
}

// onEvents: dipanggil (tanpa ditunggu) setelah run yang menulis kejadian baru, mis. pengirim notifikasi.
function createMagmaPoller({
  db,
  client,
  now = Date.now,
  timers = { setTimeout, clearTimeout },
  log = console.error,
  onEvents = () => {},
}) {
  const inFlight = new Map(); // nama sumber → Promise run yang sedang berjalan
  const handles = new Map(); // nama sumber → timer berikutnya
  let stopped = false;

  // Kegagalan pengirim notifikasi tidak menggagalkan run (cache dan kejadian sudah tersimpan).
  function notifyEvents() {
    const fail = (err) => log(`[magma] pemrosesan kejadian gagal: ${describeError(err)}`);
    try {
      Promise.resolve(onEvents()).catch(fail);
    } catch (err) {
      fail(err);
    }
  }

  async function run(name) {
    const source = SOURCES[name];
    let inserted = 0;
    try {
      const mapped = source.map(await client.get(source.path));
      const fetchedAt = new Date(now());
      if (source.stateKey) {
        const state = await readCache(db, source.stateKey);
        const previous = state ? { levels: state.payload, updatedAt: state.fetchedAt.toISOString() } : undefined;
        const events = detectEvents(name, previous, mapped, fetchedAt);
        inserted = await insertEvents(db, events);
        await saveCache(db, name, mapped, fetchedAt);
        await saveCache(db, source.stateKey, nextLevelState(state?.payload, mapped), fetchedAt);
        // Level berubah → ambil laporan VAR sekarang juga, agar rekomendasi tidak tertinggal ±1 jam.
        if (source.refreshOnChange && events.length > 0) await runSource(source.refreshOnChange);
      } else {
        const previous = await readCache(db, name);
        inserted = await insertEvents(db, detectEvents(name, previous?.payload, mapped, fetchedAt));
        await saveCache(db, name, mapped, fetchedAt);
      }
      if (inserted > 0) notifyEvents();
      return { ok: true };
    } catch (err) {
      log(`[magma] ${name} gagal: ${describeError(err)}`);
      const result = { ok: false };
      if (err.retryAfterSeconds) result.retryAfterMs = err.retryAfterSeconds * 1000;
      return result;
    }
  }

  // Satu sumber hanya punya satu run berjalan: pemanggil serentak menunggu run yang sama.
  function runSource(name) {
    if (!SOURCES[name]) throw new Error(`Sumber MAGMA tidak dikenal: ${name}`);
    if (!inFlight.has(name)) {
      inFlight.set(
        name,
        run(name).finally(() => inFlight.delete(name)),
      );
    }
    return inFlight.get(name);
  }

  function schedule(name, delayMs) {
    if (stopped) return;
    const handle = timers.setTimeout(() => tick(name), delayMs);
    handle?.unref?.(); // pemantau tidak menahan proses tetap hidup
    handles.set(name, handle);
  }

  async function tick(name) {
    if (stopped) return;
    const result = await runSource(name);
    const { intervalMs } = SOURCES[name];
    schedule(name, Math.max(intervalMs, result.retryAfterMs ?? 0));
  }

  // Run pertama tiap sumber pada fetched_at + interval: restart tidak membuang kuota.
  // DB belum siap saat boot → semua sumber dijadwalkan segera (setiap run menangani errornya sendiri),
  // jadi pemantau tidak pernah mati diam-diam.
  async function start() {
    stop(); // start() kedua tidak membuat rantai timer ganda
    stopped = false;
    let fetchTimes = {};
    try {
      fetchTimes = await readFetchTimes(db);
    } catch (err) {
      log(`[magma] waktu ambil terakhir tidak terbaca, semua sumber dijalankan sekarang: ${err.code ?? err.message}`);
    }
    for (const [name, { intervalMs }] of Object.entries(SOURCES)) {
      const fetchedAt = fetchTimes[name]?.getTime();
      schedule(name, fetchedAt === undefined ? 0 : Math.max(0, fetchedAt + intervalMs - now()));
    }
  }

  function stop() {
    stopped = true;
    for (const handle of handles.values()) timers.clearTimeout(handle);
    handles.clear();
  }

  return { start, stop, runSource };
}

module.exports = { SOURCES, createMagmaPoller };
