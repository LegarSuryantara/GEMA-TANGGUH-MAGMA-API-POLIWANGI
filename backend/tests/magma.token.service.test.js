const { test, before, beforeEach, after } = require("node:test");
const assert = require("node:assert/strict");
const { createMagmaTokenManager, MagmaError } = require("../api/service/magma.token.service");
const { readTokenState, saveToken } = require("../api/database/magma.token.database");
const { encrypt } = require("../api/helpers/crypto.helper");
const { setupTestDb, truncateTables } = require("./helpers/test.db");
const { testConfig, TEST_DATA_KEY } = require("./helpers/test.app");
const { startFakeMagma } = require("./helpers/fake.magma");

const APP_ID = "11111111-2222-3333-4444-555555555555";
const SECRET = "rahasia-magma-xyz";
const MINUTE = 60 * 1000;

let db;
let fake;
let t;
const now = () => t;

before(async () => {
  db = await setupTestDb();
  fake = await startFakeMagma();
});
beforeEach(async () => {
  await truncateTables(db);
  fake.reset();
  t = Date.UTC(2026, 11, 11, 3, 0, 0);
});
after(async () => {
  await fake.close();
  await db.destroy();
});

const liveConfig = (overrides = {}) =>
  testConfig({
    MAGMA_MODE: "live",
    MAGMA_APP_ID: APP_ID,
    MAGMA_SECRET_KEY: SECRET,
    MAGMA_BASE_URL: fake.baseUrl,
    ...overrides,
  });

const manager = (config = liveConfig()) => createMagmaTokenManager({ config, db, now });

function assertNoLeak(err) {
  const text = [err.message, err.stack, String(err.cause ?? "")].join("\n");
  assert.doesNotMatch(text, new RegExp(SECRET));
  assert.doesNotMatch(text, new RegExp(APP_ID));
  assert.doesNotMatch(text, /login\/stakeholder/);
}

test("fixture mode returns fixture-token without calling fetch", async () => {
  const fetch = () => assert.fail("fetch must not be called");
  const tokens = createMagmaTokenManager({ config: testConfig({ MAGMA_MODE: "fixture" }), db, fetch, now });

  assert.equal(await tokens.getToken(), "fixture-token");
});

test("MAGMA_TOKEN from env is used without login", async () => {
  assert.equal(await manager(liveConfig({ MAGMA_TOKEN: "tok-env" })).getToken(), "tok-env");
  assert.equal(fake.logins, 0);
});

test("first getToken logs in once and stores the token encrypted", async () => {
  const tokens = manager();

  assert.equal(await tokens.getToken(), "tok-1");
  assert.equal(await tokens.getToken(), "tok-1");
  assert.equal(fake.logins, 1);
  assert.deepEqual(fake.lastQuery, { app_id: APP_ID, secret_key: SECRET });

  const state = await readTokenState(db);
  assert.doesNotMatch(state.token_enc, /tok-1/);
  assert.equal(state.expired_at.toISOString(), "2099-01-01T00:00:00.000Z");
  assert.equal(state.login_blocked_until.getTime(), t + 60 * MINUTE);
});

test("a new manager on the same DB reuses the stored token", async () => {
  await manager().getToken();

  assert.equal(await manager().getToken(), "tok-1");
  assert.equal(fake.logins, 1);
});

test("twenty concurrent getToken calls log in once", async () => {
  const tokens = manager();

  const results = await Promise.all(Array.from({ length: 20 }, () => tokens.getToken()));
  assert.deepEqual(new Set(results), new Set(["tok-1"]));
  assert.equal(fake.logins, 1);
});

test("an expired stored token triggers a login", async () => {
  await saveToken(db, { tokenEnc: encrypt("tok-old", TEST_DATA_KEY), expiredAt: new Date(t - 1000), obtainedAt: new Date(t - 1e9) });

  assert.equal(await manager().getToken(), "tok-1");
  assert.equal(fake.logins, 1);
});

test("invalidate then getToken within 60 minutes throws 429 without calling MAGMA", async () => {
  const tokens = manager();
  await tokens.invalidate(await tokens.getToken());
  t += 10 * MINUTE;

  // Server restart: manager baru tetap terkena jeda yang tersimpan di DB.
  await assert.rejects(manager().getToken(), (err) => {
    assert.ok(err instanceof MagmaError);
    assert.equal(err.status, 429);
    assert.equal(err.retryAfterSeconds, 50 * 60);
    return true;
  });
  assert.equal(fake.logins, 1);
});

test("getToken logs in again once the 60 minute cooldown has passed", async () => {
  const tokens = manager();
  await tokens.invalidate(await tokens.getToken());
  t += 60 * MINUTE;

  assert.equal(await tokens.getToken(), "tok-2");
  assert.equal(fake.logins, 2);
});

test("a late invalidate for an old token keeps the new token", async () => {
  const tokens = manager();
  const t1 = await tokens.getToken();
  await tokens.invalidate(t1);
  t += 60 * MINUTE;
  assert.equal(await tokens.getToken(), "tok-2");

  // 401 kedua untuk token lama datang terlambat (request paralel).
  await tokens.invalidate(t1);

  assert.equal(await tokens.getToken(), "tok-2");
  assert.equal(await manager().getToken(), "tok-2");
  assert.equal(fake.logins, 2);
});

