const { test, before, beforeEach, after } = require("node:test");
const assert = require("node:assert/strict");
const { createMagmaPoller, SOURCES } = require("../api/service/magma.poller.service");
const { createMagmaClient } = require("../api/service/magma.client.service");
const { MagmaError } = require("../api/service/magma.token.service");
const { readCache, saveCache } = require("../api/database/magma.database");
const { createMagmaTokenManager } = require("../api/service/magma.token.service");
const { setupTestDb, truncateTables } = require("./helpers/test.db");
const { testConfig } = require("./helpers/test.app");
const { startFakeMagma } = require("./helpers/fake.magma");

const MINUTE = 60 * 1000;
const LIST = "/api/v2/volcano/list";
const SECRET_TOKEN = "token-rahasia-poller";

let db;
let t;
const now = () => t;

before(async () => {
  db = await setupTestDb();
});
beforeEach(async () => {
  await truncateTables(db);
  t = Date.UTC(2026, 11, 11, 3, 0, 0);
});
after(() => db.destroy());

// Client dari fixture, dengan penghitung panggilan dan respons pengganti per path.
function stubClient() {
  const fixtures = createMagmaClient({ config: testConfig(), tokens: null });
  const overrides = new Map();
  const calls = [];
  return {
    calls,
    override(path, valueOrFn) {
      overrides.set(path, valueOrFn);
    },
    async get(path) {
      calls.push(path);
      if (!overrides.has(path)) return fixtures.get(path);
      const value = overrides.get(path);
      return typeof value === "function" ? value() : structuredClone(value);
    },
  };
}

function fakeTimers() {
  const scheduled = [];
  return {
    scheduled,
    pending: () => scheduled.filter((s) => !s.cleared),
    setTimeout(fn, ms) {
      const handle = { fn, ms, cleared: false };
      scheduled.push(handle);
      return handle;
    },
    clearTimeout(handle) {
      handle.cleared = true;
    },
  };
}

function poller({ client = stubClient(), timers = fakeTimers(), log = () => {} } = {}) {
  return { client, timers, poller: createMagmaPoller({ config: testConfig(), db, client, now, timers, log }) };
}

const countEvents = async () => Number((await db("magma_events").count({ n: "*" }))[0].n);

test("SOURCES follow the quota-safe intervals", () => {
  assert.deepEqual(
    Object.fromEntries(Object.entries(SOURCES).map(([name, s]) => [name, [s.path, s.intervalMs / MINUTE]])),
    {
      eruption: ["/api/v2/volcano/ven/latest", 5],
      "volcano-list": ["/api/v2/volcano/list", 15],
      "volcano-var": ["/api/v2/volcano/var", 60],
      earthquake: ["/api/v2/earthquake-tsunami", 30],
      "ground-movement": ["/api/v2/ground-movement", 60],
    },
  );
});

test("runSource stores the mapped snapshot with fetchedAt", async () => {
  const { poller: p } = poller();

  assert.deepEqual(await p.runSource("volcano-list"), { ok: true });

  const cached = await readCache(db, "volcano-list");
  assert.equal(cached.payload.length, 69);
  assert.equal(cached.payload[0].levelLabel, "Level III (Siaga)");
  assert.equal(cached.fetchedAt.getTime(), t);
});

test("the first run writes no events, a later level change writes LEVEL_CHANGED", async () => {
  const { client, poller: p } = poller();
  await p.runSource("volcano-list");
  assert.equal(await countEvents(), 0);

  const raw = require("../api/fixtures/magma/v2_volcano_list.json");
  client.override(
    LIST,
    raw.map((v) => (v.ga_code === "SMR" ? { ...v, ga_status: 4, since: { date: "2026-12-11" } } : v)),
  );
  t += 5 * MINUTE;
  await p.runSource("volcano-list");

  const [event] = await db("magma_events").select();
  assert.equal(event.type, "LEVEL_CHANGED");
  assert.equal(event.volcano_code, "SMR");
  assert.equal(event.level_from, 3);
  assert.equal(event.level_to, 4);
  assert.equal(event.ref, `SMR:3->4:${new Date(t - 5 * MINUTE).toISOString()}`);
  assert.equal(await countEvents(), 1);
});

