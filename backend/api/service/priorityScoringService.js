// Mesin pemeringkatan prioritas evakuasi logistik Destana.
// Menghitung skor berbasis jarak Haversine ke pusat bahaya/KRB + bobot kerentanan & alat bantu.
//
// Kepatuhan MAGMA v2:
// - Skor ini adalah prioritas logistik evakuasi komunitas, BUKAN penafsiran ulang level gunung api PVMBG.
// - Untuk `volcano_advisory` (`indga: 0`), `remark` dipertahankan apa adanya dan TIDAK pernah
//   dikonversi menjadi level KRB atau menambah skor KRB.
const { distanceKm } = require("../helpers/notification.helper");

const DEFAULT_HAZARD_CENTER = Object.freeze({
  code: "RAU",
  name: "Raung",
  lat: -8.1258,
  lng: 114.0422,
});

const VILLAGE_CENTER = Object.freeze({
  lat: -8.1612,
  lng: 114.0184,
});

const MAX_DISTANCE_SCORE = 50;
const MAX_DISTANCE_RADIUS_KM = 20;

const VULNERABILITY_WEIGHTS = Object.freeze({
  lansia: 30,
  disabilitas: 30,
  "ibu hamil": 25,
  tandu: 25,
  "kursi roda": 20,
});

const KRB_ZONE_WEIGHTS = Object.freeze({
  "KRB III": 20,
  "KRB II": 10,
  "KRB I": 5,
});

const INDGA_TO_KRB = Object.freeze({
  1: "KRB I",
  2: "KRB II",
  3: "KRB III",
});

const round2 = (value) => Math.round(value * 100) / 100;

function normalizeTag(tag) {
  return String(tag ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function normalizeKrbZone(krbZone) {
  if (!krbZone || typeof krbZone !== "string") return null;
  const upper = krbZone.trim().toUpperCase();
  if (upper.includes("KRB III") || upper === "III" || upper === "3") return "KRB III";
  if (upper.includes("KRB II") || upper === "II" || upper === "2") return "KRB II";
  if (upper.includes("KRB I") || upper === "I" || upper === "1") return "KRB I";
  return null;
}

// Memetakan respons MAGMA `/api/public/geohazard/my-location`:
// - `volcano` dengan indga 1..3 -> krbZone ("KRB I" | "KRB II" | "KRB III").
// - `volcano_advisory` dengan indga 0 -> remark apa adanya, TIDAK dikonversi menjadi level KRB.
function extractMyLocationZones(rawData) {
  if (!rawData || typeof rawData !== "object") {
    return { krbZone: null, volcanoAdvisory: null };
  }

  const indga = rawData.volcano?.indga;
  const krbZone = Number.isInteger(indga) && INDGA_TO_KRB[indga] ? INDGA_TO_KRB[indga] : null;

  const advisory = rawData.volcano_advisory;
  let volcanoAdvisory = null;
  if (advisory && typeof advisory === "object" && advisory.indga === 0 && typeof advisory.remark === "string") {
    volcanoAdvisory = {
      indga: 0,
      remark: advisory.remark,
    };
  }

  return { krbZone, volcanoAdvisory };
}

function calculateDistanceScore(km) {
  if (!Number.isFinite(km) || km < 0) return 0;
  const ratio = Math.max(0, 1 - km / MAX_DISTANCE_RADIUS_KM);
  return round2(MAX_DISTANCE_SCORE * ratio);
}

function calculateVulnerabilityScore(tags = []) {
  if (!Array.isArray(tags)) return 0;
  const seen = new Set();
  let score = 0;
  for (const tag of tags) {
    const key = normalizeTag(tag);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    score += VULNERABILITY_WEIGHTS[key] ?? 0;
  }
  return score;
}

function calculateKrbZoneScore(krbZone) {
  const normalized = normalizeKrbZone(krbZone);
  return normalized ? (KRB_ZONE_WEIGHTS[normalized] ?? 0) : 0;
}

function formatDistance(meters) {
  if (!Number.isFinite(meters) || meters < 0) return "-";
  const rounded = Math.round(meters);
  if (rounded < 1000) return `${rounded} m`;
  const kmRounded = Math.round(rounded / 100) / 10;
  return `${kmRounded.toFixed(1).replace(".", ",")} km`;
}

function scoreResident(resident, hazardCenter = DEFAULT_HAZARD_CENTER) {
  const center =
    hazardCenter && Number.isFinite(Number(hazardCenter.lat)) && Number.isFinite(Number(hazardCenter.lng))
      ? { lat: Number(hazardCenter.lat), lng: Number(hazardCenter.lng) }
      : DEFAULT_HAZARD_CENTER;

  const lat = Number(resident.lat);
  const lng = Number(resident.lng);
  const km = Number.isFinite(lat) && Number.isFinite(lng) ? distanceKm({ lat, lng }, center) : MAX_DISTANCE_RADIUS_KM;
  const distanceMeters = Math.round(km * 1000);

  const distanceScore = calculateDistanceScore(km);
  const vulnerabilityScore = calculateVulnerabilityScore(resident.tags);
  const krbZoneScore = calculateKrbZoneScore(resident.krbZone);
  const priorityScore = round2(distanceScore + vulnerabilityScore + krbZoneScore);

  return {
    ...resident,
    priorityScore,
    distanceMeters,
    distance: formatDistance(distanceMeters),
    scoreBreakdown: {
      distanceScore,
      vulnerabilityScore,
      krbZoneScore,
    },
  };
}

function compareScoredResidents(a, b) {
  const aDone = a.status === "done" ? 1 : 0;
  const bDone = b.status === "done" ? 1 : 0;
  if (aDone !== bDone) return aDone - bDone;
  if (b.priorityScore !== a.priorityScore) return b.priorityScore - a.priorityScore;
  if (a.distanceMeters !== b.distanceMeters) return a.distanceMeters - b.distanceMeters;
  return (a.id ?? 0) - (b.id ?? 0);
}

function rankResidents(residents, hazardCenter = DEFAULT_HAZARD_CENTER) {
  return residents
    .map((resident) => scoreResident(resident, hazardCenter))
    .sort(compareScoredResidents)
    .map((resident, index) => ({
      priority: index + 1,
      ...resident,
    }));
}

module.exports = {
  DEFAULT_HAZARD_CENTER,
  VILLAGE_CENTER,
  VULNERABILITY_WEIGHTS,
  KRB_ZONE_WEIGHTS,
  extractMyLocationZones,
  calculateDistanceScore,
  calculateVulnerabilityScore,
  calculateKrbZoneScore,
  formatDistance,
  scoreResident,
  rankResidents,
};
