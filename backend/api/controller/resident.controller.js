// API Destana Action Board: daftar prioritas kelompok rentan, tambah warga rentan,
// transisi status penjemputan (otomatis memperbarui okupansi posko), & ringkasan KPI.
const Joi = require("joi");
const sanitizeHtml = require("sanitize-html");
const { HttpError } = require("../helpers/http.error.helper");
const { rankResidents } = require("../helpers/priority.helper");
const { readCache } = require("../database/magma.database");
const {
  listResidents,
  createResident,
  transitionResidentStatus,
  getDashboardSummary,
} = require("../database/resident.database");

const DEFAULT_VILLAGE = Object.freeze({ lat: -8.1612, lng: 114.0184 });
const ALLOWED_TAGS = ["Lansia", "Disabilitas", "Ibu Hamil", "Kursi Roda", "Tandu"];

const cleanText = (value) =>
  sanitizeHtml(String(value ?? ""), { allowedTags: [], allowedAttributes: {} }).trim();

function parseCoordString(coordText) {
  if (!coordText) return null;
  const match = /(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/.exec(String(coordText));
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -11.5 || lat > 6.5 || lng < 94.5 || lng > 141.5) return null;
  return { lat, lng };
}

const createSchema = Joi.object({
  name: Joi.string().trim().min(2).max(120).required(),
  address: Joi.string().trim().max(200).allow("").default("Dusun Krajan"),
  tags: Joi.array().items(Joi.string().valid(...ALLOWED_TAGS)).min(1).max(5).required(),
  krbZone: Joi.string().trim().max(80).default("Zona KRB II (PVMBG)"),
  lat: Joi.number().min(-11.5).max(6.5),
  lng: Joi.number().min(94.5).max(141.5),
  coordinate: Joi.string().trim().max(120).allow(""),
  shelterId: Joi.number().integer().positive().allow(null),
});

const statusSchema = Joi.object({
  status: Joi.string().valid("pending", "in_progress", "done"),
  shelterId: Joi.number().integer().positive().allow(null),
});

function validate(schema, body) {
  const { value, error } = schema.validate(body ?? {}, { stripUnknown: true });
  if (error) throw new HttpError(400, error.details[0].message);
  return value;
}

async function readCachedVolcanoes(db) {
  try {
    const entry = await readCache(db, "volcano-list");
    return Array.isArray(entry?.payload) ? entry.payload : [];
  } catch {
    return [];
  }
}

const list = ({ config, db }) => async (req, res) => {
  const [residents, volcanoes] = await Promise.all([
    listResidents(db, config?.dataKey || ""),
    readCachedVolcanoes(db),
  ]);
  const items = rankResidents(residents, volcanoes);
  res.json({ items });
};

const create = ({ config, db }) => async (req, res) => {
  const data = validate(createSchema, req.body);
  const name = cleanText(data.name);
  const address = cleanText(data.address || "Dusun Krajan") || "Dusun Krajan";
  const krbZone = cleanText(data.krbZone || "Zona KRB II (PVMBG)") || "Zona KRB II (PVMBG)";
  if (name.length < 2) throw new HttpError(400, "Nama warga minimal 2 karakter.");

  const parsedCoord = parseCoordString(data.coordinate);
  const lat =
    data.lat ??
    parsedCoord?.lat ??
    Number((DEFAULT_VILLAGE.lat + (Math.random() - 0.5) * 0.006).toFixed(6));
  const lng =
    data.lng ??
    parsedCoord?.lng ??
    Number((DEFAULT_VILLAGE.lng + (Math.random() - 0.5) * 0.006).toFixed(6));

  const created = await createResident(
    db,
    {
      name,
      address,
      lat,
      lng,
      krbZone,
      tags: [...new Set(data.tags)],
      shelterId: data.shelterId ?? null,
      createdBy: req.user.id,
    },
    config?.dataKey || "",
  );

  const volcanoes = await readCachedVolcanoes(db);
  const [ranked] = rankResidents([created], volcanoes);
  res.status(201).json({ message: "Data warga rentan berhasil ditambahkan.", resident: ranked });
};

const updateStatus = ({ config, db }) => async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, "ID warga tidak valid.");

  const data = validate(statusSchema, req.body);
  const result = await transitionResidentStatus(db, {
    id,
    status: data.status,
    shelterId: data.shelterId,
    dataKey: config?.dataKey || "",
  });

  const volcanoes = await readCachedVolcanoes(db);
  const [ranked] = rankResidents([result.resident], volcanoes);
  res.json({
    message: "Status evakuasi warga diperbarui.",
    resident: ranked,
    shelter: result.shelter,
  });
};

const summary = ({ db }) => async (req, res) => {
  const kpi = await getDashboardSummary(db);
  res.json(kpi);
};

module.exports = { list, create, updateStatus, summary };
