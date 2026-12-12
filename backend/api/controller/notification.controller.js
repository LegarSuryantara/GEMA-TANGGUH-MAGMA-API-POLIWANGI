// Langganan Web Push warga. "Subscribe" di sini istilah teknis Web Push (alamat push dari browser),
// bukan langganan berbayar. Lokasi dicek sekali ke MAGMA my-location untuk zona resmi (KRB, tsunami).
const Joi = require("joi");
const { HttpError } = require("../helpers/http.error.helper");
const { upsertSubscription, deleteSubscription } = require("../database/push.database");

const MY_LOCATION = "/api/public/geohazard/my-location";
const MY_LOCATION_CACHE_TTL_MS = 30 * 60 * 1000;
const MY_LOCATION_CACHE_MAX = 500;
const BASE64URL = /^[A-Za-z0-9_-]+={0,2}$/;
// Panjang kolom province/regency/volcano_krb: teks MAGMA yang lebih panjang dipotong, bukan 500.
const ZONE_TEXT_MAX = 120;
const zoneText = (value) => (value === null || value === undefined ? null : String(value).slice(0, ZONE_TEXT_MAX));

// Rentang koordinat yang diterima MAGMA my-location (wilayah Indonesia).
const subscribeSchema = Joi.object({
  endpoint: Joi.string().uri({ scheme: ["https"] }).max(1000).required().label("endpoint"),
  expirationTime: Joi.number().allow(null),
  keys: Joi.object({
    p256dh: Joi.string().pattern(BASE64URL).max(255).required().label("keys.p256dh"),
    auth: Joi.string().pattern(BASE64URL).max(255).required().label("keys.auth"),
  })
    .required()
    .label("keys"),
  location: Joi.object({
    lat: Joi.number().min(-11.5).max(6.5).required().label("location.lat"),
    lng: Joi.number().min(94.5).max(141.5).required().label("location.lng"),
  })
    .required()
    .label("location"),
});

const unsubscribeSchema = Joi.object({
  endpoint: Joi.string().max(1000).required().label("endpoint"),
});

const MESSAGES = {
  "object.base": "{#label} harus berupa objek JSON",
  "any.required": "{#label} wajib diisi",
  "string.empty": "{#label} wajib diisi",
  "string.base": "{#label} harus berupa teks",
  "string.max": "{#label} maksimal {#limit} karakter",
  "string.uri": "{#label} harus berupa alamat https",
  "string.uriCustomScheme": "{#label} harus berupa alamat https",
  "string.pattern.base": "{#label} tidak valid",
  "number.base": "{#label} harus berupa angka",
  "number.min": "{#label} di luar wilayah Indonesia",
  "number.max": "{#label} di luar wilayah Indonesia",
};

function validate(schema, body) {
  const { value, error } = schema.validate(body ?? {}, {
    stripUnknown: true,
    messages: MESSAGES,
    errors: { wrap: { label: false } },
  });
  if (error) throw new HttpError(400, error.details[0].message);
  return value;
}

function requirePush(config) {
  if (!config.push.enabled) throw new HttpError(503, "Notifikasi belum dikonfigurasi.");
}

// Zona resmi dari jawaban my-location, dicache 30 menit per koordinat 2 desimal (±1 km)
// agar banyak warga di desa yang sama tidak memanggil API MAGMA berulang kali.
async function officialZones(magmaClient, { lat, lng }, zoneCache = null) {
  const cacheKey = `${Number(lat).toFixed(2)},${Number(lng).toFixed(2)}`;
  const cached = zoneCache?.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.zones;
  }

  let body;
  try {
    body = await magmaClient.getPublic(MY_LOCATION, { lat, lng });
  } catch {
    body = null;
  }
  const data = body?.data;
  if (!data || typeof data !== "object") {
    throw new HttpError(503, "Lokasi belum bisa dicek ke MAGMA. Coba lagi nanti.");
  }
  const volcano = data.volcano?.namobj ? { name: zoneText(data.volcano.namobj), level: data.volcano.indga ?? null } : null;
  const zones = {
    province: zoneText(data.provinsi),
    regency: zoneText(data.kab_kota),
    volcano,
    tsunami: Boolean(data.tsunami),
  };
  if (zoneCache) {
    if (zoneCache.size >= MY_LOCATION_CACHE_MAX) {
      zoneCache.delete(zoneCache.keys().next().value);
    }
    zoneCache.set(cacheKey, { zones, expiresAt: Date.now() + MY_LOCATION_CACHE_TTL_MS });
  }
  return zones;
}

const subscribe =
  ({ config, db, magmaClient, zoneCache = null }) =>
  async (req, res) => {
    requirePush(config);
    const { endpoint, keys, location } = validate(subscribeSchema, req.body);
    const zones = await officialZones(magmaClient, location, zoneCache);

    await upsertSubscription(db, {
      user_id: req.user.id,
      endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
      lat: location.lat,
      lng: location.lng,
      province: zones.province,
      regency: zones.regency,
      volcano_krb: zones.volcano?.name ?? null,
      volcano_krb_level: Number.isInteger(zones.volcano?.level) ? zones.volcano.level : null,
      in_tsunami_zone: zones.tsunami,
    });

    res.status(201).json({
      message: "Notifikasi bahaya aktif.",
      zones: { volcano: zones.volcano, tsunami: zones.tsunami },
    });
  };

// Idempoten: alamat yang tidak ditemukan (atau milik pengguna lain) tetap dijawab 200.
const unsubscribe =
  ({ db }) =>
  async (req, res) => {
    const { endpoint } = validate(unsubscribeSchema, req.body);
    await deleteSubscription(db, { userId: req.user.id, endpoint });
    res.json({ message: "Notifikasi dimatikan." });
  };

const publicKey =
  ({ config }) =>
  (req, res) => {
    requirePush(config);
    res.json({ publicKey: config.push.publicKey });
  };

module.exports = { subscribe, unsubscribe, publicKey };
