// Autentikasi JWT + otorisasi peran.
// User dibaca ulang dari DB setiap request, jadi akun yang dihapus atau perannya
// diubah langsung berlaku tanpa menunggu token kedaluwarsa.
const jwt = require("jsonwebtoken");
const { findUserById, toPublicUser } = require("../database/user.database");

const deny = (res, status, message) => res.status(status).json({ message });

const verifyToken = ({ config, db }) => async (req, res, next) => {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) return deny(res, 401, "Silakan masuk terlebih dahulu.");

  let payload;
  try {
    // Hanya HS256: token alg "none" atau algoritma lain ditolak.
    payload = jwt.verify(header.slice(7), config.jwt.secret, { algorithms: ["HS256"] });
  } catch {
    payload = null;
  }

  // Error DB sengaja tidak ditangkap: itu masalah server (500), bukan sesi tidak valid.
  const row = Number.isInteger(payload?.userId) ? await findUserById(db, payload.userId) : undefined;
  if (!row) return deny(res, 401, "Sesi tidak valid atau kedaluwarsa. Silakan masuk kembali.");

  req.user = toPublicUser(row);
  next();
};

const optionalToken = ({ config, db }) => async (req, res, next) => {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) {
    req.user = null;
    return next();
  }
  let payload;
  try {
    payload = jwt.verify(header.slice(7), config.jwt.secret, { algorithms: ["HS256"] });
  } catch {
    payload = null;
  }
  const row = Number.isInteger(payload?.userId) ? await findUserById(db, payload.userId) : undefined;
  req.user = row ? toPublicUser(row) : null;
  next();
};

// Pasang setelah verifyToken. Contoh: requireRole("relawan").
const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return deny(res, 403, "Anda tidak memiliki akses untuk fitur ini.");
  }
  next();
};

// Pasang setelah verifyToken untuk data sensitif (kelompok rentan, moderasi, kelola posko).
// Relawan yang belum diverifikasi ditolak bila VOLUNTEER_REQUIRE_VERIFICATION aktif.
const requireVerifiedRelawan = ({ config } = {}) => (req, res, next) => {
  if (!req.user || req.user.role !== "relawan") {
    return deny(res, 403, "Anda tidak memiliki akses untuk fitur ini.");
  }
  const mustVerify = config?.volunteerRequireVerification ?? true;
  if (mustVerify && !req.user.isVerified) {
    return deny(res, 403, "Akun relawan Anda masih menunggu verifikasi relawan desa.");
  }
  next();
};

const requireVerifiedVolunteer = requireVerifiedRelawan;

module.exports = { verifyToken, optionalToken, requireRole, requireVerifiedRelawan, requireVerifiedVolunteer };
