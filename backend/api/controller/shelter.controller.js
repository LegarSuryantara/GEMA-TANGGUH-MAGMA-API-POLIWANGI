// Kelola titik kumpul / posko evakuasi (Destana).
const Joi = require("joi");
const sanitizeHtml = require("sanitize-html");
const { HttpError } = require("../helpers/http.error.helper");
const { listShelters, findShelterById, createShelter, updateShelter } = require("../database/shelter.database");

const DEFAULT_CENTER = Object.freeze({ lat: -8.1612, lng: 114.0184 });

const cleanText = (value) =>
  sanitizeHtml(String(value ?? ""), { allowedTags: [], allowedAttributes: {} }).trim();

const createSchema = Joi.object({
  name: Joi.string().trim().min(2).max(120).required(),
  capacity: Joi.number().integer().min(1).max(100000).required(),
  occupied: Joi.number().integer().min(0).max(100000).default(0),
  status: Joi.string().valid("Aktif", "Siaga", "Penuh", "Tutup").default("Siaga"),
  icon: Joi.string().valid("tent", "school").default("tent"),
  lat: Joi.number().min(-11.5).max(6.5),
  lng: Joi.number().min(94.5).max(141.5),
});

const updateSchema = Joi.object({
  name: Joi.string().trim().min(2).max(120),
  capacity: Joi.number().integer().min(1).max(100000),
  occupied: Joi.number().integer().min(0).max(100000),
  status: Joi.string().valid("Aktif", "Siaga", "Penuh", "Tutup"),
  icon: Joi.string().valid("tent", "school"),
  lat: Joi.number().min(-11.5).max(6.5),
  lng: Joi.number().min(94.5).max(141.5),
}).min(1);

function validate(schema, body) {
  const { value, error } = schema.validate(body ?? {}, { stripUnknown: true });
  if (error) throw new HttpError(400, error.details[0].message);
  return value;
}

const list = ({ db }) => async (req, res) => {
  const items = await listShelters(db);
  res.json({ items });
};

const create = ({ db }) => async (req, res) => {
  const data = validate(createSchema, req.body);
  const name = cleanText(data.name);
  if (name.length < 2) throw new HttpError(400, "Nama posko minimal 2 karakter.");
  if (data.occupied > data.capacity) {
    throw new HttpError(400, "Jumlah terisi tidak boleh melebihi kapasitas posko.");
  }

  const icon = data.icon || (/sdn|sekolah|smp|sma/i.test(name) ? "school" : "tent");
  const lat = data.lat ?? Number((DEFAULT_CENTER.lat + (Math.random() - 0.5) * 0.004).toFixed(6));
  const lng = data.lng ?? Number((DEFAULT_CENTER.lng + (Math.random() - 0.5) * 0.004).toFixed(6));

  const shelter = await createShelter(db, {
    name,
    capacity: data.capacity,
    occupied: data.occupied,
    status: data.occupied >= data.capacity ? "Penuh" : data.status,
    icon,
    lat,
    lng,
    created_by: req.user.id,
  });

  res.status(201).json({ message: "Posko evakuasi berhasil disimpan.", shelter });
};

const update = ({ db }) => async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, "ID posko tidak valid.");

  const existing = await findShelterById(db, id);
  if (!existing) throw new HttpError(404, "Posko tidak ditemukan.");

  const data = validate(updateSchema, req.body);
  const patch = { ...data };
  if (patch.name !== undefined) {
    patch.name = cleanText(patch.name);
    if (patch.name.length < 2) throw new HttpError(400, "Nama posko minimal 2 karakter.");
  }
  const nextCapacity = patch.capacity ?? existing.capacity;
  const nextOccupied = patch.occupied ?? existing.occupied;
  if (nextOccupied > nextCapacity) {
    throw new HttpError(400, "Jumlah terisi tidak boleh melebihi kapasitas posko.");
  }

  const shelter = await updateShelter(db, id, patch);
  res.json({ message: "Posko evakuasi diperbarui.", shelter });
};

module.exports = { list, create, update };
