const CONTROL_CHARS_MULTILINE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const UNSAFE_URI_SCHEME = /(?:javascript|vbscript)\s*:|data\s*:\s*text\/html/i;
const SAFE_PHONE_REGEX = /^[0-9+\-\s()]{3,30}$/;
const EMAIL_REGEX = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

export const INDONESIA_BOUNDS = Object.freeze({
  minLat: -11.5,
  maxLat: 6.5,
  minLng: 94.5,
  maxLng: 141.5,
});

export const SHELTER_STATUSES = ["Siaga", "Aktif", "Penuh"];
export const LOGISTICS_TONES = ["amber", "sky", "green", "red"];
export const ALLOWED_REPORT_TYPES = [
  "Jalan Longsor / Putus",
  "Hujan Abu",
  "Bau Belerang",
  "Retakan Tanah",
];
export const ALLOWED_PHOTO_TYPES = ["image/jpeg", "image/png"];
export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

function stripControlChars(value, { multiline = false } = {}) {
  const cleaned = String(value ?? "").replace(CONTROL_CHARS_MULTILINE, "");
  return multiline ? cleaned : cleaned.replace(/[\r\n\t]+/g, " ");
}

export function hasUnsafeTextScheme(value) {
  if (value === null || value === undefined) return false;
  const raw = String(value);
  return raw.includes("\u0000") || UNSAFE_URI_SCHEME.test(raw);
}

export function sanitizePlainText(value, { multiline = false } = {}) {
  if (value === null || value === undefined) return "";
  let current = stripControlChars(value, { multiline });
  let previous;
  // Iterasi pembersihan agar fragmen tag bersarang seperti <scr<script>ipt> tidak tersusun ulang.
  do {
    previous = current;
    current = current
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/<(script|style|iframe|object|embed)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "")
      .replace(/<\/?[a-zA-Z!/][^>]*>?/g, "");
  } while (current !== previous);

  return stripControlChars(current, { multiline }).trim();
}

export function validateSafeText(
  value,
  {
    label,
    required = true,
    min = 0,
    max = 200,
    multiline = false,
  }
) {
  const raw = String(value ?? "");
  if (hasUnsafeTextScheme(raw)) {
    return {
      ok: false,
      value: "",
      error: `${label} mengandung skema teks atau karakter tidak aman.`,
    };
  }

  const cleaned = sanitizePlainText(raw, { multiline });
  if (raw.trim().length > 0 && cleaned.length === 0) {
    return {
      ok: false,
      value: "",
      error: `${label} tidak boleh hanya berisi tag HTML atau karakter kontrol.`,
    };
  }

  if (required && cleaned.length === 0) {
    return { ok: false, value: "", error: `${label} wajib diisi.` };
  }

  if (cleaned.length > 0 && min > 0 && cleaned.length < min) {
    return {
      ok: false,
      value: cleaned,
      error: `${label} minimal ${min} karakter.`,
    };
  }

  if (cleaned.length > max) {
    return {
      ok: false,
      value: cleaned,
      error: `${label} maksimal ${max} karakter.`,
    };
  }

  return { ok: true, value: cleaned, error: null };
}

export function parseCoordinateInput(raw, { required = false } = {}) {
  const text = sanitizePlainText(raw ?? "");
  if (!text) {
    return required
      ? { valid: false, empty: true, lat: null, lng: null }
      : { valid: true, empty: true, lat: null, lng: null };
  }

  const parts = text.split(/[,\s]+/).filter(Boolean);
  if (parts.length !== 2) return { valid: false, empty: false, lat: null, lng: null };

  const lat = Number(parts[0]);
  const lng = Number(parts[1]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return { valid: false, empty: false, lat: null, lng: null };
  }

  if (
    lat < INDONESIA_BOUNDS.minLat ||
    lat > INDONESIA_BOUNDS.maxLat ||
    lng < INDONESIA_BOUNDS.minLng ||
    lng > INDONESIA_BOUNDS.maxLng
  ) {
    return { valid: false, empty: false, lat: null, lng: null };
  }

  return {
    valid: true,
    empty: false,
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
  };
}

