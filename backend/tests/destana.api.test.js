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

beforeEach(async () => {
  await truncateTables(db);
});

after(async () => {
  server.close();
  await db.destroy();
});

async function seedAndLoginRelawan() {
  await db.seed.run({ specific: "02_destana_demo.js" });
  const res = await postJson(`${api}/api/auth/login`, {
    email: "relawan@desa.id",
    password: "relawan123",
  });
  const body = await res.json();
  return body.token;
}

async function seedAndLoginWarga() {
  await db.seed.run({ specific: "02_destana_demo.js" });
  const res = await postJson(`${api}/api/auth/login`, {
    email: "warga@desa.id",
    password: "warga123",
  });
  const body = await res.json();
  return body.token;
}

const authHeader = (token) => ({ Authorization: `Bearer ${token}`, "Content-Type": "application/json" });

test("authorization guards enforce verified relawan for dasbor, residents, and POST shelters, while GET shelters is public", async () => {
  const wargaToken = await seedAndLoginWarga();

  const publicShelters = await fetch(`${api}/api/shelters`);
  assert.equal(publicShelters.status, 200);
  const publicSheltersBody = await publicShelters.json();
  assert.equal(publicSheltersBody.items.length, 2);

  assert.equal((await fetch(`${api}/api/dasbor/summary`)).status, 401);
  assert.equal((await fetch(`${api}/api/residents`)).status, 401);
  assert.equal((await postJson(`${api}/api/shelters`, { name: "Posko Baru", capacity: 50 })).status, 401);

  assert.equal((await fetch(`${api}/api/dasbor/summary`, { headers: authHeader(wargaToken) })).status, 403);
  assert.equal((await fetch(`${api}/api/residents`, { headers: authHeader(wargaToken) })).status, 403);
  assert.equal(
    (
      await fetch(`${api}/api/shelters`, {
        method: "POST",
        headers: authHeader(wargaToken),
        body: JSON.stringify({ name: "Posko Warga", capacity: 50 }),
      })
    ).status,
    403,
  );

  const regRes = await postJson(`${api}/api/auth/register`, {
    name: "Relawan Baru",
    email: "relawan.baru@desa.id",
    password: "password123",
    role: "relawan",
  });
  assert.equal(regRes.status, 201);
  const { token: unverifiedToken } = await regRes.json();
  assert.equal((await fetch(`${api}/api/residents`, { headers: authHeader(unverifiedToken) })).status, 403);
  assert.equal((await fetch(`${api}/api/dasbor/summary`, { headers: authHeader(unverifiedToken) })).status, 403);
});

test("GET /api/residents returns priority-ordered list (#1, #2, #3)", async () => {
  const token = await seedAndLoginRelawan();

  const res = await fetch(`${api}/api/residents`, { headers: authHeader(token) });
  assert.equal(res.status, 200);
  const body = await res.json();

  assert.equal(body.items.length, 3);
  assert.deepEqual(
    body.items.map((r) => r.priority),
    [1, 2, 3],
  );
  assert.ok(body.items[0].priorityScore >= body.items[1].priorityScore);
});

test("POST /api/residents creates resident and PATCH /api/residents/:id/status transitions pending -> in_progress -> done", async () => {
  const token = await seedAndLoginRelawan();

  const createRes = await fetch(`${api}/api/residents`, {
    method: "POST",
    headers: authHeader(token),
    body: JSON.stringify({
      name: "Mbah Darmin",
      address: "Dusun Krajan RT 02 / RW 01",
      tags: ["Lansia", "Tandu"],
      lat: -8.155,
      lng: 114.022,
    }),
  });
  assert.equal(createRes.status, 201);
  const created = await createRes.json();
  const id = created.resident.id;
  assert.equal(created.resident.name, "Mbah Darmin");
  assert.equal(created.resident.status, "pending");

  const step1 = await fetch(`${api}/api/residents/${id}/status`, {
    method: "PATCH",
    headers: authHeader(token),
    body: JSON.stringify({ status: "in_progress" }),
  });
  assert.equal(step1.status, 200);
  assert.equal((await step1.json()).resident.status, "in_progress");

  const step2 = await fetch(`${api}/api/residents/${id}/status`, {
    method: "PATCH",
    headers: authHeader(token),
    body: JSON.stringify({ status: "done" }),
  });
  assert.equal(step2.status, 200);
  assert.equal((await step2.json()).resident.status, "done");
});

test("POST /api/shelters creates shelter and validates occupied <= capacity", async () => {
  const token = await seedAndLoginRelawan();

  const badRes = await fetch(`${api}/api/shelters`, {
    method: "POST",
    headers: authHeader(token),
    body: JSON.stringify({ name: "Posko Invalid", capacity: 10, occupied: 15 }),
  });
  assert.equal(badRes.status, 400);

  const okRes = await fetch(`${api}/api/shelters`, {
    method: "POST",
    headers: authHeader(token),
    body: JSON.stringify({
      name: "Masjid Al-Huda Dusun Krajan",
      capacity: 120,
      status: "Siaga",
    }),
  });
  assert.equal(okRes.status, 201);
  const okBody = await okRes.json();
  assert.equal(okBody.shelter.name, "Masjid Al-Huda Dusun Krajan");
  assert.equal(okBody.shelter.occupied, 0);
  assert.equal(okBody.shelter.capacity, 120);
  assert.equal(okBody.shelter.status, "Siaga");
});

test("GET /api/dasbor/summary returns operational totals", async () => {
  const token = await seedAndLoginRelawan();

  const res = await fetch(`${api}/api/dasbor/summary`, { headers: authHeader(token) });
  assert.equal(res.status, 200);
  const body = await res.json();

  assert.ok(body && typeof body === "object");
});
