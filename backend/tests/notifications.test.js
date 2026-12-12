const { test, before, beforeEach, afterEach, after } = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const { createApp } = require("../app");
const { createUser } = require("../api/database/user.database");
const { listSubscriptions } = require("../api/database/push.database");
const { MagmaError } = require("../api/service/magma.token.service");
const { setupTestDb, truncateTables } = require("./helpers/test.db");
const { TEST_SECRET, testConfig, startServer } = require("./helpers/test.app");

const VAPID = {
  VAPID_PUBLIC_KEY: "BPublicKeyUji_-123",
  VAPID_PRIVATE_KEY: "privateKeyUji_-456",
  VAPID_SUBJECT: "mailto:admin@gema.example.id",
};
const ENDPOINT = "https://fcm.googleapis.com/fcm/send/abc-123";
const MERAPI = { lat: -7.541234, lng: 110.446789 };

let db;
let server;
let api;

before(async () => {
  db = await setupTestDb();
});
beforeEach(() => truncateTables(db));
afterEach(() => server?.close());
after(() => db.destroy());

// Client MAGMA palsu yang mencatat pemanggilan my-location.
function stubClient(behavior) {
  const calls = [];
  return {
    calls,
    getPublic: async (path, query) => {
      calls.push({ path, query });
      return behavior ? behavior(path, query) : require("../api/fixtures/magma/public_geohazard_my-location.json");
    },
  };
}

// App baru per test: penghitung rate limit tidak terbawa antar-test.
async function startApp({ env = VAPID, magmaClient = stubClient() } = {}) {
  ({ server, baseUrl: api } = await startServer(createApp(testConfig(env), db, { magmaClient })));
  return magmaClient;
}

async function login(email = "warga@uji.id") {
  const user = await createUser(db, { name: "Warga Uji", email, password_hash: "x", role: "warga" });
  const token = jwt.sign({ userId: user.id, role: user.role }, TEST_SECRET, { algorithm: "HS256" });
  return { user, token };
}

const subscription = (overrides = {}) => ({
  endpoint: ENDPOINT,
  expirationTime: null,
  keys: { p256dh: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM", auth: "tBHItJI5svbpez7KI4CCXg" },
  location: MERAPI,
  ...overrides,
});

const request = (method, path, token, body) =>
  fetch(`${api}/api/notifications${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

test("subscribe needs a login", async () => {
  const client = await startApp();

  const res = await request("POST", "/subscribe", null, subscription());

  assert.equal(res.status, 401);
  assert.equal(client.calls.length, 0);
});

test("subscribe stores the address with rounded coordinates and KRB zones", async () => {
  const client = await startApp();
  const { user, token } = await login();

  const res = await request("POST", "/subscribe", token, subscription());
  const body = await res.json();

  assert.equal(res.status, 201);
  assert.deepEqual(body, {
    message: "Notifikasi bahaya aktif.",
    zones: { volcano: { name: "MERAPI", level: 3 }, tsunami: false },
  });
  assert.deepEqual(client.calls, [{ path: "/api/public/geohazard/my-location", query: MERAPI }]);
  const [row] = await listSubscriptions(db);
  assert.equal(row.user_id, user.id);
  assert.equal(row.lat, -7.54);
  assert.equal(row.lng, 110.45);
  assert.equal(row.volcano_krb, "MERAPI");
  assert.equal(row.volcano_krb_level, 3);
  assert.equal(row.in_tsunami_zone, false);
  assert.equal(row.province, "JAWA TENGAH");
  assert.equal(row.regency, "MAGELANG");
});

test("a location in a tsunami zone and outside any KRB is stored as such", async () => {
  await startApp({
    magmaClient: stubClient(() => ({
      success: true,
      data: { provinsi: "ACEH", kab_kota: "BANDA ACEH", volcano: null, tsunami: { kelas: "Tinggi" } },
    })),
  });
  const { token } = await login();

  const res = await request("POST", "/subscribe", token, subscription({ location: { lat: 5.55, lng: 95.32 } }));

  assert.equal(res.status, 201);
  assert.deepEqual((await res.json()).zones, { volcano: null, tsunami: true });
  const [row] = await listSubscriptions(db);
  assert.equal(row.volcano_krb, null);
  assert.equal(row.in_tsunami_zone, true);
});

test("subscribe again with the same endpoint updates one row", async () => {
  await startApp();
  const first = await login("a@uji.id");
  const second = await login("b@uji.id");

  await request("POST", "/subscribe", first.token, subscription());
  const res = await request("POST", "/subscribe", second.token, subscription({ location: { lat: -8.1, lng: 112.9 } }));

  assert.equal(res.status, 201);
  const rows = await listSubscriptions(db);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].user_id, second.user.id);
  assert.equal(rows[0].lat, -8.1);
});

test("subscribe rejects invalid input without calling MAGMA", async () => {
  const client = await startApp();
  const { token } = await login();
  const cases = [
    subscription({ endpoint: "http://push.example.test/x" }),
    subscription({ endpoint: `https://push.example.test/${"a".repeat(1000)}` }),
    subscription({ endpoint: undefined }),
    subscription({ keys: undefined }),
    subscription({ keys: { p256dh: "bukan base64!", auth: "tBHItJI5svbpez7KI4CCXg" } }),
    subscription({ keys: { p256dh: "BNcRdreALRFX", auth: "" } }),
    subscription({ location: undefined }),
    subscription({ location: { lat: 40.7, lng: -74 } }),
    subscription({ location: { lat: -7.5, lng: 150 } }),
    subscription({ location: { lat: "abc", lng: 110.4 } }),
  ];

  for (const body of cases) {
    const res = await request("POST", "/subscribe", token, body);
    const { message } = await res.json();
    assert.equal(res.status, 400, JSON.stringify(body).slice(0, 120));
    assert.equal(typeof message, "string");
    assert.doesNotMatch(message, /must|is required|is not allowed/);
  }
  assert.equal(client.calls.length, 0);
  assert.equal((await listSubscriptions(db)).length, 0);
});

