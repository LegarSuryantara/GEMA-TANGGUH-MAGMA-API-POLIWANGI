// Query tabel field_reports (laporan kondisi lapangan warga + batch sync idempoten).
const TABLE = "field_reports";

const COMMUNITY_LAYER_INFO = Object.freeze({
  layer: "community",
  source: "Laporan Warga Komunitas",
  disclaimer: "Laporan kondisi lapangan warga (terpisah dari data resmi MAGMA Indonesia, PVMBG).",
});

function toPublicReport(row) {
  const lat = Number(row.lat);
  const lng = Number(row.lng);
  return {
    id: row.id,
    clientEventId: row.client_event_id,
    type: row.type,
    location: row.location,
    description: row.description || null,
    lat,
    lng,
    pos: [lat, lng],
    coord: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
    photoUrl: row.photo_file ? `/api/reports/photo/${row.photo_file}` : null,
    verified: Boolean(row.verified),
    verifiedAt: row.verified_at ? new Date(row.verified_at).toISOString() : null,
    reportedAt: row.reported_at ? new Date(row.reported_at).toISOString() : null,
  };
}

async function listReports(db, { includeUnverified = false } = {}) {
  const query = db(TABLE).orderBy("reported_at", "desc").orderBy("id", "desc").limit(200);
  if (!includeUnverified) query.where({ verified: true });
  const rows = await query;
  return rows.map(toPublicReport);
}

async function findReportById(db, id) {
  const row = await db(TABLE).where({ id }).first();
  return row ? toPublicReport(row) : null;
}

async function findReportByClientEventId(db, clientEventId) {
  const row = await db(TABLE).where({ client_event_id: clientEventId }).first();
  return row ? toPublicReport(row) : null;
}

// Idempoten terhadap client_event_id: pengiriman ulang antrean luring tidak membuat duplikat.
async function createOrFindReport(db, data) {
  const existing = await findReportByClientEventId(db, data.client_event_id);
  if (existing) return { report: existing, created: false };

  try {
    const [id] = await db(TABLE).insert(data);
    const report = await findReportById(db, id);
    return { report, created: true };
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      const dup = await findReportByClientEventId(db, data.client_event_id);
      if (dup) return { report: dup, created: false };
    }
    throw err;
  }
}

async function verifyReportById(db, { id, verifierId }) {
  const count = await db(TABLE)
    .where({ id })
    .update({
      verified: true,
      verified_by: verifierId,
      verified_at: new Date(),
      updated_at: new Date(),
    });
  if (!count) return null;
  return findReportById(db, id);
}

module.exports = {
  COMMUNITY_LAYER_INFO,
  toPublicReport,
  listReports,
  findReportById,
  findReportByClientEventId,
  createOrFindReport,
  verifyReportById,
};
