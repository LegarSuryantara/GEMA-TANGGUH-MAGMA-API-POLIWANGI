// Menyusun respons GET /api/magma/hazards dari magma_cache (tanpa memanggil MAGMA).
//
// Aturan lomba (bab 8): sumber & disclaimer selalu ada; setiap item membawa waktu terbit PVMBG;
// setiap kategori membawa fetchedAt + maxAgeSeconds agar data lama tidak tampil sebagai terkini.
const { readAllCache } = require("../database/magma.database");
const { SOURCES } = require("./magma.poller.service");

const SOURCE_INFO = Object.freeze({
  source: "MAGMA Indonesia, PVMBG",
  sourceUrl: "https://magma.esdm.go.id",
  disclaimer: "Bukan merupakan kanal peringatan resmi PVMBG.",
});

// Rekomendasi resmi dikirim utuh hanya untuk gunung Level II ke atas (respons ringkas).
const RECOMMENDATION_MIN_LEVEL = 2;
// Data dianggap lama setelah 3 × interval pemantau sumbernya.
const STALE_AFTER_INTERVALS = 3;

function freshness(entry, sourceName, now, intervalScale = 1) {
  const scale = Math.max(1, Number(intervalScale) || 1);
  const maxAgeSeconds = Math.round((STALE_AFTER_INTERVALS * SOURCES[sourceName].intervalMs * scale) / 1000);
  const fetchedAt = entry ? entry.fetchedAt : null;
  return {
    fetchedAt: fetchedAt ? fetchedAt.toISOString() : null,
    stale: !fetchedAt || now - fetchedAt.getTime() > maxAgeSeconds * 1000,
    maxAgeSeconds,
  };
}

function volcanoReport(volcano, reports) {
  const report = reports?.[volcano.code];
  if (!report) return null;
  const { recommendation, ...rest } = report;
  return Number.isInteger(volcano.level) && volcano.level >= RECOMMENDATION_MIN_LEVEL
    ? { ...rest, recommendation }
    : rest;
}

function volcanoCategory(cache, now, intervalScale = 1) {
  const list = cache["volcano-list"];
  const reports = cache["volcano-var"];
  const eruption = cache.eruption;
  const reportsFreshness = freshness(reports, "volcano-var", now, intervalScale);
  const eruptionFreshness = freshness(eruption, "eruption", now, intervalScale);
  return {
    id: "gunung",
    label: "Gunung Api",
    ...freshness(list, "volcano-list", now, intervalScale),
    reportsFetchedAt: reportsFreshness.fetchedAt,
    reportsMaxAgeSeconds: reportsFreshness.maxAgeSeconds,
    latestEruption: eruption?.payload
      ? { ...eruption.payload, fetchedAt: eruptionFreshness.fetchedAt, maxAgeSeconds: eruptionFreshness.maxAgeSeconds }
      : null,
    items: (list?.payload ?? []).map((v) => ({ ...v, report: volcanoReport(v, reports?.payload) })),
  };
}

async function buildHazards(db, now = Date.now, { intervalScale = 1 } = {}) {
  const cache = await readAllCache(db);
  if (Object.keys(cache).length === 0) return null;

  const at = now();
  const quakes = cache.earthquake;
  const quakeFreshness = freshness(quakes, "earthquake", at, intervalScale);
  const quakeItems = quakes?.payload ?? [];
  const ground = cache["ground-movement"];

  return {
    ...SOURCE_INFO,
    categories: [
      volcanoCategory(cache, at, intervalScale),
      { id: "gempa", label: "Gempa Bumi", ...quakeFreshness, items: quakeItems },
      // Kategori tsunami = kajian gempa berpotensi tsunami. Kosong ≠ "aman".
      { id: "tsunami", label: "Tsunami", ...quakeFreshness, items: quakeItems.filter((q) => q.tsunamiPotential) },
      { id: "longsor", label: "Gerakan Tanah", ...freshness(ground, "ground-movement", at, intervalScale), items: ground?.payload ?? [] },
    ],
  };
}

module.exports = { buildHazards, SOURCE_INFO };
