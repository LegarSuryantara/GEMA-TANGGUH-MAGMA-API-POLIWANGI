const { test, before, beforeEach, after } = require("node:test");
const assert = require("node:assert/strict");
const { setupTestDb, truncateTables } = require("./helpers/test.db");
const { findUserByEmail, findUserById, createUser, toPublicUser } = require("../api/database/user.database");

let db;

before(async () => {
  db = await setupTestDb();
});
beforeEach(() => truncateTables(db));
after(() => db.destroy());

const newUser = (overrides = {}) => ({
  name: "Budi Santoso",
  email: "budi@desa.id",
  password_hash: "$2b$10$abcdefghijklmnopqrstuv",
  role: "warga",
  is_verified: true,
  phone: null,
  region: null,
  ...overrides,
});

test("createUser stores a lowercase trimmed email and returns no password_hash", async () => {
  const user = await createUser(db, newUser({ email: "  Budi@Desa.ID " }));

  assert.equal(user.email, "budi@desa.id");
  assert.equal(user.password_hash, undefined);
  assert.deepEqual(await findUserById(db, user.id), user);
});

test("findUserByEmail returns the row with password_hash", async () => {
  await createUser(db, newUser());

  const row = await findUserByEmail(db, "budi@desa.id");
  assert.equal(row.password_hash, "$2b$10$abcdefghijklmnopqrstuv");
});

test("createUser rejects a duplicate email with ER_DUP_ENTRY", async () => {
  await createUser(db, newUser());

  await assert.rejects(createUser(db, newUser({ email: "BUDI@desa.id" })), { code: "ER_DUP_ENTRY" });
});

test("toPublicUser maps is_verified to a boolean isVerified", async () => {
  const user = await createUser(db, newUser({ role: "relawan", is_verified: false, phone: "0812", region: "Cangkringan" }));

  assert.deepEqual(toPublicUser(user), {
    id: user.id,
    name: "Budi Santoso",
    email: "budi@desa.id",
    role: "relawan",
    isVerified: false,
    phone: "0812",
    region: "Cangkringan",
  });
});