function parseStrictNumber(raw) {
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : NaN;
  const text = String(raw ?? "").trim();
  if (!text || !/^-?\d+(?:\.\d+)?$/.test(text)) return NaN;
  const num = Number(text);
  return Number.isFinite(num) ? num : NaN;
}

export function validateAuthInput({
  mode = "masuk",
  name = "",
  email = "",
  password = "",
  role = "warga",
  phone = "",
  region = "",
} = {}) {
  const errors = {};
  const isRegister = mode === "daftar";

  let cleanName = "";
  if (isRegister) {
    const res = validateSafeText(name, {
      label: "Nama lengkap",
      required: true,
      min: 2,
      max: 120,
    });
    if (!res.ok) errors.name = res.error;
    cleanName = res.value;
  }

  const emailCheck = validateSafeText(email, {
    label: "Email",
    required: true,
    min: 5,
    max: 191,
  });
  const cleanEmail = emailCheck.value.toLowerCase();
  if (!emailCheck.ok) {
    errors.email = emailCheck.error;
  } else if (!EMAIL_REGEX.test(cleanEmail)) {
    errors.email = "Format email tidak valid.";
  }

  const rawPass = String(password ?? "");
  if (rawPass.includes("\u0000")) {
    errors.password = "Kata sandi mengandung karakter kontrol tidak aman.";
  } else if (!rawPass) {
    errors.password = "Kata sandi wajib diisi.";
  } else if (isRegister && rawPass.length < 8) {
    errors.password = "Kata sandi minimal 8 karakter.";
  } else if (rawPass.length > 128) {
    errors.password = "Kata sandi maksimal 128 karakter.";
  }

  if (role !== "warga" && role !== "relawan") {
    errors.role = "Peran pengguna harus warga atau relawan.";
  }

  let cleanPhone = "";
  if (isRegister && String(phone ?? "").trim()) {
    const phoneCheck = validateSafeText(phone, {
      label: "Nomor telepon",
      required: false,
      min: 3,
      max: 30,
    });
    if (!phoneCheck.ok) {
      errors.phone = phoneCheck.error;
    } else if (!SAFE_PHONE_REGEX.test(phoneCheck.value)) {
      errors.phone = "Nomor telepon hanya boleh berisi angka, spasi, +, -, atau tanda kurung.";
    }
    cleanPhone = phoneCheck.value;
  }

  let cleanRegion = "";
  if (isRegister && String(region ?? "").trim()) {
    const regionCheck = validateSafeText(region, {
      label: "Wilayah/Posko",
      required: false,
      min: 2,
      max: 120,
    });
    if (!regionCheck.ok) errors.region = regionCheck.error;
    cleanRegion = regionCheck.value;
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    errors: {},
    payload: {
      name: cleanName,
      email: cleanEmail,
      password: rawPass,
      role,
      phone: cleanPhone,
      region: cleanRegion,
    },
  };
}

export function validateReportInput({
  type = "",
  location = "",
  coord = "",
  description = "",
  photoFile = null,
  allowedTypes = ALLOWED_REPORT_TYPES,
} = {}) {
  const errors = {};
  const cleanType = sanitizePlainText(type);
  if (!cleanType || (allowedTypes?.length && !allowedTypes.includes(cleanType))) {
    errors.type = "Pilih jenis kejadian lapangan yang valid.";
  }

  const locCheck = validateSafeText(location, {
    label: "Lokasi / Dusun",
    required: true,
    min: 3,
    max: 120,
  });
  if (!locCheck.ok) errors.location = locCheck.error;

  const coordCheck = parseCoordinateInput(coord, { required: true });
  if (!coordCheck.valid) {
    errors.coord = "Koordinat harus berupa 'lat, lng' yang valid di wilayah Indonesia.";
  }

  const descCheck = validateSafeText(description, {
    label: "Deskripsi tambahan",
    required: false,
    min: 0,
    max: 1000,
    multiline: true,
  });
  if (!descCheck.ok) errors.description = descCheck.error;

  if (photoFile) {
    if (!ALLOWED_PHOTO_TYPES.includes(photoFile.type)) {
      errors.photoFile = "Format foto harus JPG atau PNG.";
    } else if (photoFile.size > MAX_PHOTO_BYTES) {
      errors.photoFile = "Ukuran foto maksimal 2 MB.";
    }
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    errors: {},
    payload: {
      type: cleanType,
      location: locCheck.value,
      coord: `${coordCheck.lat}, ${coordCheck.lng}`,
      lat: coordCheck.lat,
      lng: coordCheck.lng,
      description: descCheck.value,
      photoFile: photoFile || null,
    },
  };
}

