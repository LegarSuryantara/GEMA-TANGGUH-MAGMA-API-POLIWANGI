const { test, before, beforeEach, after } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const { verifyToken, requireRole } = require("../api/middleware/auth.middleware");
const { signSession } = require("../api/controller/auth.controller");
const { createUser } = require("../api/database/user.database");
const { errorHandler } = require("../api/middleware/error.middleware");
const { setupTestDb, truncateTables } = require("./helpers/test.db");
const { TEST_SECRET, testConfig, startServer } = require("./helpers/test.app");

const config = testConfig();
let db;
let server;
let api;

before(async () => {
  db = await setupTestDb();
  const deps = { config, db };
  const app = express();
  app.get("/private", verifyToken(deps), (req, res) => res.json({ user: req.user }));
  app.get("/relawan", verifyToken(deps), requireRole("relawan"), (req, res) => res.json({ ok: true }));
  app.use(errorHandler);
  ({ server, baseUrl: api } = await startServer(app));
});
beforeEach(() => truncateTables(db));
after(async () => {
  server.close();
  await db.destroy();
});

const SESSION_EXPIRED = { message: "Sesi tidak valid atau kedaluwarsa. Silakan masuk kembali." };

const makeUser = (role) =>
  createUser(db, { name: "Sari", email: `${role}@desa.id`, password_hash: "x", role, is_verified: true });

const get = (path, token) => fetch(`${api}${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });

test("verifyToken rejects a missing token with 401", async () => {
  const res = await get("/private");
  assert.equal(res.status, 401);
  assert.deepEqual(await res.json(), { message: "Silakan masuk terlebih dahulu." });
});

test("verifyToken rejects a token signed with another secret", async () => {
  const user = await makeUser("relawan");
  const forged = jwt.sign({ userId: user.id, role: "relawan" }, "secret-lain-".repeat(4), { algorithm: "HS256" });

  const res = await get("/private", forged);
  assert.equal(res.status, 401);
  assert.deepEqual(await res.json(), SESSION_EXPIRED);
});

test("verifyToken rejects an alg none token", async () => {
  const user = await makeUser("relawan");
  const unsigned = jwt.sign({ userId: user.id, role: "relawan" }, null, { algorithm: "none" });

  const res = await get("/private", unsigned);
  assert.equal(res.status, 401);
});

test("verifyToken rejects an expired token", async () => {
  const user = await makeUser("warga");
  const expired = jwt.sign({ userId: user.id, role: "warga", exp: Math.floor(Date.now() / 1000) - 10 }, TEST_SECRET);

  const res = await get("/private", expired);
  assert.equal(res.status, 401);
  assert.deepEqual(await res.json(), SESSION_EXPIRED);
});

test("verifyToken rejects a token for a deleted user", async () => {
  const user = await makeUser("warga");
  const { token } = signSession(config, user);
  await db("users").where({ id: user.id }).del();

  const res = await get("/private", token);
  assert.equal(res.status, 401);
  assert.deepEqual(await res.json(), SESSION_EXPIRED);
});

test("verifyToken sets req.user without password_hash", async () => {
  const user = await makeUser("warga");
  const { token } = signSession(config, user);

  const res = await get("/private", token);
  assert.equal(res.status, 200);
  assert.deepEqual((await res.json()).user, {
    id: user.id,
    name: "Sari",
    email: "warga@desa.id",
    role: "warga",
    isVerified: true,
    phone: null,
    region: null,
  });
});

test("requireRole lets a relawan through", async () => {
  const { token } = signSession(config, await makeUser("relawan"));

  const res = await get("/relawan", token);
  assert.equal(res.status, 200);
});

test("requireRole rejects a warga with 403", async () => {
  const { token } = signSession(config, await makeUser("warga"));

  const res = await get("/relawan", token);
  assert.equal(res.status, 403);
  assert.deepEqual(await res.json(), { message: "Anda tidak memiliki akses untuk fitur ini." });
});

test("requireRole uses the role in the DB, not the token", async () => {
  const user = await makeUser("relawan");
  const { token } = signSession(config, user);
  await db("users").where({ id: user.id }).update({ role: "warga" });

  const res = await get("/relawan", token);
  assert.equal(res.status, 403);
});
