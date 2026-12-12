// Query tabel users. password_hash hanya keluar lewat findUserByEmail (dipakai login).
const TABLE = "users";
const PUBLIC_COLUMNS = ["id", "name", "email", "role", "is_verified", "phone", "region"];

const normalizeEmail = (email) => String(email).trim().toLowerCase();

const findUserByEmail = (db, email) => db(TABLE).where({ email: normalizeEmail(email) }).first();

const findUserById = (db, id) => db(TABLE).where({ id }).first(PUBLIC_COLUMNS);

// Email duplikat → error MySQL ER_DUP_ENTRY dari unique key (ditangani pemanggil).
async function createUser(db, data) {
  const [id] = await db(TABLE).insert({ ...data, email: normalizeEmail(data.email) });
  return findUserById(db, id);
}

const touchLastLogin = (db, id) => db(TABLE).where({ id }).update({ last_login_at: new Date() });

const listPendingVolunteers = async (db) => {
  const rows = await db(TABLE)
    .where({ role: "relawan", is_verified: false })
    .orderBy("created_at", "asc")
    .select(PUBLIC_COLUMNS);
  return rows.map(toPublicUser);
};

async function verifyVolunteerById(db, id) {
  const updated = await db(TABLE)
    .where({ id, role: "relawan" })
    .update({ is_verified: true, updated_at: new Date() });
  if (!updated) return null;
  const row = await findUserById(db, id);
  return row ? toPublicUser(row) : null;
}

const toPublicUser = (row) => ({
  id: row.id,
  name: row.name,
  email: row.email,
  role: row.role,
  isVerified: Boolean(row.is_verified),
  phone: row.phone,
  region: row.region,
});

module.exports = {
  findUserByEmail,
  findUserById,
  createUser,
  touchLastLogin,
  listPendingVolunteers,
  verifyVolunteerById,
  toPublicUser,
};
