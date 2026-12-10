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

const runSeed = () => db.seed.run({ specific: "01_demo_users.js" });
const login = (email, password) => postJson(`${api}/api/auth/login`, { email, password });

test("demo seed creates a warga account that can log in", async () => {
  await runSeed();

  const res = await login("warga@demo.id", "warga123");
  const body = await res.json();
  assert.equal(res.status, 200);
  assert.equal(body.user.role, "warga");
  assert.equal(body.user.isVerified, true);
});

test("demo seed creates a verified relawan account that can log in", async () => {
  await runSeed();

  const res = await login("relawan@demo.id", "relawan123");
  const body = await res.json();
  assert.equal(res.status, 200);
  assert.equal(body.user.role, "relawan");
  assert.equal(body.user.isVerified, true);
});

test("demo seed can run twice without duplicates and keeps other users", async () => {
  await db("users").insert({ name: "Warga Lain", email: "lain@desa.id", password_hash: "x", role: "warga" });

  await runSeed();
  await runSeed();

  const emails = (await db("users").select("email").orderBy("email")).map((r) => r.email);
  assert.deepEqual(emails, ["lain@desa.id", "relawan@demo.id", "warga@demo.id"]);
});