test("a rejected MAGMA_TOKEN does not clear the stored token", async () => {
  await manager().getToken();
  const withEnv = manager(liveConfig({ MAGMA_TOKEN: "tok-env" }));
  assert.equal(await withEnv.getToken(), "tok-env");

  await withEnv.invalidate("tok-env");

  assert.equal(await withEnv.getToken(), "tok-1");
  assert.ok((await readTokenState(db)).token_enc);
  assert.equal(fake.logins, 1);
});

test("invalidate during a pending DB read never serves the rejected token", async () => {
  await manager().getToken();
  const fresh = manager();

  // Penangan dipasang sebelum invalidate, agar penolakan tidak dianggap "unhandled".
  const outcome = assert.rejects(fresh.getToken(), { status: 429 });
  await fresh.invalidate("tok-1");

  await outcome;
  assert.equal(fake.logins, 1);
});

test("invalidate requires the rejected token", async () => {
  await assert.rejects(manager().invalidate(), TypeError);
});

test("the login cooldown is stored before MAGMA is called", async () => {
  let blockedDuringLogin;
  const fetch = async (url, init) => {
    blockedDuringLogin = (await readTokenState(db))?.login_blocked_until;
    return globalThis.fetch(url, init);
  };
  const tokens = createMagmaTokenManager({ config: liveConfig(), db, fetch, now });

  assert.equal(await tokens.getToken(), "tok-1");
  assert.equal(blockedDuringLogin?.getTime(), t + 60 * MINUTE);
});

test("expired_at with a time zone offset is parsed as given", async () => {
  fake.setResponse(200, { token: "tok-x", expired_at: "2028-04-09T07:00:00+07:00" });

  await manager().getToken();

  assert.equal((await readTokenState(db)).expired_at.toISOString(), "2028-04-09T00:00:00.000Z");
});

test("MAGMA 429 sets the cooldown from Retry-After", async () => {
  fake.setResponse(429, { message: "Too Many Attempts." }, { "Retry-After": "120" });
  const tokens = manager();

  await assert.rejects(tokens.getToken(), { status: 429, retryAfterSeconds: 120 });

  fake.reset();
  t += 119 * 1000;
  await assert.rejects(tokens.getToken(), { status: 429 });
  assert.equal(fake.logins, 0);

  t += 2000;
  assert.equal(await tokens.getToken(), "tok-1");
});

test("MAGMA 401 throws without leaking credentials", async () => {
  fake.setResponse(401, { message: "Unauthenticated." });

  await assert.rejects(manager().getToken(), (err) => {
    assert.equal(err.status, 401);
    assert.equal(err.message, "Login MAGMA ditolak (HTTP 401). Periksa MAGMA_APP_ID/MAGMA_SECRET_KEY.");
    assertNoLeak(err);
    return true;
  });
  assert.equal((await readTokenState(db)).login_blocked_until.getTime(), t + 60 * MINUTE);
});

test("a 200 without token throws 502 and blocks for 5 minutes", async () => {
  fake.setResponse(200, { type: "Bearer" });

  await assert.rejects(manager().getToken(), { status: 502, message: "Respons login MAGMA tidak berisi token." });
  assert.equal((await readTokenState(db)).login_blocked_until.getTime(), t + 5 * MINUTE);
});

test("a non-JSON 200 throws 502", async () => {
  fake.setResponse(200, "<html>maintenance</html>");

  await assert.rejects(manager().getToken(), { status: 502 });
  assert.equal((await readTokenState(db)).login_blocked_until.getTime(), t + 5 * MINUTE);
});

test("a MAGMA 5xx throws 502 and blocks for 5 minutes", async () => {
  fake.setResponse(500, { message: "Server Error" });

  await assert.rejects(manager().getToken(), { status: 502, message: "Server MAGMA bermasalah (HTTP 500)." });
  assert.equal((await readTokenState(db)).login_blocked_until.getTime(), t + 5 * MINUTE);
});

test("another MAGMA 4xx counts as a failed login and blocks for 60 minutes", async () => {
  fake.setResponse(404, { message: "Not Found" });

  await assert.rejects(manager().getToken(), { status: 502, message: "Login MAGMA gagal (HTTP 404)." });
  assert.equal((await readTokenState(db)).login_blocked_until.getTime(), t + 60 * MINUTE);
});

test("a network error throws 503 without leaking credentials", async () => {
  const tokens = manager(liveConfig({ MAGMA_BASE_URL: "http://127.0.0.1:1" }));

  await assert.rejects(tokens.getToken(), (err) => {
    assert.equal(err.status, 503);
    assert.equal(err.message, "Tidak dapat terhubung ke MAGMA.");
    assertNoLeak(err);
    return true;
  });
  assert.equal((await readTokenState(db)).login_blocked_until.getTime(), t + 5 * MINUTE);
});

test("a stored token encrypted with another key counts as missing", async () => {
  await saveToken(db, { tokenEnc: encrypt("tok-old", "cd".repeat(32)), expiredAt: new Date(t + 1e9), obtainedAt: new Date(t) });

  assert.equal(await manager().getToken(), "tok-1");
  assert.equal(fake.logins, 1);
});
