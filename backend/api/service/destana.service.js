// Layanan ringkasan operasional Dasbor Relawan & referensi titik bahaya dari magma_cache.
// Membaca cache lokal (tidak memanggil MAGMA live di setiap request) dan selalu menyertakan
// atribusi, timestamp pembaruan, serta penafian resmi PVMBG.
const { readAllCache } = require("../database/magma.database");
const { getResidentStats } = require("../database/resident.database");
const { getShelterStats } = require("../database/shelter.database");
const { getFieldReportStats } = require("../database/fieldReport.database");
const { SOURCES } = require("./magma.poller.service");
const { DEFAULT_HAZARD_CENTER, extractMyLocationZones } = require("./priorityScoringService");

const MAGMA_ATTRIBUTION = Object.freeze({
  source: "Sumber Data: MAGMA Indonesia, PVMBG",
  sourceUrl: "https://magma.esdm.go.id",
  disclaimer:
    "Aplikasi ini merupakan sistem pendukung kesiapsiagaan komunitas dan bukan merupakan kanal peringatan resmi PVMBG.",
});

const STALE_AFTER_INTERVALS = 3;
const MY_LOCATION_PATH = "/api/public/geohazard/my-location";

async function resolveHazardReference(db, volcanoCode = DEFAULT_HAZARD_CENTER.code, now = Date.now) {
  const cache = await readAllCache(db);
  const entry = cache["volcano-list"];
  const maxAgeSeconds = (STALE_AFTER_INTERVALS * SOURCES["volcano-list"].intervalMs) / 1000;
  const fetchedAtDate = entry?.fetchedAt ?? null;
  const fetchedAt = fetchedAtDate ? fetchedAtDate.toISOString() : null;
  const stale = !fetchedAtDate || now() - fetchedAtDate.getTime() > maxAgeSeconds * 1000;

  const list = Array.isArray(entry?.payload) ? entry.payload : [];
  const volcano = list.find((v) => String(v.code).toUpperCase() === String(volcanoCode).toUpperCase()) ?? null;

  if (volcano && Number.isFinite(Number(volcano.latitude)) && Number.isFinite(Number(volcano.longitude))) {
    return {
      code: volcano.code,
      name: volcano.name,
      level: volcano.level ?? null,
      levelLabel: volcano.levelLabel ?? null,
      levelSince: volcano.levelSince ?? null,
      lat: Number(volcano.latitude),
      lng: Number(volcano.longitude),
      fetchedAt,
      stale,
      maxAgeSeconds,
    };
  }

  return {
    code: DEFAULT_HAZARD_CENTER.code,
    name: DEFAULT_HAZARD_CENTER.name,
    level: null,
    levelLabel: null,
    levelSince: null,
    lat: DEFAULT_HAZARD_CENTER.lat,
    lng: DEFAULT_HAZARD_CENTER.lng,
    fetchedAt,
    stale: true,
    maxAgeSeconds,
  };
}

// Lookup opsional zona resmi MAGMA my-location untuk satu koordinat.
// Menjaga aturan volcano_advisory (indga: 0): remark disimpan apa adanya tanpa dikonversi ke level KRB.
async function lookupLocationZones(magmaClient, { lat, lng }) {
  if (!magmaClient || typeof magmaClient.getPublic !== "function") {
    return { krbZone: null, volcanoAdvisory: null };
  }
  try {
    const body = await magmaClient.getPublic(MY_LOCATION_PATH, { lat, lng });
    return extractMyLocationZones(body?.data);
  } catch {
    return { krbZone: null, volcanoAdvisory: null };
  }
}

async function buildDasborSummary(db, { volcanoCode = DEFAULT_HAZARD_CENTER.code, now = Date.now } = {}) {
  const [hazardRef, residents, shelters, reports] = await Promise.all([
    resolveHazardReference(db, volcanoCode, now),
    getResidentStats(db),
    getShelterStats(db),
    getFieldReportStats(db),
  ]);

  const advisoryRow = await db("vulnerable_residents")
    .whereNotNull("advisory_remark")
    .where("advisory_remark", "!=", "")
    .orderBy("updated_at", "desc")
    .first("advisory_remark");

  const volcanoAdvisory = advisoryRow ? { indga: 0, remark: advisoryRow.advisory_remark } : null;

  return {
    ...MAGMA_ATTRIBUTION,
    magma: {
      volcano: {
        code: hazardRef.code,
        name: hazardRef.name,
        level: hazardRef.level,
        levelLabel: hazardRef.levelLabel,
        levelSince: hazardRef.levelSince,
        latitude: hazardRef.lat,
        longitude: hazardRef.lng,
      },
      volcanoAdvisory,
      fetchedAt: hazardRef.fetchedAt,
      stale: hazardRef.stale,
      maxAgeSeconds: hazardRef.maxAgeSeconds,
    },
    residents,
    shelters,
    reports,
    generatedAt: new Date(now()).toISOString(),
  };
}

module.exports = {
  MAGMA_ATTRIBUTION,
  resolveHazardReference,
  lookupLocationZones,
  buildDasborSummary,
};