test("a level rise after a broken poll is still reported", async () => {
  const { client, poller: p } = poller();
  const raw = require("../api/fixtures/magma/v2_volcano_list.json");
  await p.runSource("volcano-list");

  client.override(LIST, raw.map((v) => (v.ga_code === "SMR" ? { ...v, ga_status: null } : v)));
  t += 5 * MINUTE;
  await p.runSource("volcano-list");
  client.override(LIST, raw.map((v) => (v.ga_code === "SMR" ? { ...v, ga_status: 4 } : v)));
  t += 5 * MINUTE;
  await p.runSource("volcano-list");

  const events = await db("magma_events").select();
  assert.deepEqual(
    events.map((e) => [e.volcano_code, e.level_from, e.level_to]),
    [["SMR", 3, 4]],
  );
});

test("running twice on the same data writes no duplicate events", async () => {
  const { client, poller: p } = poller();
  const raw = require("../api/fixtures/magma/v2_earthquake-tsunami.json");
  // Baseline: halaman tanpa dua kajian terbaru.
  client.override("/api/v2/earthquake-tsunami", { ...raw, data: raw.data.slice(2) });
  await p.runSource("earthquake");
  client.override("/api/v2/earthquake-tsunami", raw);

  await p.runSource("earthquake");
  await p.runSource("earthquake");

  assert.deepEqual(
    (await db("magma_events").orderBy("id")).map((e) => e.ref),
    [raw.data[0].id, raw.data[1].id],
  );
});

test("an empty page does not reset the baseline", async () => {
  const { client, poller: p } = poller();
  await p.runSource("earthquake");
  await p.runSource("eruption");

  client.override("/api/v2/earthquake-tsunami", { data: [] });
  client.override("/api/v2/volcano/ven/latest", { success: true, data: null });
  assert.equal((await p.runSource("earthquake")).ok, false);
  assert.equal((await p.runSource("eruption")).ok, false);

  client.override("/api/v2/earthquake-tsunami", () => require("../api/fixtures/magma/v2_earthquake-tsunami.json"));
  client.override("/api/v2/volcano/ven/latest", () => require("../api/fixtures/magma/v2_volcano_ven_latest.json"));
  await p.runSource("earthquake");
  await p.runSource("eruption");

  assert.equal(await countEvents(), 0);
});

test("an unexpected shape keeps the previous cache and writes no events", async () => {
  const { client, poller: p } = poller();
  await p.runSource("volcano-list");
  const before = await readCache(db, "volcano-list");

  for (const broken of [{}, [], { data: [] }]) {
    client.override(LIST, broken);
    t += 5 * MINUTE;
    const result = await p.runSource("volcano-list");
    assert.equal(result.ok, false);
  }

  const afterRuns = await readCache(db, "volcano-list");
  assert.deepEqual(afterRuns.payload, before.payload);
  assert.equal(afterRuns.fetchedAt.getTime(), before.fetchedAt.getTime());
  assert.equal(await countEvents(), 0);
});

test("a MAGMA error keeps the cache and logs one line", async () => {
  const lines = [];
  const { client, poller: p } = poller({ log: (line) => lines.push(line) });
  await p.runSource("volcano-list");
  client.override(LIST, () => {
    throw new MagmaError(503, "Tidak dapat terhubung ke MAGMA.");
  });

  assert.equal((await p.runSource("volcano-list")).ok, false);

  assert.equal((await readCache(db, "volcano-list")).payload.length, 69);
  assert.equal(lines.length, 1);
  assert.match(lines[0], /volcano-list/);
  assert.match(lines[0], /503/);
});

test("a rejected token in live mode logs no secret", async () => {
  const fake = await startFakeMagma();
  try {
    const config = testConfig({
      MAGMA_MODE: "live",
      MAGMA_APP_ID: "app-id-rahasia",
      MAGMA_SECRET_KEY: "secret-rahasia",
      MAGMA_BASE_URL: fake.baseUrl,
    });
    fake.setApiResponse(LIST, 401, { message: "Unauthenticated." });
    const tokens = createMagmaTokenManager({ config, db, now });
    const lines = [];
    const p = createMagmaPoller({ db, client: createMagmaClient({ config, tokens }), now, log: (l) => lines.push(l) });

    assert.equal((await p.runSource("volcano-list")).ok, false);

    assert.equal(lines.length, 1);
    for (const secret of ["app-id-rahasia", "secret-rahasia", "tok-1", "Bearer"]) {
      assert.equal(lines[0].includes(secret), false, secret);
    }
  } finally {
    await fake.close();
  }
});

