// API Tombol SOS Keluarga 1-Klik:
// - POST /api/sos: kirim instan cukup membawa koordinat GPS (detail nama/alamat/tags opsional).
// - GET /api/sos/mine & PATCH /api/sos/mine: pantau, lengkapi detail cepat pasca-kirim, atau batalkan via clientToken.
// - GET /api/sos & PATCH /api/sos/:id/status: khusus relawan terverifikasi untuk verifikasi & penjemputan.
const Joi = require("joi");
const sanitizeHtml = require("sanitize-html");
const { HttpError } = require("../helpers/http.error.helper");
const {
  createSosRequest,
  findSosByClientToken,
  listSosRequests,
  updateSosByClientToken,
  updateSosStatusByRelawan,
} = require("../database/sos.database");

const SOS_TAGS = [
  "Lansia",
  "Disabilitas",
  "Ibu Hamil",
  "Anak/Balita",
  "Kursi Roda",
  "Tandu",
  "Butuh Oksigen",
];

const cleanText = (value) =>
  sanitizeHtml(String(value ?? ""), { allowedTags: [], allowedAttributes: {} }).trim();

const createSchema = Joi.object({
  lat: Joi.number().min(-11.5).max(6.5).required(),
  lng: Joi.number().min(94.5).max(141.5).required(),
  name: Joi.string().trim().max(120).allow("", null),
  address: Joi.string().trim().max(200).allow("", null),
  tags: Joi.array().items(Joi.string().valid(...SOS_TAGS)).max(7).default([]),
  peopleCount: Joi.string().trim().max(80).allow("", null),
});

const patchMineSchema = Joi.object({
  clientToken: Joi.string().trim().min(16).max(64).required(),
  action: Joi.string().valid("update", "cancel").default("update"),
  name: Joi.string().trim().max(120).allow("", null),
  address: Joi.string().trim().max(200).allow("", null),
  tags: Joi.array().items(Joi.string().valid(...SOS_TAGS)).max(7),
  peopleCount: Joi.string().trim().max(80).allow("", null),
});

const statusSchema = Joi.object({
  status: Joi.string().valid("terverifikasi", "terjemput").required(),
});

function validate(schema, body) {
  const { value, error } = schema.validate(body ?? {}, { stripUnknown: true });
  if (error) throw new HttpError(400, error.details[0].message);
  return value;
}

const send = ({ config, db }) => async (req, res) => {
  const data = validate(createSchema, req.body);
  const name = cleanText(data.name || req.user?.name || "Warga Darurat") || "Warga Darurat";
  const address = cleanText(data.address || "");
  const peopleCount = cleanText(data.peopleCount || "");

  const sos = await createSosRequest(
    db,
    {
      userId: req.user?.id ?? null,
      name,
      address,
      lat: data.lat,
      lng: data.lng,
      tags: data.tags || [],
      peopleCount,
    },
    config?.dataKey || "",
  );
  res.status(201).json({
    message: "SOS terkirim ke Dasbor Relawan dengan koordinat GPS Anda.",
    sos,
  });
};

const mine = ({ config, db }) => async (req, res) => {
  const token = String(req.headers["x-sos-token"] || req.query?.token || "").trim();
  if (!token) throw new HttpError(400, "Token SOS tidak ditemukan.");
  const sos = await findSosByClientToken(db, token, config?.dataKey || "");
  if (!sos) throw new HttpError(404, "Permintaan SOS tidak ditemukan.");
  res.json({ sos });
};

const updateMine = ({ config, db }) => async (req, res) => {
  const data = validate(patchMineSchema, req.body);
  const sos = await updateSosByClientToken(
    db,
    {
      clientToken: data.clientToken,
      action: data.action,
      name: data.name !== undefined ? cleanText(data.name) : undefined,
      address: data.address !== undefined ? cleanText(data.address) : undefined,
      tags: data.tags,
      peopleCount: data.peopleCount !== undefined ? cleanText(data.peopleCount) : undefined,
    },
    config?.dataKey || "",
  );
  res.json({
    message: data.action === "cancel" ? "Permintaan SOS dibatalkan." : "Detail SOS diperbarui untuk relawan.",
    sos,
  });
};

const list = ({ config, db }) => async (req, res) => {
  const items = await listSosRequests(db, config?.dataKey || "");
  res.json({ items });
};

const updateStatus = ({ config, db }) => async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, "ID SOS tidak valid.");
  const { status } = validate(statusSchema, req.body);
  const sos = await updateSosStatusByRelawan(
    db,
    { id, status, handledBy: req.user.id },
    config?.dataKey || "",
  );
  res.json({
    message: status === "terverifikasi" ? "SOS diverifikasi, armada menuju lokasi." : "Warga ditandai sudah terjemput.",
    sos,
  });
};

module.exports = { send, mine, updateMine, list, updateStatus, SOS_TAGS };
