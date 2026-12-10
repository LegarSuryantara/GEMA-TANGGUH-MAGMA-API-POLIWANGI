const { test, before, beforeEach, after } = require("node:test");
const assert = require("node:assert/strict");
const { setupTestDb, truncateTables } = require("./helpers/test.db");
const { readCache, readAllCache, readFetchTimes, saveCache, insertEvents } = require("../api/database/magma.database");

let db;

before(async () => {
  db = await setupTestDb();
});
beforeEach(() => truncateTables(db));
after(() => db.destroy());

const FETCHED_AT = new Date("2026-12-11T03:04:05Z");
const DETECTED_AT = new Date("2026-12-11T03:05:00Z");

const quakeEvent = (overrides = {}) => ({
  type: "NEW_EARTHQUAKE",
  ref: "425e2970",
  volcanoCode: null,
  levelFrom: null,
  levelTo: null,
  tsunamiPotential: true,
  title: "Gempa uji",
  occurredAt: new Date("2026-11-02T00:53:11Z"),
  detectedAt: DETECTED_AT,
  payload: { id: "425e2970", magnitude: 5.5 },
  ...overrides,
});

test("readCache returns null for a key that was never saved", async () => {
  assert.equal(await readCache(db, "volcano-list"), null);
});

test("saveCache then readCache round-trips payload and fetchedAt", async () => {
  const payload = [{ code: "SMR", level: 3, levelLabel: "Level III (Siaga)" }];
  await saveCache(db, "volcano-list", payload, FETCHED_AT);

  const cached = await readCache(db, "volcano-list");

  assert.deepEqual(cached.payload, payload);
  assert.equal(cached.fetchedAt.getTime(), FETCHED_AT.getTime());
});

test("saveCache overwrites the same key", async () => {
  await saveCache(db, "eruption", { id: "a" }, FETCHED_AT);
  const later = new Date(FETCHED_AT.getTime() + 60_000);
  await saveCache(db, "eruption", null, later);

  const cached = await readCache(db, "eruption");
  assert.equal(cached.payload, null);
  assert.equal(cached.fetchedAt.getTime(), later.getTime());
  assert.equal((await db("magma_cache").count({ n: "*" }))[0].n, 1);
});

test("readAllCache returns every key", async () => {
  await saveCache(db, "volcano-list", [1], FETCHED_AT);
  await saveCache(db, "earthquake", [2], FETCHED_AT);

  const all = await readAllCache(db);

  assert.deepEqual(Object.keys(all).sort(), ["earthquake", "volcano-list"]);
  assert.deepEqual(all.earthquake.payload, [2]);
});

test("readFetchTimes reads fetched_at without parsing payloads", async () => {
  await db("magma_cache").insert({ key: "eruption", payload: "bukan json", fetched_at: FETCHED_AT });

  const times = await readFetchTimes(db);

  assert.deepEqual(Object.keys(times), ["eruption"]);
  assert.equal(times.eruption.getTime(), FETCHED_AT.getTime());
});

test("readCache and readAllCache treat a corrupt row as missing", async () => {
  await db("magma_cache").insert({ key: "eruption", payload: "bukan json", fetched_at: FETCHED_AT });
  await saveCache(db, "earthquake", [2], FETCHED_AT);

  assert.equal(await readCache(db, "eruption"), null);
  assert.deepEqual(Object.keys(await readAllCache(db)), ["earthquake"]);
});

test("insertEvents rejects invalid data instead of storing it silently", async () => {
  await assert.rejects(insertEvents(db, [quakeEvent({ volcanoCode: "TERLALU-PANJANG" })]));
  assert.equal((await db("magma_events").count({ n: "*" }))[0].n, 0);
});

test("a long official title is stored whole", async () => {
  const title = "ANALISIS GEOLOGI ".repeat(20);
  await insertEvents(db, [quakeEvent({ title })]);

  assert.equal((await db("magma_events").first()).title, title);
});

test("insertEvents ignores a duplicate type and ref", async () => {
  assert.equal(await insertEvents(db, [quakeEvent()]), 1);
  assert.equal(await insertEvents(db, [quakeEvent(), quakeEvent({ ref: "baru" })]), 1);

  assert.equal((await db("magma_events").count({ n: "*" }))[0].n, 2);
});

test("insertEvents with no events writes nothing", async () => {
  assert.equal(await insertEvents(db, []), 0);
});

test("insertEvents stores level and tsunami fields", async () => {
  await insertEvents(db, [
    quakeEvent(),
    quakeEvent({
      type: "LEVEL_CHANGED",
      ref: "SMR:2026-12-11:4",
      volcanoCode: "SMR",
      levelFrom: 3,
      levelTo: 4,
      tsunamiPotential: false,
      occurredAt: null,
      payload: { code: "SMR" },
    }),
  ]);

  const rows = await db("magma_events").orderBy("id");
  assert.equal(rows[0].tsunami_potential, 1);
  assert.equal(rows[0].occurred_at.getTime(), Date.UTC(2026, 10, 2, 0, 53, 11));
  assert.equal(rows[0].detected_at.getTime(), DETECTED_AT.getTime());
  assert.deepEqual(typeof rows[0].payload === "string" ? JSON.parse(rows[0].payload) : rows[0].payload, {
    id: "425e2970",
    magnitude: 5.5,
  });
  assert.equal(rows[1].type, "LEVEL_CHANGED");
  assert.equal(rows[1].volcano_code, "SMR");
  assert.equal(rows[1].level_from, 3);
  assert.equal(rows[1].level_to, 4);
  assert.equal(rows[1].occurred_at, null);
});
