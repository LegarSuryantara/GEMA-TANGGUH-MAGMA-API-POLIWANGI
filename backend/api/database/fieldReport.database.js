// Query tabel field_reports (laporan lapangan warga dengan kunci idempotensi luring client_event_id).
const TABLE = "field_reports";

const toIso = (value) => (value ? new Date(value).toISOString() : null);

function toPublicFieldReport(row) {
  const lat = Number(row.lat);
  const lng = Number(row.lng);
  const verified = Boolean(row.verified);
  return {
    id: row.id,
    clientEventId: row.client_event_id ?? null,
    type: row.type,
    description: row.description ?? null,
    location: row.location,
    lat,
    lng,
    pos: [lat, lng],
    photoFile: row.photo_file ?? null,
    verified,
    verificationStatus: verified ? "verified" : "unverified",
    userId: row.user_id ?? null,
    verifiedBy: row.verified_by ?? null,
    verifiedAt: toIso(row.verified_at),
    reportedAt: toIso(row.reported_at),
    createdAt: toIso(row.created_at),
  };
}

async function listFieldReports(db, { verified } = {}) {
  const query = db(TABLE).orderBy("reported_at", "desc").orderBy("id", "desc");
  if (typeof verified === "boolean") query.where({ verified });
  const rows = await query;
  return rows.map(toPublicFieldReport);
}

async function findByClientEventId(db, clientEventId) {
  if (!clientEventId) return null;
  const row = await db(TABLE).where({ client_event_id: clientEventId }).first();
  return row ? toPublicFieldReport(row) : null;
}

// Idempoten untuk sinkronisasi antrean luring: jika clientEventId sudah ada, kembalikan record eksisting.
async function createFieldReportIdempotent(db, data) {
  if (data.client_event_id) {
    const existing = await findByClientEventId(db, data.client_event_id);
    if (existing) return { report: existing, created: false };
  }

  const now = new Date();
  try {
    const [id] = await db(TABLE).insert({
      client_event_id: data.client_event_id,
      user_id: data.user_id ?? data.reporter_id,
      type: data.type,
      description: data.description ?? null,
      location: data.location ?? data.location_label,
      lat: data.lat,
      lng: data.lng,
      photo_file: data.photo_file ?? null,
      verified: Boolean(data.verified),
      reported_at: data.reported_at ? new Date(data.reported_at) : now,
      created_at: now,
      updated_at: now,
    });
    const row = await db(TABLE).where({ id }).first();
    return { report: toPublicFieldReport(row), created: true };
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY" && data.client_event_id) {
      const existing = await findByClientEventId(db, data.client_event_id);
      if (existing) return { report: existing, created: false };
    }
    throw err;
  }
}

async function getFieldReportStats(db) {
  const rows = await db(TABLE).select("verified").count({ count: "*" }).groupBy("verified");
  let verified = 0;
  let unverified = 0;
  for (const row of rows) {
    const n = Number(row.count);
    if (Boolean(row.verified)) verified += n;
    else unverified += n;
  }
  return {
    total: verified + unverified,
    unverified,
    verified,
  };
}

module.exports = {
  TABLE,
  toPublicFieldReport,
  listFieldReports,
  findByClientEventId,
  createFieldReportIdempotent,
  getFieldReportStats,
};
