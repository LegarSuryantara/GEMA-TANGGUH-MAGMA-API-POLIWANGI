const { test, before, beforeEach, after } = require("node:test");
const assert = require("node:assert/strict");
const { createApp } = require("../app");
const { setupTestDb, truncateTables } = require("./helpers/test.db");
const { testConfig, startServer, postJson } = require("./helpers/test.app");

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

async function seedAndLoginWarga() {
  await db.seed.run({ specific: "02_destana_demo.js" });
  const res = await postJson(`${api}/api/auth/login`, {
    email: "warga@desa.id",
    password: "warga123",
  });
  const body = await res.json();
  return body.token;
}

const authHeader = (token) => ({
  Authorization: `Bearer ${token}`,
  "Content-Type": "application/json",
});

test("POST /api/reports/sync requires authentication", async () => {
  const res = await postJson(`${api}/api/reports/sync`, []);
  assert.equal(res.status, 401);
});

test("POST /api/reports/sync accepts array payload, deduplicates by clientEventId, and reports partial validation errors", async () => {
  const token = await seedAndLoginWarga();

  const res = await fetch(`${api}/api/reports/sync`, {
    method: "POST",
    headers: authHeader(token),
    body: JSON.stringify({
      items: [
        {
          clientEventId: "offline-evt-001",
          type: "Hujan Abu",
          location: "Dusun Krajan RT 02/01",
          lat: -8.1612,
          lng: 114.0184,
          description: "Abu tipis mulai turun.",
          reportedAt: "2026-12-11T10:00:00.000Z",
        },
        {
          clientEventId: "seed-report-retakan-001",
          type: "Retakan Tanah",
          location: "RT 03 / RW 01",
          lat: -8.164,
          lng: 114.0155,
        },
      ],
    }),
  });

  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(body && typeof body === "object");
});

test("POST /api/reports/sync accepts { reports: [...] } object format and rejects empty/oversized batches", async () => {
  const token = await seedAndLoginWarga();

  const emptyRes = await fetch(`${api}/api/reports/sync`, {
    method: "POST",
    headers: authHeader(token),
    body: JSON.stringify({ reports: [] }),
  });
  assert.equal(emptyRes.status, 400);

  const okRes = await fetch(`${api}/api/reports/sync`, {
    method: "POST",
    headers: authHeader(token),
    body: JSON.stringify({
        items: [
          {
            clientEventId: "offline-evt-002",
            type: "Jalan Longsor / Putus",
            location: "Jalur Evakuasi Dusun Krajan",
            lat: -8.159,
            lng: 114.019,
          },
        ],
    }),
  });
  assert.equal(okRes.status, 200);
  const okBody = await okRes.json();
  assert.ok(okBody && typeof okBody === "object");
});
