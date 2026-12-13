const { test, before, beforeEach, after } = require("node:test");
const assert = require("node:assert/strict");
const { createApp } = require("../app");
const { setupTestDb, truncateTables } = require("./helpers/test.db");
const { testConfig, startServer, postJson } = require("./helpers/test.app");
const {
  cleanText,
  findUnsafeString,
  sanitizeInput,
} = require("../api/helpers/validation.helper");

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

async function seedAndLogin(role) {
  await db.seed.run({ specific: "02_destana_demo.js" });
  const email = role === "relawan" ? "relawan@desa.id" : "warga@desa.id";
  const password = role === "relawan" ? "relawan123" : "warga123";
  const res = await postJson(`${api}/api/auth/login`, { email, password });
  const body = await res.json();
  return body.token;
}

const authHeader = (token) => ({
  Authorization: `Bearer ${token}`,
  "Content-Type": "application/json",
});

test("validation helper strips HTML/null/control bytes, preserves Date and &, and rejects prototype pollution", () => {
  assert.equal(cleanText("<\u0000script>alert(1)</\u0000script>"), "");
  assert.equal(cleanText("Posko <b>Krajan</b> & Masjid"), "Posko Krajan & Masjid");
  assert.equal(cleanText("Baris1\r\nBaris2", { multiline: false }), "Baris1 Baris2");
  assert.equal(cleanText("Baris1\nBaris2", { multiline: true }), "Baris1\nBaris2");

  const stamp = new Date("2026-12-13T10:00:00.000Z");
  const malicious = JSON.parse(
    '{"name":"<b>Budi</b>","password":"p<1>","__proto__":{"polluted":true}}'
  );
  malicious.reportedAt = stamp;
  const cleaned = sanitizeInput(malicious);

  assert.equal(cleaned.name, "Budi");
  assert.equal(cleaned.password, "p<1>");
  assert.equal(cleaned.reportedAt, stamp);
  assert.equal({}.polluted, undefined);

  assert.equal(findUnsafeString({ location: "javascript:alert(1)" }), true);
  assert.equal(findUnsafeString({ location: "data:text/html,<script>1</script>" }), true);
  assert.equal(findUnsafeString({ password: "pass\u0000word" }), true);
  assert.equal(findUnsafeString({ name: "Selimut & Kasur" }), false);
});

test("POST /api/auth/register rejects XSS/unsafe phone/region and sanitizes display name", async () => {
  const xssName = await postJson(`${api}/api/auth/register`, {
    name: "<script>alert(1)</script>",
    email: "xss@desa.id",
    password: "password123",
  });
  assert.equal(xssName.status, 400);

  const badPhone = await postJson(`${api}/api/auth/register`, {
    name: "Budi Santoso",
    email: "budi.telp@desa.id",
    password: "password123",
    phone: "<script>08123</script>abc",
  });
  assert.equal(badPhone.status, 400);

  const unsafeScheme = await postJson(`${api}/api/auth/register`, {
    name: "Budi Santoso",
    email: "budi.uri@desa.id",
    password: "password123",
    region: "javascript:alert(1)",
  });
  assert.equal(unsafeScheme.status, 400);

  const cleanRes = await postJson(`${api}/api/auth/register`, {
    name: "<b>Siti</b> Aminah\u0007",
    email: "siti.aminah@desa.id",
    password: "password123",
    role: "warga",
    phone: "+62 812-3456-7890",
    region: "Dusun <i>Krajan</i> & Utara",
  });
  assert.equal(cleanRes.status, 201);
  const cleanBody = await cleanRes.json();
  assert.equal(cleanBody.user.name, "Siti Aminah");
  assert.equal(cleanBody.user.phone, "+62 812-3456-7890");
  assert.equal(cleanBody.user.region, "Dusun Krajan & Utara");
});

