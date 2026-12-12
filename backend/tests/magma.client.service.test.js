const { test, before, beforeEach, after } = require("node:test");
const assert = require("node:assert/strict");
const { createMagmaClient } = require("../api/service/magma.client.service");
const { createMagmaTokenManager, MagmaError } = require("../api/service/magma.token.service");
const { setupTestDb, truncateTables } = require("./helpers/test.db");
const { testConfig } = require("./helpers/test.app");
const { startFakeMagma } = require("./helpers/fake.magma");

const LIST = "/api/v2/volcano/list";

let db;
let fake;

before(async () => {
  db = await setupTestDb();
  fake = await startFakeMagma();
});
beforeEach(async () => {
  await truncateTables(db);
  fake.reset();
});
after(async () => {
  await fake.close();
  await db.destroy();
});

const liveConfig = (overrides = {}) =>
  testConfig({
    MAGMA_MODE: "live",
    MAGMA_APP_ID: "app-id-uji",
    MAGMA_SECRET_KEY: "rahasia-uji",
    MAGMA_BASE_URL: fake.baseUrl,
    ...overrides,
  });

// Token palsu yang mencatat pemanggilan: urutan token yang diberikan bisa diatur.
function stubTokens(sequence) {
  const issued = [...sequence];
  const calls = { getToken: 0, invalidated: [] };
  return {
    calls,
    getToken: async () => {
      calls.getToken += 1;
      return issued.length > 1 ? issued.shift() : issued[0];
    },
    invalidate: async (token) => {
      calls.invalidated.push(token);
    },
  };
}

test("fixture mode reads the JSON file without a token", async () => {
  const tokens = {
    getToken: async () => assert.fail("getToken must not be called"),
    invalidate: async () => assert.fail("invalidate must not be called"),
  };
  const client = createMagmaClient({ config: testConfig(), tokens, fetch: () => assert.fail("no fetch") });

  const list = await client.get(LIST);

  assert.ok(Array.isArray(list));
  assert.equal(list.length, 69);
});

test("fixture mode rejects an unknown path with 404", async () => {
  const client = createMagmaClient({ config: testConfig(), tokens: stubTokens(["x"]) });

  await assert.rejects(client.get("/api/v2/tidak-ada"), (err) => {
    assert.ok(err instanceof MagmaError);
    assert.equal(err.status, 404);
    return true;
  });
});

test("fixture mode refuses a path that escapes the fixture folder", async () => {
  const client = createMagmaClient({ config: testConfig(), tokens: stubTokens(["x"]) });

  await assert.rejects(client.get("/api/v2/../../package"), { status: 404 });
});

test("live mode sends the bearer token", async () => {
  fake.setApiResponse(LIST, 200, [{ ga_code: "AGU" }]);
  const config = liveConfig();
  const tokens = createMagmaTokenManager({ config, db });
  const client = createMagmaClient({ config, tokens });

  assert.deepEqual(await client.get(LIST), [{ ga_code: "AGU" }]);
  assert.equal(fake.apiCalls[0].authorization, "Bearer tok-1");
});

test("a 401 invalidates the used token and retries once", async () => {
  fake.setApiResponse(LIST, 401, { message: "Unauthenticated." });
  fake.setApiResponse(LIST, 200, [{ ga_code: "AGU" }]);
  const tokens = stubTokens(["old", "new"]);
  const client = createMagmaClient({ config: liveConfig(), tokens });

  assert.deepEqual(await client.get(LIST), [{ ga_code: "AGU" }]);
  assert.deepEqual(tokens.calls.invalidated, ["old"]);
  assert.deepEqual(
    fake.apiCalls.map((c) => c.authorization),
    ["Bearer old", "Bearer new"],
  );
});

test("two 401s throw 502", async () => {
  fake.setApiResponse(LIST, 401, { message: "Unauthenticated." });
  const client = createMagmaClient({ config: liveConfig(), tokens: stubTokens(["old", "new"]) });

  await assert.rejects(client.get(LIST), { status: 502 });
  assert.equal(fake.apiCalls.length, 2);
});

test("429 carries Retry-After", async () => {
  fake.setApiResponse(LIST, 429, { message: "Too Many Attempts." }, { "Retry-After": "120" });
  const client = createMagmaClient({ config: liveConfig(), tokens: stubTokens(["t"]) });

  await assert.rejects(client.get(LIST), (err) => {
    assert.equal(err.status, 429);
    assert.equal(err.retryAfterSeconds, 120);
    return true;
  });
});

test("429 without Retry-After defaults to 60 seconds", async () => {
  fake.setApiResponse(LIST, 429, { message: "Too Many Attempts." });
  const client = createMagmaClient({ config: liveConfig(), tokens: stubTokens(["t"]) });

  await assert.rejects(client.get(LIST), { status: 429, retryAfterSeconds: 60 });
});

test("5xx throws 502", async () => {
  fake.setApiResponse(LIST, 500, { message: "Server Error" });
  const client = createMagmaClient({ config: liveConfig(), tokens: stubTokens(["t"]) });

  await assert.rejects(client.get(LIST), { status: 502 });
});

