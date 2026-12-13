// Register & login. Field JSON mengikuti form frontend: name, email, password, role (warga | relawan).
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Joi = require("joi");
const { HttpError } = require("../helpers/http.error.helper");
const {
  findUserByEmail,
  createUser,
  touchLastLogin,
  listPendingVolunteers,
  verifyVolunteerById,
  toPublicUser,
} = require("../database/user.database");

const BCRYPT_COST = 10;
// Dibandingkan saat email tidak terdaftar, agar waktu respons login sama
// dengan email terdaftar (akun tidak bisa ditebak dari lamanya respons).
const DUMMY_HASH = bcrypt.hashSync("tidak-dipakai-untuk-apa-pun", BCRYPT_COST);

const { validateBody, SAFE_PHONE_REGEX } = require("../helpers/validation.helper");

const registerSchema = Joi.object({
  name: Joi.string().trim().min(2).max(120).required(),
  email: Joi.string().trim().email().max(191).required(),
  password: Joi.string().min(8).max(128).required(),
  role: Joi.string().valid("warga", "relawan").default("warga"),
  phone: Joi.string().trim().pattern(SAFE_PHONE_REGEX).max(30).allow("", null).label("Nomor telepon"),
  region: Joi.string().trim().min(2).max(120).allow("", null).label("Wilayah"),
});

const loginSchema = Joi.object({
  email: Joi.string().trim().email().max(191).required(),
  password: Joi.string().min(1).max(128).required(),
  // Peran yang dipilih di form login (opsional). Bila dikirim, harus sama dengan peran akun.
  role: Joi.string().valid("warga", "relawan"),
});

// Pesan validasi untuk pengguna (bahasa Indonesia). {#label} = nama field.
const MESSAGES = {
  "object.base": "Body harus berupa objek JSON",
  "any.required": "{#label} wajib diisi",
  "string.empty": "{#label} wajib diisi",
  "string.base": "{#label} harus berupa teks",
  "string.min": "{#label} minimal {#limit} karakter",
  "string.max": "{#label} maksimal {#limit} karakter",
  "string.email": "{#label} harus berupa alamat email yang valid",
  "any.only": "{#label} harus salah satu dari {#valids}",
};

// Field tak dikenal (mis. role saat login) dibuang, bukan ditolak.
function validate(schema, body) {
  const { value, error } = schema.validate(body ?? {}, {
    stripUnknown: true,
    messages: MESSAGES,
    errors: { wrap: { label: false } },
  });
  if (error) throw new HttpError(400, error.details[0].message);
  return value;
}

function signSession(config, row) {
  const user = toPublicUser(row);
  const token = jwt.sign({ userId: user.id, role: user.role }, config.jwt.secret, {
    algorithm: "HS256",
    expiresIn: config.jwt.expiresIn,
  });
  return { token, tokenType: "Bearer", expiresIn: config.jwt.expiresIn, user };
}

const register = ({ config, db }) => async (req, res) => {
  const data = validateBody(registerSchema, req.body);

  let row;
  try {
    row = await createUser(db, {
      name: data.name,
      email: data.email,
      password_hash: await bcrypt.hash(data.password, BCRYPT_COST),
      role: data.role,
      // Warga langsung aktif; relawan menunggu verifikasi bila VOLUNTEER_REQUIRE_VERIFICATION=1.
      is_verified: data.role === "warga" || !config.volunteerRequireVerification,
      phone: data.phone || null,
      region: data.region || null,
    });
  } catch (err) {
    // Unique key email: juga menangkap dua pendaftaran serentak dengan email yang sama.
    if (err.code === "ER_DUP_ENTRY") throw new HttpError(409, "Email sudah terdaftar.");
    throw err;
  }

  res.status(201).json({ message: "Akun berhasil dibuat.", ...signSession(config, row) });
};

const login = ({ config, db }) => async (req, res) => {
  const { email, password, role } = validate(loginSchema, req.body);

  const row = await findUserByEmail(db, email);
  const matches = await bcrypt.compare(password, row ? row.password_hash : DUMMY_HASH);
  if (!row || !matches) throw new HttpError(401, "Email atau kata sandi salah.");
  // Dicek SETELAH password benar, agar peran akun tidak bocor ke yang tidak tahu password.
  if (role && role !== row.role) {
    throw new HttpError(403, `Akun ini terdaftar sebagai ${row.role}, bukan ${role}.`);
  }

  await touchLastLogin(db, row.id);
  res.json({ message: "Berhasil masuk.", ...signSession(config, row) });
};

const me = () => (req, res) => {
  res.json({ user: req.user });
};

const pendingVolunteers = ({ db }) => async (req, res) => {
  const items = await listPendingVolunteers(db);
  res.json({ items });
};

const verifyVolunteer = ({ db }) => async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, "ID relawan tidak valid.");
  const user = await verifyVolunteerById(db, id);
  if (!user) throw new HttpError(404, "Akun relawan tidak ditemukan.");
  res.json({ message: "Relawan berhasil diverifikasi.", user });
};

module.exports = { register, login, me, pendingVolunteers, verifyVolunteer, signSession };
