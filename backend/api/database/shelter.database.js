// Query tabel shelters (posko / titik kumpul evakuasi).
const TABLE = "shelters";

const toPublicShelter = (row) => ({
  id: row.id,
  code: row.code || null,
  name: row.name,
  occupied: Number(row.occupied),
  capacity: Number(row.capacity),
  status: row.status,
  icon: row.icon || "tent",
  lat: Number(row.lat),
  lng: Number(row.lng),
  pos: [Number(row.lat), Number(row.lng)],
});

async function listShelters(db) {
  const rows = await db(TABLE).orderBy("id", "asc");
  return rows.map(toPublicShelter);
}

async function findShelterById(db, id) {
  const row = await db(TABLE).where({ id }).first();
  return row ? toPublicShelter(row) : null;
}

async function createShelter(db, data) {
  const [id] = await db(TABLE).insert(data);
  return findShelterById(db, id);
}

async function updateShelter(db, id, patch) {
  const count = await db(TABLE)
    .where({ id })
    .update({ ...patch, updated_at: new Date() });
  if (!count) return null;
  return findShelterById(db, id);
}

module.exports = {
  TABLE,
  toPublicShelter,
  listShelters,
  findShelterById,
  createShelter,
  updateShelter,
};