test("non-JSON throws 502", async () => {
  fake.setApiResponse(LIST, 200, "<html>maintenance</html>");
  const client = createMagmaClient({ config: liveConfig(), tokens: stubTokens(["t"]) });

  await assert.rejects(client.get(LIST), { status: 502 });
});

test("a network error throws 503 and leaks nothing", async () => {
  const closed = await startFakeMagma();
  const deadUrl = closed.baseUrl;
  await closed.close();
  const token = "token-rahasia-123";
  const client = createMagmaClient({ config: liveConfig({ MAGMA_BASE_URL: deadUrl }), tokens: stubTokens([token]) });

  await assert.rejects(client.get(LIST), (err) => {
    assert.ok(err instanceof MagmaError);
    assert.equal(err.status, 503);
    assert.equal(err.cause, undefined);
    for (const text of [err.message, err.stack, JSON.stringify(err)]) {
      assert.ok(!text.includes(token));
    }
    return true;
  });
});

const MY_LOCATION = "/api/public/geohazard/my-location";

test("getPublic in fixture mode reads the my-location file", async () => {
  const client = createMagmaClient({ config: testConfig({ MAGMA_MODE: "fixture" }), tokens: stubTokens(["t"]) });

  const body = await client.getPublic(MY_LOCATION, { lat: -7.54, lng: 110.44 });

  assert.equal(body.data.volcano.namobj, "MERAPI");
  assert.equal(body.data.volcano.indga, 3);
});

test("getPublic in live mode sends no Authorization and passes the query", async () => {
  fake.setApiResponse(MY_LOCATION, 200, { success: true, data: { volcano: null } });
  const tokens = stubTokens(["t"]);
  const client = createMagmaClient({ config: liveConfig(), tokens });

  const body = await client.getPublic(MY_LOCATION, { lat: -7.54, lng: 110.44 });

  assert.deepEqual(body, { success: true, data: { volcano: null } });
  assert.equal(fake.apiCalls.length, 1);
  assert.equal(fake.apiCalls[0].authorization, undefined);
  assert.deepEqual(fake.apiCalls[0].query, { lat: "-7.54", lng: "110.44" });
  assert.equal(tokens.calls.getToken, 0);
});

test("getPublic 429 carries Retry-After", async () => {
  fake.setApiResponse(MY_LOCATION, 429, { message: "Too Many" }, { "Retry-After": "30" });
  const client = createMagmaClient({ config: liveConfig(), tokens: stubTokens(["t"]) });

  await assert.rejects(client.getPublic(MY_LOCATION, { lat: 1, lng: 110 }), { status: 429, retryAfterSeconds: 30 });
});

test("getPublic refuses a path outside /api/public", async () => {
  const client = createMagmaClient({ config: liveConfig(), tokens: stubTokens(["t"]) });

  await assert.rejects(client.getPublic("/api/v2/volcano/list", {}), { status: 404 });
  assert.equal(fake.apiCalls.length, 0);
});

test("live client enforces maxPerMinute locally without calling MAGMA", async () => {
  let currentNow = Date.UTC(2026, 11, 12, 10, 0, 0);
  fake.setApiResponse(LIST, 200, [{ ga_code: "AGU" }]);
  const config = liveConfig({ MAGMA_MAX_PER_MINUTE: "2" });
  const client = createMagmaClient({ config, tokens: stubTokens(["t"]), now: () => currentNow });

  await client.get(LIST);
  await client.get(LIST);
  assert.equal(fake.apiCalls.length, 2);

  await assert.rejects(client.get(LIST), (err) => {
    assert.equal(err.status, 429);
    assert.equal(err.retryAfterSeconds, 60);
    return true;
  });
  assert.equal(fake.apiCalls.length, 2);

  currentNow += 61 * 1000;
  await client.get(LIST);
  assert.equal(fake.apiCalls.length, 3);
});

test("live client enforces dailyHardLimit locally and resets on next UTC day", async () => {
  let currentNow = Date.UTC(2026, 11, 12, 23, 50, 0);
  fake.setApiResponse(LIST, 200, [{ ga_code: "AGU" }]);
  const config = liveConfig({ MAGMA_DAILY_HARD_LIMIT: "2" });
  const client = createMagmaClient({ config, tokens: stubTokens(["t"]), now: () => currentNow });

  await client.get(LIST);
  await client.get(LIST);
  assert.equal(client.getQuotaStats().dailyCalls, 2);

  await assert.rejects(client.get(LIST), (err) => {
    assert.equal(err.status, 429);
    assert.equal(err.retryAfterSeconds, 600);
    return true;
  });
  assert.equal(fake.apiCalls.length, 2);

  currentNow = Date.UTC(2026, 11, 13, 0, 1, 0);
  await client.get(LIST);
  assert.equal(client.getQuotaStats().dailyCalls, 1);
  assert.equal(fake.apiCalls.length, 3);
});
