// Kelola monitor logistik posko & armada siaga (Destana).
const Joi = require("joi");
const sanitizeHtml = require("sanitize-html");
const { HttpError } = require("../helpers/http.error.helper");
const {
  listLogistics,
  findLogisticsById,
  createLogistics,
  updateLogistics,
} = require("../database/logistics.database");

const cleanText = (value) =>
  sanitizeHtml(String(value ?? ""), { allowedTags: [], allowedAttributes: {} }).trim();

const createSchema = Joi.object({
  name: Joi.string().trim().min(2).max(120).required(),
  available: Joi.number().integer().min(0).max(10000000).required(),
  target: Joi.number().integer().min(1).max(10000000).required(),
  unit: Joi.string().trim().min(1).max(30).default("unit"),
  tone: Joi.string().valid("amber", "sky", "green", "red").default("green"),
  isFleet: Joi.boolean().default(false),
});

const updateSchema = Joi.object({
  name: Joi.string().trim().min(2).max(120),
  available: Joi.number().integer().min(0).max(10000000),
  target: Joi.number().integer().min(1).max(10000000),
  unit: Joi.string().trim().min(1).max(30),
  tone: Joi.string().valid("amber", "sky", "green", "red"),
  isFleet: Joi.boolean(),
}).min(1);

function validate(schema, body) {
  const { value, error } = schema.validate(body ?? {}, { stripUnknown: true });
  if (error) throw new HttpError(400, error.details[0].message);
  return value;
}

const list = ({ db }) => async (req, res) => {
  const items = await listLogistics(db);
  res.json({ items });
};

const create = ({ db }) => async (req, res) => {
  const data = validate(createSchema, req.body);
  const name = cleanText(data.name);
  const unit = cleanText(data.unit || "unit") || "unit";
  if (name.length < 2) throw new HttpError(400, "Nama logistik minimal 2 karakter.");

  const item = await createLogistics(db, {
    name,
    available: data.available,
    target: data.target,
    unit,
    tone: data.tone,
    is_fleet: Boolean(data.isFleet),
    updated_by: req.user.id,
  });

  res.status(201).json({ message: `Logistik "${item.name}" berhasil ditambahkan.`, item });
};

const update = ({ db }) => async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, "ID logistik tidak valid.");

  const data = validate(updateSchema, req.body);
  const patch = { updated_by: req.user.id };
  if (data.name !== undefined) {
    const clean = cleanText(data.name);
    if (clean.length < 2) throw new HttpError(400, "Nama logistik minimal 2 karakter.");
    patch.name = clean;
  }
  if (data.available !== undefined) patch.available = data.available;
  if (data.target !== undefined) patch.target = data.target;
  if (data.unit !== undefined) patch.unit = cleanText(data.unit) || "unit";
  if (data.tone !== undefined) patch.tone = data.tone;
  if (data.isFleet !== undefined) patch.is_fleet = Boolean(data.isFleet);

  const existing = await findLogisticsById(db, id);
  if (!existing) throw new HttpError(404, "Item logistik tidak ditemukan.");

  const item = await updateLogistics(db, id, patch);
  res.json({ message: `Stok "${item.name}" diperbarui.`, item });
};

module.exports = { list, create, update };
