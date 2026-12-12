// Validasi & kalkulasi skala prioritas kelompok rentan (sinkron dengan backend priority.helper.js).

export const VULNERABILITY_OPTIONS = [
  { value: "Lansia", label: "Lansia (+20)", weight: 20 },
  { value: "Disabilitas", label: "Disabilitas (+20)", weight: 20 },
  { value: "Ibu Hamil", label: "Ibu Hamil (+20)", weight: 20 },
];

export const AID_OPTIONS = [
  { value: "Tandu", label: "Tandu (+30)", weight: 30 },
  { value: "Kursi Roda", label: "Kursi Roda (+25)", weight: 25 },
  { value: "Tanpa Alat Bantu", label: "Tanpa Alat Bantu (+0)", weight: 0 },
];

export const PRIORITY_SCALES = [
  {
    scale: 3,
    label: "Skala 3 — Kritis / Tinggi",
    krbZone: "Zona KRB III (PVMBG)",
    weight: 45,
    badgeClass: "bg-[#fdecec] text-[#b91c1c] border-[#f8cbcb]",
  },
  {
    scale: 2,
    label: "Skala 2 — Sedang / Siaga",
    krbZone: "Zona KRB II (PVMBG)",
    weight: 30,
    badgeClass: "bg-[#fef3dc] text-[#b45309] border-[#f3d19c]",
  },
  {
    scale: 1,
    label: "Skala 1 — Ringan / Waspada",
    krbZone: "Zona KRB I (PVMBG)",
    weight: 15,
    badgeClass: "bg-[#e8f8ef] text-[#0f7d52] border-[#b7e9ce]",
  },
];

const VALID_CATEGORIES = new Set(VULNERABILITY_OPTIONS.map((o) => o.value));
const VALID_AIDS = new Set(AID_OPTIONS.map((o) => o.value));
const CATEGORY_WEIGHT_MAP = Object.fromEntries(VULNERABILITY_OPTIONS.map((o) => [o.value, o.weight]));
const AID_WEIGHT_MAP = Object.fromEntries(AID_OPTIONS.map((o) => [o.value, o.weight]));

export function parseCoordinateInput(coordText) {
  const trimmed = String(coordText ?? "").trim();
  if (!trimmed) return { empty: true, lat: null, lng: null, valid: true };
  const match = /^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/.exec(trimmed);
  if (!match) return { empty: false, lat: null, lng: null, valid: false };
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  const valid =
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -11.5 &&
    lat <= 6.5 &&
    lng >= 94.5 &&
    lng <= 141.5;
  return { empty: false, lat, lng, valid };
}

export function estimateResidentScaleScore({
  vulnerabilityCategories = [],
  aidNeeds = [],
  priorityScale = 2,
} = {}) {
  const scaleObj = PRIORITY_SCALES.find((s) => s.scale === Number(priorityScale)) || PRIORITY_SCALES[1];
  const catScore = vulnerabilityCategories.reduce((sum, c) => sum + (CATEGORY_WEIGHT_MAP[c] ?? 0), 0);
  const aidScore = aidNeeds.reduce((sum, a) => sum + (AID_WEIGHT_MAP[a] ?? 0), 0);
  return {
    baseScore: scaleObj.weight + catScore + aidScore,
    scaleObj,
    catScore,
    aidScore,
  };
}

export function validateResidentForm({
  name,
  address,
  vulnerabilityCategories = [],
  aidNeeds = [],
  priorityScale,
  coordinate = "",
  shelterId = null,
} = {}) {
  const errors = {};
  const trimmedName = String(name ?? "").trim();
  const trimmedAddress = String(address ?? "").trim();

  if (trimmedName.length < 2) {
    errors.name = "Nama kepala keluarga minimal 2 karakter.";
  } else if (trimmedName.length > 120) {
    errors.name = "Nama kepala keluarga maksimal 120 karakter.";
  }

  if (trimmedAddress.length < 3) {
    errors.address = "Alamat / RT-RW minimal 3 karakter.";
  } else if (trimmedAddress.length > 200) {
    errors.address = "Alamat maksimal 200 karakter.";
  }

  const validCats = vulnerabilityCategories.filter((c) => VALID_CATEGORIES.has(c));
  if (validCats.length === 0) {
    errors.vulnerabilityCategories = "Pilih minimal satu kategori kerentanan.";
  }

  const validAids = aidNeeds.filter((a) => VALID_AIDS.has(a));
  if (validAids.length === 0) {
    errors.aidNeeds = "Pilih minimal satu kebutuhan alat bantu (atau Tanpa Alat Bantu).";
  } else if (validAids.includes("Tanpa Alat Bantu") && validAids.length > 1) {
    errors.aidNeeds = "'Tanpa Alat Bantu' tidak dapat digabung dengan Tandu/Kursi Roda.";
  }

  const scaleObj = PRIORITY_SCALES.find((s) => s.scale === Number(priorityScale));
  if (!scaleObj) {
    errors.priorityScale = "Pilih skala kerentanan yang valid (Skala 1–3).";
  }

  const coord = parseCoordinateInput(coordinate);
  if (!coord.valid) {
    errors.coordinate = "Format koordinat harus 'lat, lng' di wilayah Indonesia (contoh: -8.1612, 114.0184).";
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    errors: {},
    payload: {
      name: trimmedName,
      address: trimmedAddress,
      vulnerabilityCategories: validCats,
      aidNeeds: validAids,
      priorityScale: scaleObj.scale,
      krbZone: scaleObj.krbZone,
      tags: [...new Set([...validCats, ...validAids])],
      coordinate: coord.empty ? "" : `${coord.lat}, ${coord.lng}`,
      lat: coord.empty ? undefined : coord.lat,
      lng: coord.empty ? undefined : coord.lng,
      shelterId: shelterId ? Number(shelterId) : null,
    },
  };
}
