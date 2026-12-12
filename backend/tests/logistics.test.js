const { test, before, beforeEach, after } = require("node:test");
const assert = require("node:assert/strict");
const { createApp } = require("../app");
const { setupTestDb, truncateTables } = require("./helpers/test.db");
const { startServer, testConfig } = require("./helpers/test.app");
const { createUser } = require("../api/database/user.database");
const { signSession } = require("../api/controller/auth.controller");

let db;
let server;
let api;
let config;

before(async () => {
  db = await setupTestDb();
  config = testConfig();
  ({ server, baseUrl: api } = await startServer(createApp(config, db)));
});

beforeEach(() => truncateTables(db));
after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await db.destroy();
});

async function makeSession(role, verified) {
  const user = await createUser(db, {
    name: `${role}-${Math.random().toString(36).slice(2, 6)}`,
    email: `${role}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@desa.id`,
    password_hash: "$2b$10$abcdefghijklmnopqrstuv",
    role,
    is_verified: verified,
  });
  return { user, token: signSession(config, user).token };
}

test("logistics endpoints enforce RBAC, validate input, and persist create/update", async () => {
  const warga = await makeSession("warga", true);
  const relawan = await makeSession("relawan", true);

  // Publik boleh membaca daftar logistik
  const emptyList = await fetch(`${api}/api/logistics`);
  assert.equal(emptyList.status, 200);
  assert.deepEqual((await emptyList.json()).items, []);

  // Warga atau tanpa token ditolak membuat/mengubah logistik
  const noAuth = await fetch(`${api}/api/logistics`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Masker", available: 10, target: 50, unit: "pcs" }),
  });
  assert.equal(noAuth.status, 401);

  const wargaPost = await fetch(`${api}/api/logistics`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${warga.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ name: "Masker", available: 10, target: 50, unit: "pcs" }),
  });
  assert.equal(wargaPost.status, 403);

  // Validasi menolak target < 1
  const badPayload = await fetch(`${api}/api/logistics`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${relawan.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ name: "Masker", available: 10, target: 0, unit: "pcs" }),
  });
  assert.equal(badPayload.status, 400);

  // Relawan terverifikasi berhasil tambah & edit logistik
  const created = await fetch(`${api}/api/logistics`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${relawan.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: "Paket Obat P3K",
      available: 25,
      target: 50,
      unit: "paket",
      tone: "green",
      isFleet: false,
    }),
  });
  assert.equal(created.status, 201);
  const { item } = await created.json();
  assert.equal(item.available, 25);

  const patched = await fetch(`${api}/api/logistics/${item.id}`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${relawan.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ available: 45, target: 60 }),
  });
  assert.equal(patched.status, 200);
  const patchedBody = await patched.json();
  assert.equal(patchedBody.item.available, 45);
  assert.equal(patchedBody.item.target, 60);
});
