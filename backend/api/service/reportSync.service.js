// Layanan sinkronisasi antrean luring (batch sync) laporan kondisi lapangan.
// Memproses setiap item secara idempoten berdasarkan client_event_id tanpa menggagalkan
// item lain yang valid dalam satu batch.
const Joi = require("joi");
const { HttpError } = require("../helpers/http.error.helper");
const { createFieldReportIdempotent } = require("../database/fieldReport.database");

const MAX_BATCH_SIZE = 50;
const COMMUNITY_DISCLAIMER =
  "Laporan lapangan merupakan data komunitas yang belum terverifikasi dan bukan merupakan kanal peringatan resmi PVMBG.";

const MESSAGES = {
  "object.base": "Item laporan harus berupa objek JSON",
  "any.required": "{#label} wajib diisi",
  "string.empty": "{#label} wajib diisi",
  "string.base": "{#label} harus berupa teks",
  "string.min": "{#label} minimal {#limit} karakter",
  "string.max": "{#label} maksimal {#limit} karakter",
  "number.base": "{#label} harus berupa angka",
  "number.min": "{#label} di luar rentang yang valid",
  "number.max": "{#label} di luar rentang yang valid",
  "date.base": "{#label} harus berupa tanggal ISO yang valid",
  "date.format": "{#label} harus berupa tanggal ISO yang valid",
};

const itemSchema = Joi.object({
  clientEventId: Joi.string().trim().min(4).max(100).required().label("clientEventId"),
  type: Joi.string().trim().min(2).max(80).required().label("type"),
  location: Joi.string().trim().min(2).max(160).required().label("location"),
  lat: Joi.number().min(-11.5).max(6.5).required().label("lat"),
  lng: Joi.number().min(94.5).max(141.5).required().label("lng"),
  description: Joi.string().trim().max(1000).allow(null, "").default(null).label("description"),
  reportedAt: Joi.date().iso().allow(null).default(null).label("reportedAt"),
});

function extractBatchItems(body) {
  let items = null;
  if (Array.isArray(body)) {
    items = body;
  } else if (body && typeof body === "object" && Array.isArray(body.reports)) {
    items = body.reports;
  }

  if (!items) {
    throw new HttpError(400, "Body harus berupa array laporan atau objek dengan field reports.");
  }
  if (items.length === 0) {
    throw new HttpError(400, "Daftar laporan tidak boleh kosong.");
  }
  if (items.length > MAX_BATCH_SIZE) {
    throw new HttpError(400, `Maksimal ${MAX_BATCH_SIZE} laporan per sinkronisasi.`);
  }
  return items;
}

function normalizeRawItem(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return raw;
  return {
    clientEventId: raw.clientEventId ?? raw.client_event_id,
    type: raw.type,
    location: raw.location ?? raw.locationLabel ?? raw.location_label,
    lat: raw.lat,
    lng: raw.lng,
    description: raw.description ?? null,
    reportedAt: raw.reportedAt ?? raw.reported_at ?? null,
  };
}

async function syncFieldReports(db, { body, reporterId, now = () => new Date() }) {
  const rawItems = extractBatchItems(body);
  const results = [];
  const summary = { total: rawItems.length, created: 0, duplicate: 0, failed: 0 };

  for (let index = 0; index < rawItems.length; index += 1) {
    const { findUnsafeString, sanitizeInput } = require("../helpers/validation.helper");
    const rawNormalized = normalizeRawItem(rawItems[index]);
    const unsafeText = rawNormalized !== null && rawNormalized !== undefined && findUnsafeString(rawNormalized);
    const normalized = unsafeText
      ? rawNormalized
      : sanitizeInput(rawNormalized, { multilineKeys: new Set(["description"]) });
    const { value, error } = unsafeText
      ? { value: null, error: { details: [{ message: "Laporan mengandung format atau skema teks tidak aman." }] } }
      : itemSchema.validate(normalized, {
          stripUnknown: true,
          messages: MESSAGES,
          errors: { wrap: { label: false } },
        });

    const fallbackClientEventId =
      normalized && typeof normalized === "object" && typeof normalized.clientEventId === "string"
        ? normalized.clientEventId.trim()
        : null;

    if (error) {
      summary.failed += 1;
      results.push({
        index,
        clientEventId: fallbackClientEventId,
        status: "invalid",
        message: error.details[0].message,
      });
      continue;
    }

    const { report, created } = await createFieldReportIdempotent(db, {
      client_event_id: value.clientEventId,
      type: value.type,
      description: value.description || null,
      location_label: value.location,
      lat: value.lat,
      lng: value.lng,
      reporter_id: reporterId ?? null,
      reported_at: value.reportedAt ?? now(),
    });

    if (created) {
      summary.created += 1;
      results.push({
        index,
        clientEventId: value.clientEventId,
        status: "created",
        report,
      });
    } else {
      summary.duplicate += 1;
      results.push({
        index,
        clientEventId: value.clientEventId,
        status: "duplicate",
        report,
      });
    }
  }

  return {
    message: "Sinkronisasi antrean luring selesai.",
    disclaimer: COMMUNITY_DISCLAIMER,
    summary,
    results,
    syncedAt: now().toISOString(),
  };
}

module.exports = {
  MAX_BATCH_SIZE,
  COMMUNITY_DISCLAIMER,
  syncFieldReports,
};