test("a database error logs one short line", async () => {
  const lines = [];
  const huge = Object.assign(new Error(`insert into magma_cache values ('${"x".repeat(5000)}')`), { code: "ER_DATA_TOO_LONG" });
  const failingDb = () => {
    throw huge;
  };
  const p = createMagmaPoller({ db: failingDb, client: stubClient(), now, log: (l) => lines.push(l) });

  assert.equal((await p.runSource("eruption")).ok, false);

  assert.equal(lines.length, 1);
  assert.match(lines[0], /ER_DATA_TOO_LONG/);
  assert.ok(lines[0].length < 300, `log line is ${lines[0].length} chars`);
});

test("a level change refreshes the VAR reports right away", async () => {
  const { client, poller: p } = poller();
  await p.runSource("volcano-list");
  const raw = require("../api/fixtures/magma/v2_volcano_list.json");
  client.override(LIST, raw.map((v) => (v.ga_code === "SMR" ? { ...v, ga_status: 4 } : v)));
  client.calls.length = 0;

  await p.runSource("volcano-list");

  assert.deepEqual(client.calls, [LIST, "/api/v2/volcano/var"]);
  assert.ok(await readCache(db, "volcano-var"));
});

test("no level change does not call VAR", async () => {
  const { client, poller: p } = poller();
  await p.runSource("volcano-list");
  client.calls.length = 0;

  await p.runSource("volcano-list");

  assert.deepEqual(client.calls, [LIST]);
});

test("concurrent runSource calls share one MAGMA call", async () => {
  const { client, poller: p } = poller();

  const results = await Promise.all([p.runSource("eruption"), p.runSource("eruption"), p.runSource("eruption")]);

  assert.deepEqual(results, [{ ok: true }, { ok: true }, { ok: true }]);
  assert.equal(client.calls.filter((path) => path === "/api/v2/volcano/ven/latest").length, 1);
});

test("start schedules fresh sources at fetchedAt + interval", async () => {
  await saveCache(db, "volcano-list", [], new Date(t - 2 * MINUTE));
  await saveCache(db, "volcano-var", {}, new Date(t - 90 * MINUTE));
  const { client, timers, poller: p } = poller();

  await p.start();

  const byName = Object.fromEntries(Object.keys(SOURCES).map((name, i) => [name, timers.scheduled[i].ms]));
  assert.deepEqual(byName, {
    eruption: 0,
    "volcano-list": 13 * MINUTE,
    "volcano-var": 0,
    earthquake: 0,
    "ground-movement": 0,
  });
  assert.equal(client.calls.length, 0);
  p.stop();
});

test("start schedules every source now when the cache cannot be read", async () => {
  const lines = [];
  const brokenDb = () => {
    throw new Error("koneksi DB gagal");
  };
  const timers = fakeTimers();
  const p = createMagmaPoller({ db: brokenDb, client: stubClient(), now, timers, log: (line) => lines.push(line) });

  await p.start();

  assert.deepEqual(
    timers.scheduled.map((s) => s.ms),
    Object.keys(SOURCES).map(() => 0),
  );
  assert.equal(lines.length, 1);
  p.stop();
});

test("a corrupt cache row does not stop start", async () => {
  await db("magma_cache").insert({ key: "volcano-list", payload: "bukan json", fetched_at: new Date(t - MINUTE) });
  const { timers, poller: p } = poller();

  await p.start();

  assert.equal(timers.scheduled[1].ms, 14 * MINUTE);
  p.stop();
});

test("after a run the next run is one interval later", async () => {
  const { timers, poller: p } = poller();
  await p.start();
  const first = timers.scheduled[0]; // eruption

  await first.fn();

  assert.equal(timers.scheduled.at(-1).ms, SOURCES.eruption.intervalMs);
  p.stop();
});

test("a 429 delays the next run by Retry-After when longer than the interval", async () => {
  const { client, timers, poller: p } = poller();
  client.override("/api/v2/volcano/ven/latest", () => {
    throw new MagmaError(429, "Kuota MAGMA habis sementara.", 600);
  });
  await p.start();

  await timers.scheduled[0].fn();

  assert.equal(timers.scheduled.at(-1).ms, 600 * 1000);
  p.stop();
});

test("calling start twice keeps one timer per source", async () => {
  const { timers, poller: p } = poller();

  await p.start();
  await p.start();

  assert.equal(timers.pending().length, Object.keys(SOURCES).length);
  p.stop();
});

