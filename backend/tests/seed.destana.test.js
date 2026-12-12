const { test, before, beforeEach, after } = require("node:test");
const assert = require("node:assert/strict");
const { createApp } = require("../app");
const { setupTestDb, truncateTables } = require("./helpers/test.db");
const { testConfig, startServer, postJson } = require("./helpers/test.app");
const { createFieldReportIdempotent } = require("../api/database/fieldReport.database");

let db;
let server;
let api;

before(async () => {
  db = await setupTestDb();
  ({ server, baseUrl: api } = await startServer(createApp(testConfig(), db)));
});
beforeEach(() => truncateTables(db));
after(async () => {
  server.close();
  await db.destroy();
});

const runAllSeeds = async () => {
  await db.seed.run({ specific: "01_demo_users.js" });
  await db.seed.run({ specific: "02_destana_demo.js" });
};

test("destana demo seed is idempotent and seeds desa accounts, shelters, residents, and reports", async () => {
  await runAllSeeds();
  await runAllSeeds();

  const wargaLogin = await postJson(`${api}/api/auth/login`, {
    email: "warga@desa.id",
    password: "warga123",
  });
  assert.equal(wargaLogin.status, 200);
  const wargaBody = await wargaLogin.json();
  assert.equal(wargaBody.user.role, "warga");
  assert.equal(wargaBody.user.isVerified, true);

  const relawanLogin = await postJson(`${api}/api/auth/login`, {
    email: "relawan@desa.id",
    password: "relawan123",
  });
  assert.equal(relawanLogin.status, 200);
  const relawanBody = await relawanLogin.json();
  assert.equal(relawanBody.user.role, "relawan");
  assert.equal(relawanBody.user.isVerified, true);

  // Akun dari 01_demo_users.js tetap utuh dan tidak rusak.
  const demoRelawan = await postJson(`${api}/api/auth/login`, {
    email: "relawan@demo.id",
    password: "relawan123",
  });
  assert.equal(demoRelawan.status, 200);

  const shelters = await db("shelters").orderBy("id", "asc");
  assert.equal(shelters.length, 2);
  assert.deepEqual(
    shelters.map((s) => [s.name, s.occupied, s.capacity, s.status]),
    [
      ["Balai Desa", 42, 150, "Aktif"],
      ["SDN 2", 18, 100, "Siaga"],
    ],
  );

  const residents = await db("vulnerable_residents").orderBy("id", "asc");
  assert.equal(residents.length, 3);

  const reports = await db("field_reports");
  assert.equal(reports.length, 1);
  assert.equal(reports[0].client_event_id, "seed-report-retakan-001");
});

test("field_reports createFieldReportIdempotent deduplicates repeated offline sync by clientEventId", async () => {
  await db.seed.run({ specific: "02_destana_demo.js" });
  const warga = await db("users").where({ email: "warga@desa.id" }).first();

  const payload = {
    client_event_id: "offline-evt-20261211-abc",
    user_id: warga.id,
    type: "Hujan Abu",
    location: "Dusun Krajan RT 02/01",
    lat: -8.1612,
    lng: 114.0184,
    reported_at: "2026-12-11T10:00:00.000Z",
  };

  const first = await createFieldReportIdempotent(db, payload);
  const second = await createFieldReportIdempotent(db, payload);

  assert.equal(first.created, true);
  assert.equal(second.created, false);
  assert.equal(second.report.id, first.report.id);

  const [{ count }] = await db("field_reports").where({ client_event_id: "offline-evt-20261211-abc" }).count({ count: "*" });
  assert.equal(Number(count), 1);
});
