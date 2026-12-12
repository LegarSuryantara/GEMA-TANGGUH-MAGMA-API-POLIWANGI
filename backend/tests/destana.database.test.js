const { test, before, beforeEach, after } = require("node:test");
const assert = require("node:assert/strict");
const { setupTestDb, truncateTables } = require("./helpers/test.db");
const { createUser } = require("../api/database/user.database");
const { createShelter, updateShelter, listShelters } = require("../api/database/shelter.database");
const {
  createResident,
  listResidents,
  transitionResidentStatus,
  getDashboardSummary,
} = require("../api/database/resident.database");
const {
  createOrFindReport,
  listReports,
  verifyReportById,
} = require("../api/database/report.database");
const { getFieldReportStats } = require("../api/database/fieldReport.database");

const TEST_DATA_KEY = "a".repeat(64);
let db;

before(async () => {
  db = await setupTestDb();
});
beforeEach(() => truncateTables(db));
after(() => db.destroy());

test("resident database encrypts PII at rest and updates shelter occupancy transactionally", async () => {
  const shelter = await createShelter(db, {
    code: "BALAI-TEST",
    name: "Balai Test",
    occupied: 0,
    capacity: 2,
    status: "Siaga",
    icon: "tent",
    lat: -8.158,
    lng: 114.021,
  });
  assert.equal(shelter.occupied, 0);

  const resident = await createResident(
    db,
    {
      name: "Mbah Suyati Test",
      address: "Krajan RT 01",
      lat: -8.16,
      lng: 114.02,
      krbZone: "Zona KRB III",
      tags: ["Lansia", "Tandu"],
      shelterId: shelter.id,
    },
    TEST_DATA_KEY
  );
  assert.equal(resident.name, "Mbah Suyati Test");

  const rawRow = await db("vulnerable_residents").where({ id: resident.id }).first();
  assert.ok(rawRow.name_enc.startsWith("enc:"));
  assert.equal(rawRow.name_enc.includes("Suyati"), false);

  const decryptedList = await listResidents(db, TEST_DATA_KEY);
  assert.equal(decryptedList[0].address, "Krajan RT 01");

  await transitionResidentStatus(db, { id: resident.id, status: "done", dataKey: TEST_DATA_KEY });
  const sheltersAfter = await listShelters(db);
  assert.equal(sheltersAfter[0].occupied, 1);

  const updated = await updateShelter(db, shelter.id, { status: "Aktif" });
  assert.equal(updated.status, "Aktif");

  const summary = await getDashboardSummary(db);
  assert.equal(summary.totalResidents, 1);
  assert.equal(summary.evacuatedResidents, 1);
  assert.equal(summary.totalShelterOccupied, 1);
});

test("report database enforces client_event_id idempotency and community moderation layer", async () => {
  const reporter = await createUser(db, {
    name: "Pelapor Uji",
    email: "pelapor@desa.id",
    password_hash: "$2b$10$abcdefghijklmnopqrstuv",
    role: "warga",
    is_verified: true,
  });

  const first = await createOrFindReport(db, {
    user_id: reporter.id,
    client_event_id: "evt-unique-001",
    type: "Jalan Longsor / Putus",
    location: "Dusun Krajan",
    lat: -8.161,
    lng: 114.018,
    verified: false,
    reported_at: new Date(),
  });
  assert.equal(first.created, true);

  const duplicate = await createOrFindReport(db, {
    user_id: reporter.id,
    client_event_id: "evt-unique-001",
    type: "Jalan Longsor / Putus",
    location: "Dusun Krajan",
    lat: -8.161,
    lng: 114.018,
    verified: false,
    reported_at: new Date(),
  });
  assert.equal(duplicate.created, false);
  assert.equal(duplicate.report.id, first.report.id);

  assert.equal((await listReports(db, { includeUnverified: false })).length, 0);
  assert.equal((await listReports(db, { includeUnverified: true })).length, 1);
  assert.deepEqual(await getFieldReportStats(db), { total: 1, unverified: 1, verified: 0 });

  await verifyReportById(db, { id: first.report.id, verifierId: reporter.id });
  assert.equal((await listReports(db, { includeUnverified: false })).length, 1);
  assert.deepEqual(await getFieldReportStats(db), { total: 1, unverified: 0, verified: 1 });
});
