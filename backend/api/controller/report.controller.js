// Endpoint laporan lapangan warga, unggah foto tervalidasi (<= 2 MB JPEG/PNG),
// sinkronisasi batch luring (offline queue), dan moderasi relawan.
const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");
const Joi = require("joi");
const sanitizeHtml = require("sanitize-html");
const { HttpError } = require("../helpers/http.error.helper");
const { SAFE_FILENAME, processAndSavePhoto } = require("../middleware/upload.middleware");
const {
  COMMUNITY_LAYER_INFO,
  listReports,
  createOrFindReport,
  verifyReportById,
} = require("../database/report.database");

const ALLOWED_TYPES = [
  "Jalan Longsor / Putus",
  "Bau Belerang",
  "Hujan Abu",
  "Retakan Tanah",
  "Jembatan Meluap",
];

const {
  cleanText,
  findUnsafeString,
  sanitizeInput,
  INDONESIAN_MESSAGES,
} = require("../helpers/validation.helper");

function parseCoordinates({ lat, lng, coord }) {
  if (lat !== undefined && lat !== "" && lng !== undefined && lng !== "") {
    const nLat = Number(lat);
    const nLng = Number(lng);
    if (Number.isFinite(nLat) && Number.isFinite(nLng)) return { lat: nLat, lng: nLng };
  }
  if (coord) {
    const parts = String(coord).split(",").map((s) => Number(s.trim()));
    if (parts.length === 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
      return { lat: parts[0], lng: parts[1] };
    }
  }
  return null;
}

const reportItemSchema = Joi.object({
  clientEventId: Joi.string().trim().min(6).max(64).pattern(/^[A-Za-z0-9._:-]+$/),
  type: Joi.string().valid(...ALLOWED_TYPES).required(),
  location: Joi.string().trim().min(2).max(160).default("Dusun Krajan"),
  description: Joi.string().trim().max(500).allow("", null),
  lat: Joi.alternatives().try(Joi.number(), Joi.string().allow("")),
  lng: Joi.alternatives().try(Joi.number(), Joi.string().allow("")),
  coord: Joi.string().trim().max(64).allow(""),
  reportedAt: Joi.date().iso(),
});

const batchSyncSchema = Joi.object({
  items: Joi.array().items(reportItemSchema.fork(["clientEventId"], (s) => s.required())).min(1).max(50).required(),
});

function validateReportPayload(rawBody) {
  const candidate = rawBody ?? {};
  if (findUnsafeString(candidate)) {
    throw new HttpError(400, "Laporan mengandung format atau skema teks yang tidak aman.");
  }
  const cleanBody = sanitizeInput(candidate, { multilineKeys: new Set(["description"]) });
  const { value, error } = reportItemSchema.validate(cleanBody, {
    stripUnknown: true,
    messages: INDONESIAN_MESSAGES,
    errors: { wrap: { label: false } },
  });
  if (error) throw new HttpError(400, error.details[0].message);

  const coords = parseCoordinates(value);
  if (!coords) throw new HttpError(400, "Koordinat lokasi laporan tidak valid.");
  if (coords.lat < -11.5 || coords.lat > 6.5 || coords.lng < 94.5 || coords.lng > 141.5) {
    throw new HttpError(400, "Koordinat laporan berada di luar wilayah Indonesia.");
  }

  const location = cleanText(value.location || "Dusun Krajan");
  if (location.length < 2) throw new HttpError(400, "Nama lokasi laporan minimal 2 karakter.");
  const description = value.description ? cleanText(value.description) : null;

  return {
    clientEventId: value.clientEventId || crypto.randomUUID(),
    type: value.type,
    location,
    description: description || null,
    lat: coords.lat,
    lng: coords.lng,
    reportedAt: value.reportedAt ? new Date(value.reportedAt) : new Date(),
  };
}

