// Query tabel sos_requests dengan enkripsi AES-256-GCM pada nama & alamat warga pengirim SOS.
const crypto = require("node:crypto");
const { HttpError } = require("../helpers/http.error.helper");
const { protectText, revealText, parseTags } = require("./resident.database");

const TABLE = "sos_requests";

function toSosModel(row, dataKey, { includeClientToken = false } = {}) {
  const lat = Number(row.lat);
  const lng = Number(row.lng);
  const address = row.address_enc ? revealText(row.address_enc, dataKey) : "";
  const model = {
    id: row.id,
    name: revealText(row.name_enc, dataKey),
    address,
    lat,
    lng,
    pos: [lat, lng],
    tags: parseTags(row.tags),
    peopleCount: row.people_count || "",
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
  if (includeClientToken) {
    model.clientToken = row.client_token;
  }
  return model;
}

async function findSosById(db, id, dataKey, options = {}) {
  const row = await db(TABLE).where({ id }).first();
  return row ? toSosModel(row, dataKey, options) : null;
}

async function findSosByClientToken(db, clientToken, dataKey) {
  if (!clientToken) return null;
  const row = await db(TABLE).where({ client_token: clientToken }).first();
  return row ? toSosModel(row, dataKey, { includeClientToken: true }) : null;
}

async function createSosRequest(db, data, dataKey) {
  const clientToken = crypto.randomBytes(24).toString("hex");
  const [id] = await db(TABLE).insert({
    client_token: clientToken,
    user_id: data.userId ?? null,
    name_enc: protectText(data.name || "Warga Darurat", dataKey),
    address_enc: data.address ? protectText(data.address, dataKey) : null,
    lat: data.lat,
    lng: data.lng,
    tags: JSON.stringify(Array.isArray(data.tags) ? data.tags : []),
    people_count: data.peopleCount || null,
    status: "menunggu",
  });
  return findSosById(db, id, dataKey, { includeClientToken: true });
}

async function listSosRequests(db, dataKey) {
  const rows = await db(TABLE).orderBy("id", "desc").limit(50);
  return rows.map((row) => toSosModel(row, dataKey));
}

async function updateSosByClientToken(db, { clientToken, action, name, address, tags, peopleCount }, dataKey) {
  const row = await db(TABLE).where({ client_token: clientToken }).first();
  if (!row) throw new HttpError(404, "Permintaan SOS tidak ditemukan.");

  if (row.status === "terjemput" || row.status === "dibatalkan") {
    throw new HttpError(409, "Permintaan SOS sudah selesai atau dibatalkan.");
  }

  const updates = { updated_at: new Date() };
  if (action === "cancel") {
    updates.status = "dibatalkan";
  } else {
    if (name !== undefined) updates.name_enc = protectText(name || "Warga Darurat", dataKey);
    if (address !== undefined) updates.address_enc = address ? protectText(address, dataKey) : null;
    if (tags !== undefined) updates.tags = JSON.stringify(tags);
    if (peopleCount !== undefined) updates.people_count = peopleCount || null;
  }

  await db(TABLE).where({ id: row.id }).update(updates);
  return findSosById(db, row.id, dataKey, { includeClientToken: true });
}

async function updateSosStatusByRelawan(db, { id, status, handledBy }, dataKey) {
  const row = await db(TABLE).where({ id }).first();
  if (!row) throw new HttpError(404, "Permintaan SOS tidak ditemukan.");
  if (row.status === "dibatalkan") {
    throw new HttpError(409, "Permintaan SOS sudah dibatalkan oleh pengirim.");
  }

  await db(TABLE).where({ id }).update({
    status,
    handled_by: handledBy ?? row.handled_by ?? null,
    updated_at: new Date(),
  });
  return findSosById(db, id, dataKey);
}

module.exports = {
  createSosRequest,
  findSosById,
  findSosByClientToken,
  listSosRequests,
  updateSosByClientToken,
  updateSosStatusByRelawan,
};