test("stop clears pending timers and no run is scheduled after it", async () => {
  const { timers, poller: p } = poller();
  await p.start();
  const first = timers.scheduled[0];

  p.stop();
  assert.equal(timers.pending().length, 0);

  const count = timers.scheduled.length;
  await first.fn();
  assert.equal(timers.scheduled.length, count);
});

test("onEvents runs after a run that wrote events", async () => {
  const client = stubClient();
  let calls = 0;
  const p = createMagmaPoller({ db, client, now, log: () => {}, onEvents: () => (calls += 1) });

  await p.runSource("volcano-list"); // baseline: tanpa kejadian
  assert.equal(calls, 0);
  const raw = require("../api/fixtures/magma/v2_volcano_list.json");
  client.override(LIST, raw.map((v) => (v.ga_code === "SMR" ? { ...v, ga_status: 4 } : v)));
  t += 5 * MINUTE;
  await p.runSource("volcano-list");

  assert.equal(calls, 1);
});

test("an onEvents error does not fail the run", async () => {
  const client = stubClient();
  const lines = [];
  const p = createMagmaPoller({
    db,
    client,
    now,
    log: (line) => lines.push(line),
    onEvents: () => Promise.reject(new Error("pengirim gagal")),
  });

  await p.runSource("volcano-list");
  const raw = require("../api/fixtures/magma/v2_volcano_list.json");
  client.override(LIST, raw.map((v) => (v.ga_code === "SMR" ? { ...v, ga_status: 4 } : v)));
  t += 5 * MINUTE;

  assert.deepEqual(await p.runSource("volcano-list"), { ok: true });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(lines.length, 1);
  assert.match(lines[0], /pengirim gagal/);
});

test("intervalScale and staggerMs adjust startup and next schedules", async () => {
  const timers = fakeTimers();
  const client = stubClient();
  const p = createMagmaPoller({
    db,
    client,
    now,
    timers,
    log: () => {},
    intervalScale: 2,
    staggerMs: 4000,
  });

  await p.start();
  assert.deepEqual(
    timers.scheduled.map((s) => s.ms),
    [0, 4000, 8000, 12000, 16000],
  );

  await timers.scheduled[0].fn(); // eruption
  assert.equal(timers.scheduled.at(-1).ms, SOURCES.eruption.intervalMs * 2);
  p.stop();
});

test("a 429 triggers global exponential backoff across all sources and resets on recovery", async () => {
  const client = stubClient();
  const timers = fakeTimers();
  const p = createMagmaPoller({ db, client, now, timers, log: () => {} });
  client.override("/api/v2/volcano/ven/latest", () => {
    throw new MagmaError(429, "Kuota MAGMA habis sementara.", 60);
  });

  const first = await p.runSource("eruption");
  assert.deepEqual(first, { ok: false, retryAfterMs: 5 * MINUTE });
  client.calls.length = 0;

  // Sumber lain tetap tertahan selama masa global cooldown tanpa menyentuh MAGMA.
  const blocked = await p.runSource("volcano-list");
  assert.deepEqual(blocked, { ok: false, retryAfterMs: 5 * MINUTE });
  assert.equal(client.calls.length, 0);

  // Setelah cooldown lewat, 429 kedua menggandakan backoff jadi 10 menit.
  t += 5 * MINUTE;
  const second = await p.runSource("eruption");
  assert.deepEqual(second, { ok: false, retryAfterMs: 10 * MINUTE });

  // Pemulihan sukses mereset backoff.
  client.override("/api/v2/volcano/ven/latest", () => require("../api/fixtures/magma/v2_volcano_ven_latest.json"));
  t += 10 * MINUTE;
  assert.deepEqual(await p.runSource("eruption"), { ok: true });
  assert.deepEqual(await p.runSource("volcano-list"), { ok: true });
});

test("dailySoftLimit doubles polling delay automatically", async () => {
  const timers = fakeTimers();
  const client = {
    ...stubClient(),
    getQuotaStats: () => ({ dailyCalls: 4100 }),
  };
  const p = createMagmaPoller({
    db,
    client,
    now,
    timers,
    log: () => {},
    dailySoftLimit: 4000,
  });

  await p.start();
  await timers.scheduled[0].fn(); // eruption
  assert.equal(timers.scheduled.at(-1).ms, SOURCES.eruption.intervalMs * 2);
  p.stop();
});