function isVerifiedRelawan(user, config) {
  if (!user || user.role !== "relawan") return false;
  const mustVerify = config?.volunteerRequireVerification ?? true;
  return !mustVerify || Boolean(user.isVerified);
}

const list = ({ config, db }) => async (req, res) => {
  const wantAll = req.query.includeUnverified === "1" || req.query.includeUnverified === "true";
  const includeUnverified = wantAll && isVerifiedRelawan(req.user, config);
  const items = await listReports(db, { includeUnverified });
  res.json({ ...COMMUNITY_LAYER_INFO, items });
};

const create = ({ config, db }) => async (req, res) => {
  const clean = validateReportPayload(req.body);
  const uploadDir = path.resolve(__dirname, "..", "..", config?.app?.uploadDir || "uploads");
  const photoFile = await processAndSavePhoto(req.file, uploadDir);

  const { report, created } = await createOrFindReport(db, {
    client_event_id: clean.clientEventId,
    user_id: req.user.id,
    type: clean.type,
    location: clean.location,
    description: clean.description,
    lat: clean.lat,
    lng: clean.lng,
    photo_file: photoFile,
    verified: false,
    reported_at: clean.reportedAt,
  });

  if (!created && photoFile) {
    // Pengiriman ulang idempoten: hapus file duplikat yang baru ditulis.
    await fs.unlink(path.join(uploadDir, photoFile)).catch(() => {});
  }

  res.status(created ? 201 : 200).json({
    message: created
      ? "Laporan lapangan diterima dan menunggu verifikasi relawan."
      : "Laporan sudah tercatat sebelumnya.",
    report,
  });
};

const syncBatch = ({ db }) => async (req, res) => {
  const { value, error } = batchSyncSchema.validate(req.body ?? {}, { stripUnknown: true });
  if (error) throw new HttpError(400, error.details[0].message);

  const synced = [];
  let createdCount = 0;
  let duplicateCount = 0;

  for (const rawItem of value.items) {
    const clean = validateReportPayload(rawItem);
    const { report, created } = await createOrFindReport(db, {
      client_event_id: clean.clientEventId,
      user_id: req.user.id,
      type: clean.type,
      location: clean.location,
      description: clean.description,
      lat: clean.lat,
      lng: clean.lng,
      photo_file: null,
      verified: false,
      reported_at: clean.reportedAt,
    });
    if (created) createdCount += 1;
    else duplicateCount += 1;
    synced.push(report);
  }

  res.json({
    message: "Sinkronisasi laporan luring selesai.",
    syncedCount: createdCount,
    duplicateCount,
    items: synced,
  });
};

const verify = ({ db }) => async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, "ID laporan tidak valid.");

  const report = await verifyReportById(db, { id, verifierId: req.user.id });
  if (!report) throw new HttpError(404, "Laporan tidak ditemukan.");
  res.json({ message: "Laporan lapangan telah diverifikasi.", report });
};

const servePhoto = ({ config }) => async (req, res) => {
  const { filename } = req.params;
  if (!SAFE_FILENAME.test(filename)) {
    throw new HttpError(404, "Foto tidak ditemukan.");
  }
  const uploadDir = path.resolve(__dirname, "..", "..", config?.app?.uploadDir || "uploads");
  const fullPath = path.join(uploadDir, filename);

  let buffer;
  try {
    buffer = await fs.readFile(fullPath);
  } catch {
    throw new HttpError(404, "Foto tidak ditemukan.");
  }

  const contentType = filename.endsWith(".png") ? "image/png" : "image/jpeg";
  res.setHeader("Content-Type", contentType);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
  res.setHeader("Cache-Control", "public, max-age=86400, immutable");
  res.send(buffer);
};

const { syncFieldReports } = require("../service/reportSync.service");

const sync =
  ({ db }) =>
  async (req, res) => {
    const result = await syncFieldReports(db, {
      body: req.body,
      reporterId: req.user.id,
    });
    res.json(result);
  };

module.exports = { list, create, syncBatch, verify, servePhoto, sync };
