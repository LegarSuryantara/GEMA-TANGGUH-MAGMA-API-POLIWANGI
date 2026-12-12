// Kalkulasi jarak Haversine & skor prioritas penjemputan kelompok rentan Destana.
// Tidak mengubah status resmi PVMBG: hanya membantu relawan mengurutkan evakuasi warga rentan.
const { distanceKm } = require("./notification.helper");

// Titik acuan default: Kawah Gunung Raung (-8.1258, 114.0422).
const DEFAULT_HAZARD_POINT = Object.freeze({ lat: -8.1258, lng: 114.0422 });

const TAG_WEIGHTS = Object.freeze({
  Tandu: 30,
  "Kursi Roda": 25,
  "Tanpa Alat Bantu": 0,
  Lansia: 20,
  "Ibu Hamil": 20,
  Disabilitas: 20,
});

function krbWeight(krbZone = "") {
  const z = String(krbZone).toUpperCase();
  if (z.includes("KRB III")) return 45;
  if (z.includes("KRB II")) return 30;
  if (z.includes("KRB I")) return 15;
  return 10;
}

function formatDistance(km) {
  if (!Number.isFinite(km) || km < 0) return "-";
  const meters = Math.round(km * 1000);
  if (meters < 1000) return `${meters} m`;
  return `${km.toFixed(1).replace(".", ",")} km`;
}

// Memilih gunung aktif (Level >= 2) terdekat dari titik warga bila cache MAGMA tersedia.
function nearestHazardPoint(point, volcanoes = []) {
  let best = null;
  let bestKm = Infinity;
  for (const v of volcanoes) {
    const lat = Number(v?.latitude);
    const lng = Number(v?.longitude);
    const level = Number(v?.level ?? 0);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || level < 2) continue;
    const km = distanceKm(point, { lat, lng });
    if (km < bestKm) {
      bestKm = km;
      best = { lat, lng };
    }
  }
  return best || DEFAULT_HAZARD_POINT;
}

function scoreResident(resident, hazardPoint = DEFAULT_HAZARD_POINT) {
  const km = distanceKm({ lat: resident.lat, lng: resident.lng }, hazardPoint);
  const tagScore = (resident.tags || []).reduce((sum, tag) => sum + (TAG_WEIGHTS[tag] ?? 10), 0);
  const proximityScore = Math.max(0, 40 - km * 4);
  const priorityScore = Math.round((krbWeight(resident.krbZone) + tagScore + proximityScore) * 10) / 10;
  return {
    distanceKm: km,
    distanceMeters: Math.round(km * 1000),
    distance: formatDistance(km),
    priorityScore,
  };
}

function rankResidents(residents, volcanoes = []) {
  const enriched = residents.map((r) => {
    const refPoint = nearestHazardPoint({ lat: r.lat, lng: r.lng }, volcanoes);
    return { ...r, ...scoreResident(r, refPoint) };
  });

  enriched.sort((a, b) => {
    const aDone = a.status === "done" ? 1 : 0;
    const bDone = b.status === "done" ? 1 : 0;
    if (aDone !== bDone) return aDone - bDone;
    if (b.priorityScore !== a.priorityScore) return b.priorityScore - a.priorityScore;
    return a.distanceMeters - b.distanceMeters;
  });

  return enriched.map((item, idx) => ({ ...item, priority: idx + 1 }));
}

module.exports = {
  DEFAULT_HAZARD_POINT,
  formatDistance,
  scoreResident,
  rankResidents,
};
