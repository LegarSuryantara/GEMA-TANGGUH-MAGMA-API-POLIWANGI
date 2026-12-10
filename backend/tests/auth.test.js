const { test, before, beforeEach, after } = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const { createApp } = require("../app");
const { createUser } = require("../api/database/user.database");
const { setupTestDb, truncateTables } = require("./helpers/test.db");
const { TEST_SECRET, testConfig, startServer, postJson } = require("./helpers/test.app");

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

const register = (body) =>
  postJson(`${api}/api/auth/register`, { name: "Budi Santoso", email: "budi@desa.id", password: "rahasia123", ...body });
const login = (body) => postJson(`${api}/api/auth/login`, body);

test("register creates a warga and returns a session", async () => {
  const res = await register({});
  const body = await res.json();

  assert.equal(res.status, 201);
  assert.equal(body.message, "Akun berhasil dibuat.");
  assert.equal(body.tokenType, "Bearer");
  assert.equal(body.expiresIn, 3600);
  assert.deepEqual(body.user, {
    id: body.user.id,
    name: "Budi Santoso",
    email: "budi@desa.id",
    role: "warga",
    isVerified: true,
    phone: null,
    region: null,
  });
  const payload = jwt.verify(body.token, TEST_SECRET, { algorithms: ["HS256"] });
  assert.equal(payload.userId, body.user.id);
  assert.equal(payload.role, "warga");
});

test("register stores a relawan as unverified when verification is required", async () => {
  const res = await register({ role: "relawan", phone: "08123", region: "Cangkringan" });
  const body = await res.json();

  assert.equal(res.status, 201);
  assert.equal(body.user.role, "relawan");
  assert.equal(body.user.isVerified, false);
  assert.equal(body.user.region, "Cangkringan");
});

test("register rejects an unknown role", async () => {
  const res = await register({ role: "admin" });
  assert.equal(res.status, 400);
  assert.match((await res.json()).message, /role/);
});

test("register rejects a short password", async () => {
  const res = await register({ password: "pendek" });
  assert.equal(res.status, 400);
  assert.match((await res.json()).message, /password/);
});

test("register validation messages are in Indonesian", async () => {
  assert.deepEqual(await (await register({ password: "pendek" })).json(), { message: "password minimal 8 karakter" });
  assert.deepEqual(await (await register({ role: "admin" })).json(), {
    message: "role harus salah satu dari [warga, relawan]",
  });
  assert.deepEqual(await (await register({ name: undefined })).json(), { message: "name wajib diisi" });
  assert.deepEqual(await (await register({ email: "bukan-email" })).json(), {
    message: "email harus berupa alamat email yang valid",
  });
});

test("register rejects a JSON array body with an Indonesian message", async () => {
  const res = await postJson(`${api}/api/auth/register`, []);
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), { message: "Body harus berupa objek JSON" });
});

test("register normalizes email case and rejects a duplicate in another case", async () => {
  assert.equal((await register({ email: " Warga@Demo.ID " })).status, 201);

  const dup = await register({ email: "warga@demo.id" });
  assert.equal(dup.status, 409);
  assert.deepEqual(await dup.json(), { message: "Email sudah terdaftar." });

  const res = await login({ email: "warga@demo.id", password: "rahasia123" });
  assert.equal(res.status, 200);
});

test("register maps a duplicate insert to 409", async () => {
  await createUser(db, { name: "Ada", email: "ada@desa.id", password_hash: "x", role: "warga", is_verified: true });

  const res = await register({ email: "ada@desa.id" });
  assert.equal(res.status, 409);
  assert.deepEqual(await res.json(), { message: "Email sudah terdaftar." });
});

test("register response never contains password_hash", async () => {
  const res = await register({});
  assert.equal(res.status, 201);
  assert.doesNotMatch(await res.text(), /password_hash|passwordHash|rahasia123/);
});

test("login returns a session for correct credentials", async () => {
  await register({ role: "relawan" });

  const res = await login({ email: "budi@desa.id", password: "rahasia123" });
  const body = await res.json();

  assert.equal(res.status, 200);
  assert.equal(body.message, "Berhasil masuk.");
  assert.equal(body.user.role, "relawan");
  assert.equal(jwt.verify(body.token, TEST_SECRET).role, "relawan");
  const row = await db("users").where({ email: "budi@desa.id" }).first();
  assert.ok(row.last_login_at);
});

test("login rejects a wrong password and an unknown email with the same 401 body", async () => {
  await register({});

  const wrongPassword = await login({ email: "budi@desa.id", password: "salah-sekali" });
  const unknownEmail = await login({ email: "siapa@desa.id", password: "rahasia123" });

  assert.equal(wrongPassword.status, 401);
  assert.equal(unknownEmail.status, 401);
  assert.deepEqual(await wrongPassword.json(), { message: "Email atau kata sandi salah." });
  assert.deepEqual(await unknownEmail.json(), { message: "Email atau kata sandi salah." });
});

test("login rejects a warga account when relawan is chosen", async () => {
  await register({ role: "warga" });

  const res = await login({ email: "budi@desa.id", password: "rahasia123", role: "relawan" });
  assert.equal(res.status, 403);
  assert.deepEqual(await res.json(), { message: "Akun ini terdaftar sebagai warga, bukan relawan." });
});

test("login rejects a relawan account when warga is chosen", async () => {
  await register({ role: "relawan" });

  const res = await login({ email: "budi@desa.id", password: "rahasia123", role: "warga" });
  assert.equal(res.status, 403);
  assert.deepEqual(await res.json(), { message: "Akun ini terdaftar sebagai relawan, bukan warga." });
});

test("login with a mismatched role and wrong password answers 401, not 403", async () => {
  await register({ role: "warga" });

  const res = await login({ email: "budi@desa.id", password: "salah-sekali", role: "relawan" });
  assert.equal(res.status, 401);
});

test("login with a matching role returns a session", async () => {
  await register({ role: "relawan" });

  const res = await login({ email: "budi@desa.id", password: "rahasia123", role: "relawan" });
  assert.equal(res.status, 200);
  assert.equal(jwt.verify((await res.json()).token, TEST_SECRET).role, "relawan");
});

test("login rejects an unknown role with 400", async () => {
  const res = await login({ email: "budi@desa.id", password: "rahasia123", role: "admin" });
  assert.equal(res.status, 400);
});

test("login rejects a missing password with 400", async () => {
  const res = await login({ email: "budi@desa.id" });
  assert.equal(res.status, 400);
});
