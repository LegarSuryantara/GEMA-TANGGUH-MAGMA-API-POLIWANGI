// Data mentah MAGMA → bentuk ringkas untuk cache & respons.
//
// Aturan lomba (bab 8): level/status resmi disalin apa adanya, tidak ditafsirkan; teks resmi
// dikirim utuh atau tidak sama sekali; waktu terbit dari PVMBG (levelSince, tanggal laporan,
// occurredAt) tidak boleh terbuang saat diringkas.
const { MagmaError } = require("../service/magma.token.service");

// Sama persis dengan teks status MAGMA (dicek test terhadap fixture /api/v2/home/esdm).
const LEVEL_LABELS = Object.freeze({
  1: "Level I (Normal)",
  2: "Level II (Waspada)",
  3: "Level III (Siaga)",
  4: "Level IV (Awas)",
});

const TIME_ZONE_OFFSETS = { WIB: "+07:00", WITA: "+08:00", WIT: "+09:00" };

const formatError = () => new MagmaError(502, "Format data MAGMA tidak dikenali.");
const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

const levelLabel = (level) => (Number.isInteger(level) ? (LEVEL_LABELS[level] ?? null) : null);

// Setiap item wajib objek dengan kunci identitas (kode gunung / id) berupa string.
// Daftar kosong ditolak: halaman pertama MAGMA tidak pernah kosong, dan daftar kosong yang
// tersimpan sebagai pembanding membuat semua item berikutnya terhitung "baru" (alarm palsu).
function requireItems(items, idOf) {
  if (
    !Array.isArray(items) ||
    items.length === 0 ||
    !items.every((item) => isObject(item) && typeof idOf(item) === "string")
  ) {
    throw formatError();
  }
  return items;
}

function requireData(raw, idOf) {
  if (!isObject(raw)) throw formatError();
  return requireItems(raw.data, idOf);
}

// "2026-11-02 07:53:11" + "WIB" → "2026-11-02T07:53:11+07:00". Zona tak dikenal → null.
function localToIso(localDatetime, timeZone) {
  const offset = TIME_ZONE_OFFSETS[timeZone];
  if (!offset || typeof localDatetime !== "string") return null;
  return `${localDatetime.replace(" ", "T")}${offset}`;
}

function compareVolcanoes(a, b) {
  const levelA = Number.isInteger(a.level) ? a.level : -Infinity;
  const levelB = Number.isInteger(b.level) ? b.level : -Infinity;
  return levelB - levelA || a.name.localeCompare(b.name, "id");
}

// Level wajib bilangan bulat (atau kosong). Format lain (mis. "3") ditolak agar sumber tampil
// "data lama", bukan diam-diam berhenti memantau level gunung itu.
const isLevelValue = (level) => level === null || level === undefined || Number.isInteger(level);

function mapVolcanoList(raw) {
  const items = requireItems(raw, (v) => v.ga_code);
  if (!items.every((v) => isLevelValue(v.ga_status))) throw formatError();
  return items
    .map((v) => ({
      code: v.ga_code,
      name: String(v.ga_nama_gapi ?? v.ga_code),
      level: v.ga_status ?? null,
      levelLabel: levelLabel(v.ga_status),
      levelSince: v.since?.date ?? null,
      latitude: v.ga_lat_gapi ?? null,
      longitude: v.ga_lon_gapi ?? null,
      elevationM: v.ga_elev_gapi ?? null,
      province: v.ga_prov_gapi ?? null,
      regency: v.ga_kab_gapi ?? null,
      hasVona: v.has_vona === true,
    }))
    .sort(compareVolcanoes);
}

function mapVolcanoReports(raw) {
  const items = requireItems(raw, (r) => r.gunung_api?.code);
  const reports = {};
  for (const { gunung_api: volcano, laporan_terakhir: report } of items) {
    reports[volcano.code] = {
      noticeNumber: report?.noticenumber ?? null,
      date: report?.tanggal ?? null,
      recommendation: report?.rekomendasi ?? null,
    };
  }
  return reports;
}

// VEN terbaru se-Indonesia selalu ada; data null dianggap respons rusak (bukan pembanding baru).
function mapEruption(raw) {
  if (!isObject(raw)) throw formatError();
  const [ven] = requireItems([raw.data], (v) => v?.id);
  return {
    id: ven.id,
    volcanoCode: ven.code_ga ?? null,
    volcanoName: ven.nama_gunung_api ?? null,
    occurredAt: ven.iso_datetime ?? null,
    levelLabel: ven.tingkat_aktivitas ?? null,
  };
}

function mapEarthquakes(raw) {
  return requireData(raw, (e) => e.id).map((e) => ({
    id: e.id,
    title: e.judul ?? null,
    occurredAt: localToIso(e.local_datetime, e.time_zone),
    magnitude: e.magnitude ?? null,
    depthKm: e.kedalaman ?? null,
    latitude: e.latitude ?? null,
    longitude: e.longitude ?? null,
    location: e.lokasi ?? null,
    nearestCity: e.kota_terdekat ?? null,
    intensity: e.intensitas ?? null,
    tsunamiPotential: e.berpotensi_tsunami === true,
    url: e.share?.url ?? null,
  }));
}

function mapGroundMovements(raw) {
  return requireData(raw, (g) => g.id).map((g) => ({
    id: g.id,
    title: g.judul ?? null,
    occurredAt: g.iso_datetime ?? null,
    latitude: g.latitude ?? null,
    longitude: g.longitude ?? null,
    province: g.provinsi ?? null,
    regency: g.kabupaten_kota ?? null,
    district: g.kecamatan ?? null,
    village: g.kelurahan ?? null,
    url: g.share?.url ?? null,
  }));
}

module.exports = {
  LEVEL_LABELS,
  levelLabel,
  mapVolcanoList,
  mapVolcanoReports,
  mapEruption,
  mapEarthquakes,
  mapGroundMovements,
};
