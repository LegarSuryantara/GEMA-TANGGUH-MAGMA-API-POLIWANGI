// Query tabel vulnerable_residents dengan enkripsi AES-256-GCM untuk nama & alamat
// serta pembaruan kuota posko (shelters.occupied) secara transaksional.
const { encrypt, decrypt } = require("../helpers/crypto.helper");
const { HttpError } = require("../helpers/http.error.helper");
const { toPublicShelter } = require("./shelter.database");

const TABLE = "vulnerable_residents";
const HEX_64 = /^[0-9a-fA-F]{64}$/;

function protectText(plain, dataKey) {
  const text = String(plain ?? "");
  if (dataKey && HEX_64.test(dataKey)) {
    return `enc:${encrypt(text, dataKey)}`;
  }
  return `raw:${Buffer.from(text, "utf8").toString("base64url")}`;
}

function revealText(stored, dataKey) {
  const value = String(stored ?? "");
  if (value.startsWith("enc:")) {
    if (!dataKey || !HEX_64.test(dataKey)) return "[Terenkripsi]";
    try {
      return decrypt(value.slice(4), dataKey);
    } catch {
      return "[Terenkripsi]";
    }
  }
  if (value.startsWith("raw:")) {
    try {
      return Buffer.from(value.slice(4), "base64url").toString("utf8");
    } catch {
      return "";
    }
  }
  return value;
}

function parseTags(raw) {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function toResidentModel(row, dataKey) {
  const lat = Number(row.lat);
  const lng = Number(row.lng);
  return {
    id: row.id,
    name: revealText(row.name_enc, dataKey),
    address: revealText(row.address_enc, dataKey),
    lat,
    lng,
    pos: [lat, lng],
    krbZone: row.krb_zone,
    tags: parseTags(row.tags),
    status: row.status,
    shelterId: row.shelter_id ?? null,
  };
}

async function listResidents(db, dataKey) {
  const rows = await db(TABLE).orderBy("id", "asc");
  return rows.map((r) => toResidentModel(r, dataKey));
}

async function findResidentById(db, id, dataKey) {
  const row = await db(TABLE).where({ id }).first();
  return row ? toResidentModel(row, dataKey) : null;
}

async function createResident(db, data, dataKey) {
  const [id] = await db(TABLE).insert({
    name_enc: protectText(data.name, dataKey),
    address_enc: protectText(data.address, dataKey),
    lat: data.lat,
    lng: data.lng,
    krb_zone: data.krbZone,
    tags: JSON.stringify(data.tags),
    status: "pending",
    shelter_id: data.shelterId ?? null,
    created_by: data.createdBy ?? null,
  });
  return findResidentById(db, id, dataKey);
}

const NEXT_STATUS = Object.freeze({
  pending: "in_progress",
  in_progress: "done",
  done: "pending",
});

async function transitionResidentStatus(db, { id, status, shelterId, dataKey }) {
  return db.transaction(async (trx) => {
    const row = await trx(TABLE).where({ id }).forUpdate().first();
    if (!row) throw new HttpError(404, "Data warga rentan tidak ditemukan.");

    const nextStatus = status || NEXT_STATUS[row.status] || "pending";
    const wasDone = row.status === "done";
    const willBeDone = nextStatus === "done";

    let targetShelterId = shelterId ?? row.shelter_id ?? null;
    let updatedShelter = null;

    if (!wasDone && willBeDone) {
      let shelterRow = targetShelterId
        ? await trx("shelters").where({ id: targetShelterId }).forUpdate().first()
        : await trx("shelters").orderBy("id", "asc").forUpdate().first();

      if (shelterRow) {
        if (Number(shelterRow.occupied) >= Number(shelterRow.capacity)) {
          throw new HttpError(409, `Kapasitas posko ${shelterRow.name} sudah penuh.`);
        }
        const nextOccupied = Number(shelterRow.occupied) + 1;
        const nextShelterStatus =
          nextOccupied >= Number(shelterRow.capacity) ? "Penuh" : shelterRow.status;
        await trx("shelters")
          .where({ id: shelterRow.id })
          .update({ occupied: nextOccupied, status: nextShelterStatus, updated_at: new Date() });
        targetShelterId = shelterRow.id;
        shelterRow = await trx("shelters").where({ id: shelterRow.id }).first();
        updatedShelter = toPublicShelter(shelterRow);
      }
    } else if (wasDone && !willBeDone && row.shelter_id) {
      let shelterRow = await trx("shelters").where({ id: row.shelter_id }).forUpdate().first();
      if (shelterRow) {
        const nextOccupied = Math.max(0, Number(shelterRow.occupied) - 1);
        const nextShelterStatus =
          shelterRow.status === "Penuh" && nextOccupied < Number(shelterRow.capacity)
            ? "Aktif"
            : shelterRow.status;
        await trx("shelters")
          .where({ id: shelterRow.id })
          .update({ occupied: nextOccupied, status: nextShelterStatus, updated_at: new Date() });
        shelterRow = await trx("shelters").where({ id: shelterRow.id }).first();
        updatedShelter = toPublicShelter(shelterRow);
      }
    }

    await trx(TABLE)
      .where({ id })
      .update({
        status: nextStatus,
        shelter_id: targetShelterId,
        updated_at: new Date(),
      });

    const updatedRow = await trx(TABLE).where({ id }).first();
    return {
      resident: toResidentModel(updatedRow, dataKey),
      shelter: updatedShelter,
    };
  });
}

async function getDashboardSummary(db) {
  const [residents, shelters, reports] = await Promise.all([
    db(TABLE).select("status"),
    db("shelters").select("capacity", "occupied"),
    db("field_reports").select("verified"),
  ]);

  let pendingResidents = 0;
  let inProgressResidents = 0;
  let evacuatedResidents = 0;
  for (const r of residents) {
    if (r.status === "done") evacuatedResidents += 1;
    else if (r.status === "in_progress") inProgressResidents += 1;
    else pendingResidents += 1;
  }

  let totalShelterCapacity = 0;
  let totalShelterOccupied = 0;
  for (const s of shelters) {
    totalShelterCapacity += Number(s.capacity || 0);
    totalShelterOccupied += Number(s.occupied || 0);
  }

  let pendingReports = 0;
  let verifiedReports = 0;
  for (const rep of reports) {
    if (rep.verified) verifiedReports += 1;
    else pendingReports += 1;
  }

  return {
    totalResidents: residents.length,
    pendingResidents,
    inProgressResidents,
    evacuatedResidents,
    totalShelters: shelters.length,
    totalShelterCapacity,
    totalShelterOccupied,
    availableShelterCapacity: Math.max(0, totalShelterCapacity - totalShelterOccupied),
    pendingReports,
    verifiedReports,
  };
}

module.exports = {
  protectText,
  revealText,
  parseTags,
  listResidents,
  findResidentById,
  createResident,
  transitionResidentStatus,
  getDashboardSummary,
};