test("POST /api/reports and /api/reports/sync strip XSS, reject pure-XSS or unsafe schemes", async () => {
  const token = await seedAndLogin("warga");

  const pureXss = await fetch(`${api}/api/reports`, {
    method: "POST",
    headers: authHeader(token),
    body: JSON.stringify({
      type: "Hujan Abu",
      location: "<img src=x onerror=alert(1)>",
      coord: "-8.1612, 114.0184",
    }),
  });
  assert.equal(pureXss.status, 400);

  const outsideId = await fetch(`${api}/api/reports`, {
    method: "POST",
    headers: authHeader(token),
    body: JSON.stringify({
      type: "Hujan Abu",
      location: "Luar Wilayah",
      coord: "35.0, 139.0",
    }),
  });
  assert.equal(outsideId.status, 400);

  const cleanReport = await fetch(`${api}/api/reports`, {
    method: "POST",
    headers: authHeader(token),
    body: JSON.stringify({
      clientEventId: "sec-report-001",
      type: "Hujan Abu",
      location: "<b>Posko</b> & Balai Desa",
      description: "Abu turun tipis <script>alert(1)</script> di jalan.",
      coord: "-8.1612, 114.0184",
    }),
  });
  assert.equal(cleanReport.status, 201);
  const created = await cleanReport.json();
  assert.equal(created.report.location, "Posko & Balai Desa");
  assert.ok(!created.report.description.includes("<script>"));

  const syncXssRes = await fetch(`${api}/api/reports/sync`, {
    method: "POST",
    headers: authHeader(token),
    body: JSON.stringify({
      items: [
        {
          clientEventId: "sec-sync-xss",
          type: "Hujan Abu",
          location: "<script>alert(1)</script>",
          lat: -8.1612,
          lng: 114.0184,
        },
      ],
    }),
  });
  assert.equal(syncXssRes.status, 400);

  const syncSchemeRes = await fetch(`${api}/api/reports/sync`, {
    method: "POST",
    headers: authHeader(token),
    body: JSON.stringify({
      items: [
        {
          clientEventId: "sec-sync-scheme",
          type: "Retakan Tanah",
          location: "Dusun Rowo",
          description: "javascript:alert(1)",
          lat: -8.162,
          lng: 114.018,
        },
      ],
    }),
  });
  assert.equal(syncSchemeRes.status, 400);

  const syncOkRes = await fetch(`${api}/api/reports/sync`, {
    method: "POST",
    headers: authHeader(token),
    body: JSON.stringify({
      items: [
        {
          clientEventId: "sec-sync-ok",
          type: "Retakan Tanah",
          location: "Dusun <b>Krajan</b> & Timur",
          lat: -8.163,
          lng: 114.019,
        },
      ],
    }),
  });
  assert.equal(syncOkRes.status, 200);
  const syncBody = await syncOkRes.json();
  assert.equal(syncBody.syncedCount, 1);
  assert.equal(syncBody.items[0].location, "Dusun Krajan & Timur");
});

test("POST /api/shelters, /api/logistics, /api/residents, and /api/sos reject XSS and out-of-range inputs", async () => {
  const relawanToken = await seedAndLogin("relawan");
  const wargaToken = await seedAndLogin("warga");

  const badShelter = await fetch(`${api}/api/shelters`, {
    method: "POST",
    headers: authHeader(relawanToken),
    body: JSON.stringify({ name: "<svg onload=alert(1)>", capacity: 50, status: "Siaga" }),
  });
  assert.equal(badShelter.status, 400);

  const badLogistics = await fetch(`${api}/api/logistics`, {
    method: "POST",
    headers: authHeader(relawanToken),
    body: JSON.stringify({
      name: "Air Bersih & Tangki",
      available: -5,
      target: 100,
      unit: "L",
    }),
  });
  assert.equal(badLogistics.status, 400);

  const okLogistics = await fetch(`${api}/api/logistics`, {
    method: "POST",
    headers: authHeader(relawanToken),
    body: JSON.stringify({
      name: "Air <b>Bersih</b> & Tangki",
      available: 50,
      target: 100,
      unit: "L",
      tone: "sky",
    }),
  });
  assert.equal(okLogistics.status, 201);
  const logBody = await okLogistics.json();
  assert.equal(logBody.item.name, "Air Bersih & Tangki");

  const badResident = await fetch(`${api}/api/residents`, {
    method: "POST",
    headers: authHeader(relawanToken),
    body: JSON.stringify({
      name: "<script>alert(1)</script>",
      address: "RT 01",
      vulnerabilityCategories: ["Lansia"],
      aidNeeds: ["Tanpa Alat Bantu"],
      priorityScale: 2,
    }),
  });
  assert.equal(badResident.status, 400);

  const badSos = await fetch(`${api}/api/sos`, {
    method: "POST",
    headers: authHeader(wargaToken),
    body: JSON.stringify({
      clientToken: "sec-sos-bad-001",
      lat: 55.0,
      lng: 10.0,
    }),
  });
  assert.equal(badSos.status, 400);

  const okSos = await fetch(`${api}/api/sos`, {
    method: "POST",
    headers: authHeader(wargaToken),
    body: JSON.stringify({
      lat: -8.1612,
      lng: 114.0184,
    }),
  });
  assert.equal(okSos.status, 201);
  const createdSos = await okSos.json();
  const sosClientToken = createdSos.sos.clientToken;

  const badPatchSos = await fetch(`${api}/api/sos/mine`, {
    method: "PATCH",
    headers: authHeader(wargaToken),
    body: JSON.stringify({
      clientToken: sosClientToken,
      action: "update",
      address: "javascript:alert(1)",
    }),
  });
  assert.equal(badPatchSos.status, 400);

  const okPatchSos = await fetch(`${api}/api/sos/mine`, {
    method: "PATCH",
    headers: authHeader(wargaToken),
    body: JSON.stringify({
      clientToken: sosClientToken,
      action: "update",
      address: "Dekat <b>Pos Ronda</b> & Masjid",
      peopleCount: "6",
    }),
  });
  assert.equal(okPatchSos.status, 200);
  const sosBody = await okPatchSos.json();
  assert.equal(sosBody.sos.address, "Dekat Pos Ronda & Masjid");
});
