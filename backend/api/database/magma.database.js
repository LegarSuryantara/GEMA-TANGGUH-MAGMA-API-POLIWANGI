// Query tabel magma_cache (snapshot per sumber) dan magma_events (kejadian baru).
const CACHE = "magma_cache";
const EVENTS = "magma_events";

// Baris yang payload-nya rusak dianggap tidak ada (sumber tampil "data lama" lalu terisi ulang
// oleh pemantau), bukan membuat seluruh respons gagal.
function toCache(row) {
  try {
    return { payload: JSON.parse(row.payload), fetchedAt: row.fetched_at };
  } catch {
    return null;
  }
}

async function readCache(db, key) {
  const row = await db(CACHE).where({ key }).first();
  return row ? toCache(row) : null;
}

async function readAllCache(db) {
  const rows = await db(CACHE).select();
  return Object.fromEntries(
    rows.map((row) => [row.key, toCache(row)]).filter(([, cache]) => cache !== null),
  );
}

// Hanya waktu ambil (tanpa payload): satu baris rusak tidak menghalangi pemantau mulai.
async function readFetchTimes(db) {
  const rows = await db(CACHE).select("key", "fetched_at");
  return Object.fromEntries(rows.map((row) => [row.key, row.fetched_at]));
}

const saveCache = (db, key, payload, fetchedAt) =>
  db(CACHE)
    .insert({ key, payload: JSON.stringify(payload), fetched_at: fetchedAt })
    .onConflict("key")
    .merge(["payload", "fetched_at"]);

// Kejadian yang sudah ada (type + ref sama) dilewati. Mengembalikan jumlah baris baru.
// Sengaja tidak memakai INSERT IGNORE: itu juga menyembunyikan data terpotong/tidak valid.
// Hanya duplikat (ER_DUP_ENTRY) yang dilewati; error lain menggagalkan run (dicoba lagi nanti).
async function insertEvents(db, events) {
  let inserted = 0;
  for (const e of events) {
    try {
      await db(EVENTS).insert({
        type: e.type,
        ref: e.ref,
        volcano_code: e.volcanoCode,
        level_from: e.levelFrom,
        level_to: e.levelTo,
        tsunami_potential: e.tsunamiPotential,
        title: e.title ?? null,
        occurred_at: e.occurredAt,
        detected_at: e.detectedAt,
        payload: JSON.stringify(e.payload),
      });
      inserted += 1;
    } catch (err) {
      if (err.code !== "ER_DUP_ENTRY") throw err;
    }
  }
  return inserted;
}

module.exports = { readCache, readAllCache, readFetchTimes, saveCache, insertEvents };
