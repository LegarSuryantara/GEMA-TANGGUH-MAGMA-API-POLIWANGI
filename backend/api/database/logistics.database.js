// Query tabel logistics (monitor stok logistik posko & armada siaga).
const TABLE = "logistics";

const toPublicLogistics = (row) => ({
  id: row.id,
  name: row.name,
  available: Number(row.available),
  target: Number(row.target),
  unit: row.unit,
  tone: row.tone || "green",
  isFleet: Boolean(row.is_fleet),
  updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : null,
});

async function listLogistics(db) {
  const rows = await db(TABLE).orderBy("is_fleet", "asc").orderBy("id", "asc");
  return rows.map(toPublicLogistics);
}

async function findLogisticsById(db, id) {
  const row = await db(TABLE).where({ id }).first();
  return row ? toPublicLogistics(row) : null;
}

async function createLogistics(db, data) {
  const [id] = await db(TABLE).insert(data);
  return findLogisticsById(db, id);
}

async function updateLogistics(db, id, patch) {
  const count = await db(TABLE)
    .where({ id })
    .update({ ...patch, updated_at: new Date() });
  if (!count) return null;
  return findLogisticsById(db, id);
}

module.exports = {
  TABLE,
  toPublicLogistics,
  listLogistics,
  findLogisticsById,
  createLogistics,
  updateLogistics,
};