test("subscribe returns 503 when MAGMA my-location fails", async () => {
  await startApp({
    magmaClient: stubClient(() => {
      throw new MagmaError(503, "Tidak dapat terhubung ke MAGMA.");
    }),
  });
  const { token } = await login();

  const res = await request("POST", "/subscribe", token, subscription());

  assert.equal(res.status, 503);
  assert.deepEqual(await res.json(), { message: "Lokasi belum bisa dicek ke MAGMA. Coba lagi nanti." });
  assert.equal((await listSubscriptions(db)).length, 0);
});

test("subscribe returns 503 when the MAGMA answer has no data", async () => {
  await startApp({ magmaClient: stubClient(() => ({ success: false, message: "error" })) });
  const { token } = await login();

  const res = await request("POST", "/subscribe", token, subscription());

  assert.equal(res.status, 503);
  assert.equal((await listSubscriptions(db)).length, 0);
});

test("subscribe returns 503 when VAPID is not configured", async () => {
  const client = await startApp({ env: {} });
  const { token } = await login();

  const res = await request("POST", "/subscribe", token, subscription());

  assert.equal(res.status, 503);
  assert.deepEqual(await res.json(), { message: "Notifikasi belum dikonfigurasi." });
  assert.equal(client.calls.length, 0);
});

test("the eleventh subscribe in an hour is rate limited", async () => {
  await startApp();
  const { token } = await login();

  for (let i = 0; i < 10; i += 1) {
    assert.equal((await request("POST", "/subscribe", token, subscription())).status, 201);
  }
  const res = await request("POST", "/subscribe", token, subscription());

  assert.equal(res.status, 429);
  assert.deepEqual(await res.json(), { message: "Terlalu banyak permintaan. Coba lagi nanti." });
});

test("unsubscribe removes only the caller's endpoint", async () => {
  await startApp();
  const owner = await login("a@uji.id");
  const other = await login("b@uji.id");
  await request("POST", "/subscribe", owner.token, subscription());

  const denied = await request("DELETE", "/subscribe", other.token, { endpoint: ENDPOINT });
  assert.equal(denied.status, 200);
  assert.equal((await listSubscriptions(db)).length, 1);

  const res = await request("DELETE", "/subscribe", owner.token, { endpoint: ENDPOINT });
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { message: "Notifikasi dimatikan." });
  assert.equal((await listSubscriptions(db)).length, 0);
});

test("unsubscribe needs a login and an endpoint", async () => {
  await startApp();
  const { token } = await login();

  assert.equal((await request("DELETE", "/subscribe", null, { endpoint: ENDPOINT })).status, 401);
  assert.equal((await request("DELETE", "/subscribe", token, {})).status, 400);
});

test("public-key returns the VAPID public key", async () => {
  await startApp();

  const res = await fetch(`${api}/api/notifications/public-key`);

  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { publicKey: VAPID.VAPID_PUBLIC_KEY });
});

test("public-key returns 503 when VAPID is not configured", async () => {
  await startApp({ env: {} });

  const res = await fetch(`${api}/api/notifications/public-key`);

  assert.equal(res.status, 503);
});

test("responses never contain the private key or exact coordinates", async () => {
  await startApp();
  const { token } = await login();

  const texts = [
    await (await request("POST", "/subscribe", token, subscription())).text(),
    await (await fetch(`${api}/api/notifications/public-key`)).text(),
    await (await request("DELETE", "/subscribe", token, { endpoint: ENDPOINT })).text(),
  ];

  for (const text of texts) {
    assert.ok(!text.includes(VAPID.VAPID_PRIVATE_KEY));
    assert.ok(!text.includes("7.541234") && !text.includes("110.446789"));
    assert.ok(!text.includes(ENDPOINT));
  }
});

test("long zone names from MAGMA are cut to the column size", async () => {
  const long = "X".repeat(200);
  await startApp({
    magmaClient: stubClient(() => ({
      success: true,
      data: { provinsi: long, kab_kota: long, volcano: { namobj: long, indga: 2 }, tsunami: null },
    })),
  });
  const { token } = await login();

  const res = await request("POST", "/subscribe", token, subscription());

  assert.equal(res.status, 201);
  const [row] = await listSubscriptions(db);
  assert.equal(row.province.length, 120);
  assert.equal(row.regency.length, 120);
  assert.equal(row.volcano_krb.length, 120);
});

test("my-location zone lookup caches rounded coordinates to reduce MAGMA public calls", async () => {
  const client = await startApp();
  const { token: t1 } = await login("warga1@uji.id");
  const { token: t2 } = await login("warga2@uji.id");

  const r1 = await request("POST", "/subscribe", t1, subscription({ endpoint: "https://fcm.googleapis.com/fcm/send/ep-1" }));
  const r2 = await request(
    "POST",
    "/subscribe",
    t2,
    subscription({
      endpoint: "https://fcm.googleapis.com/fcm/send/ep-2",
      location: { lat: -7.5439, lng: 110.4491 },
    }),
  );

  assert.equal(r1.status, 201);
  assert.equal(r2.status, 201);
  assert.equal(client.calls.length, 1);
});