export function validateShelterInput({
  name = "",
  capacity = "",
  status = "Siaga",
} = {}) {
  const errors = {};
  const nameCheck = validateSafeText(name, {
    label: "Nama Posko",
    required: true,
    min: 2,
    max: 120,
  });
  if (!nameCheck.ok) errors.name = nameCheck.error;

  const rawCapText = String(capacity ?? "").trim();
  const parsedCapacity = rawCapText === "" ? 100 : parseStrictNumber(rawCapText);
  if (
    !Number.isInteger(parsedCapacity) ||
    parsedCapacity < 1 ||
    parsedCapacity > 100000
  ) {
    errors.capacity = "Kapasitas posko harus berupa bilangan bulat 1–100.000 orang.";
  }

  if (!SHELTER_STATUSES.includes(status)) {
    errors.status = "Status posko tidak valid.";
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    errors: {},
    payload: {
      name: nameCheck.value,
      capacity: parsedCapacity,
      status,
    },
  };
}

export function validateLogisticsInput({
  name = "",
  available = 0,
  target = 1,
  unit = "",
  tone = "amber",
} = {}) {
  const errors = {};
  const nameCheck = validateSafeText(name, {
    label: "Nama kebutuhan",
    required: true,
    min: 2,
    max: 120,
  });
  if (!nameCheck.ok) errors.name = nameCheck.error;

  const availNum = parseStrictNumber(available);
  if (!Number.isFinite(availNum) || availNum < 0 || availNum > 10000000) {
    errors.available = "Jumlah tersedia harus bernilai 0–10.000.000.";
  }

  const targetNum = parseStrictNumber(target);
  if (!Number.isFinite(targetNum) || targetNum < 1 || targetNum > 10000000) {
    errors.target = "Target kebutuhan harus bernilai 1–10.000.000.";
  }

  const unitCheck = validateSafeText(unit, {
    label: "Satuan",
    required: true,
    min: 1,
    max: 30,
  });
  if (!unitCheck.ok) errors.unit = unitCheck.error;

  if (!LOGISTICS_TONES.includes(tone)) {
    errors.tone = "Warna indikator tidak valid.";
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    errors: {},
    payload: {
      name: nameCheck.value,
      available: Math.round(availNum),
      target: Math.round(targetNum),
      unit: unitCheck.value,
      tone,
    },
  };
}

export function validateSosInput({
  name = "",
  address = "",
  peopleCount = "",
} = {}) {
  const errors = {};
  const nameCheck = validateSafeText(name, {
    label: "Nama warga",
    required: false,
    min: 0,
    max: 120,
  });
  if (!nameCheck.ok) errors.name = nameCheck.error;

  const addressCheck = validateSafeText(address, {
    label: "Lokasi / patokan",
    required: false,
    min: 0,
    max: 200,
  });
  if (!addressCheck.ok) errors.address = addressCheck.error;

  const peopleCheck = validateSafeText(peopleCount, {
    label: "Jumlah orang",
    required: false,
    min: 0,
    max: 80,
  });
  if (!peopleCheck.ok) errors.peopleCount = peopleCheck.error;

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    errors: {},
    payload: {
      name: nameCheck.value,
      address: addressCheck.value,
      peopleCount: peopleCheck.value,
    },
  };
}
