const { test, before, beforeEach, after } = require("node:test");
const assert = require("node:assert/strict");
const { setupTestDb, truncateTables } = require("./helpers/test.db");
const { readTokenState, saveToken, clearTokenIfMatches, setLoginBlockedUntil } = require("../api/database/magma.token.database");

let db;

before(async () => {
  db = await setupTestDb();
});
beforeEach(() => truncateTables(db));
after(() => db.destroy());

const EXPIRED_AT = new Date("2028-04-09T00:00:00Z");
const OBTAINED_AT = new Date("2026-12-11T03:04:05Z");
const BLOCKED_UNTIL = new Date("2026-12-11T04:04:05Z");

test("readTokenState returns undefined on an empty table", async () => {
  assert.equal(await readTokenState(db), undefined);
});

test("saveToken then readTokenState round-trips dates", async () => {
  await saveToken(db, { tokenEnc: "enc", expiredAt: EXPIRED_AT, obtainedAt: OBTAINED_AT });

  const state = await readTokenState(db);
  assert.equal(state.token_enc, "enc");
  assert.equal(state.expired_at.getTime(), EXPIRED_AT.getTime());
  assert.equal(state.obtained_at.getTime(), OBTAINED_AT.getTime());
  assert.equal(state.login_blocked_until, null);
});

test("saveToken accepts a null expiredAt", async () => {
  await saveToken(db, { tokenEnc: "enc", expiredAt: null, obtainedAt: OBTAINED_AT });
  assert.equal((await readTokenState(db)).expired_at, null);
});

test("setLoginBlockedUntil survives saveToken and clearTokenIfMatches", async () => {
  await setLoginBlockedUntil(db, BLOCKED_UNTIL);
  await saveToken(db, { tokenEnc: "enc", expiredAt: EXPIRED_AT, obtainedAt: OBTAINED_AT });
  await clearTokenIfMatches(db, "enc");

  const state = await readTokenState(db);
  assert.equal(state.login_blocked_until.getTime(), BLOCKED_UNTIL.getTime());
});

test("clearTokenIfMatches removes the matching token but keeps one row", async () => {
  await saveToken(db, { tokenEnc: "enc", expiredAt: EXPIRED_AT, obtainedAt: OBTAINED_AT });
  await clearTokenIfMatches(db, "enc");

  const rows = await db("magma_token").select();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].token_enc, null);
  assert.equal(rows[0].expired_at, null);
});

test("clearTokenIfMatches leaves a different token alone", async () => {
  await saveToken(db, { tokenEnc: "enc-baru", expiredAt: EXPIRED_AT, obtainedAt: OBTAINED_AT });
  await clearTokenIfMatches(db, "enc-lama");

  assert.equal((await readTokenState(db)).token_enc, "enc-baru");
});
