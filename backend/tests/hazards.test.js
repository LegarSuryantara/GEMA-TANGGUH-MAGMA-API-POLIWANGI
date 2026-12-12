const { test, before, beforeEach, after } = require("node:test");
const assert = require("node:assert/strict");
const { createApp } = require("../app");
const { createMagmaPoller, SOURCES } = require("../api/service/magma.poller.service");
const { createMagmaClient } = require("../api/service/magma.client.service");
const { saveCache, readCache } = require("../api/database/magma.database");
const { setupTestDb, truncateTables } = require("./helpers/test.db");
const { testConfig, startServer } = require("./helpers/test.app");

const MINUTE = 60 * 1000;
const ENV_TOKEN = "token-env-yang-tidak-boleh-bocor";

let db;
let server;
let api;
const magmaCalls = [];

// Client fixture yang mencatat setiap panggilan ke "MAGMA".
const fixtureClient = createMagmaClient({ config: testConfig(), tokens: null });
const client = {
  get: (path) => {
    magmaCalls.push(path);
    return fixtureClient.get(path);
  },
};
const poller = () => createMagmaPoller({ db, client, log: () => {} });

before(async () => {
  db = await setupTestDb();
  const app = createApp(testConfig({ MAGMA_TOKEN: ENV_TOKEN }), db);
  ({ server, baseUrl: api } = await startServer(app));
});
beforeEach(async () => {
  await truncateTables(db);
  magmaCalls.length = 0;
});
after(async () => {
  server.close();
  await db.destroy();
});

async function pollAll() {
  const p = poller();
  for (const name of Object.keys(SOURCES)) {
    assert.deepEqual(await p.runSource(name), { ok: true }, name);
  }
}

const getHazards = async () => {
  const res = await fetch(`${api}/api/magma/hazards`);
  return { res, body: await res.json() };
};
const category = (body, id) => body.categories.find((c) => c.id === id);

test("hazards returns 503 when no data has ever been fetched", async () => {
  const { res, body } = await getHazards();

  assert.equal(res.status, 503);
  assert.deepEqual(body, { message: "Data MAGMA belum tersedia. Coba lagi nanti." });
});

test("hazards returns the 4 categories with source and disclaimer", async () => {
  await pollAll();

  const { res, body } = await getHazards();

  assert.equal(res.status, 200);
  assert.equal(body.source, "MAGMA Indonesia, PVMBG");
  assert.equal(body.sourceUrl, "https://magma.esdm.go.id");
  assert.equal(body.disclaimer, "Bukan merupakan kanal peringatan resmi PVMBG.");
  assert.deepEqual(
    body.categories.map((c) => [c.id, c.label]),
    [
      ["gunung", "Gunung Api"],
      ["gempa", "Gempa Bumi"],
      ["tsunami", "Tsunami"],
      ["longsor", "Gerakan Tanah"],
    ],
  );
  for (const c of body.categories) {
    assert.equal(c.stale, false, c.id);
    assert.equal(typeof c.fetchedAt, "string", c.id);
  }
  assert.equal(category(body, "gunung").items.length, 69);
  assert.equal(category(body, "gempa").items.length, 15);
  assert.equal(category(body, "longsor").items.length, 3);
});

test("gunung keeps the official level label and levelSince", async () => {
  await pollAll();

  const { body } = await getHazards();
  const gunung = category(body, "gunung");
  const smr = gunung.items.find((v) => v.code === "SMR");

  assert.equal(smr.level, 3);
  assert.equal(smr.levelLabel, "Level III (Siaga)");
  assert.equal(typeof smr.levelSince, "string");
  assert.equal(typeof smr.report.date, "string");
  assert.equal(typeof gunung.reportsFetchedAt, "string");
  assert.equal(gunung.reportsMaxAgeSeconds, 10800);
  assert.deepEqual(
    { ...gunung.latestEruption, fetchedAt: undefined },
    {
      id: "1ab9e0cb-575f-490c-b082-2aa1954d4554",
      volcanoCode: "SMR",
      volcanoName: "Semeru",
      occurredAt: "2026-12-05T05:39:00Z",
      levelLabel: "Level III (Siaga)",
      fetchedAt: undefined,
      maxAgeSeconds: 900,
    },
  );
});

test("recommendation is sent only for level 2 and above", async () => {
  await pollAll();
  const raw = require("../api/fixtures/magma/v2_volcano_var.json");
  const rawSmr = raw.find((r) => r.gunung_api.code === "SMR");

  const { body } = await getHazards();
  const items = category(body, "gunung").items;
  const levelOne = items.find((v) => v.level === 1 && v.report);

  assert.ok(levelOne, "fixture has a level-1 volcano with a report");
  assert.equal("recommendation" in levelOne.report, false);
  assert.equal(items.find((v) => v.code === "SMR").report.recommendation, rawSmr.laporan_terakhir.rekomendasi);
  assert.equal(JSON.stringify(body).includes(rawSmr.laporan_terakhir.visual.deskripsi), false);
});

test("a volcano without a VAR report gets report null", async () => {
  await pollAll();
  const reports = (await readCache(db, "volcano-var")).payload;
  delete reports.SMR;
  await saveCache(db, "volcano-var", reports, new Date());

  const { body } = await getHazards();

  assert.equal(category(body, "gunung").items.find((v) => v.code === "SMR").report, null);
});

test("tsunami lists only earthquakes with tsunami potential", async () => {
  await pollAll();
  const quakes = (await readCache(db, "earthquake")).payload;
  quakes[1].tsunamiPotential = true;
  await saveCache(db, "earthquake", quakes, new Date());

  const { body } = await getHazards();
  const tsunami = category(body, "tsunami");

  assert.deepEqual(
    tsunami.items.map((q) => q.id),
    [quakes[1].id],
  );
  assert.equal(tsunami.fetchedAt, category(body, "gempa").fetchedAt);
  assert.equal(tsunami.maxAgeSeconds, 5400);
});

test("a category older than 3 intervals is stale", async () => {
  await pollAll();
  const quakes = (await readCache(db, "earthquake")).payload;
  await saveCache(db, "earthquake", quakes, new Date(Date.now() - 91 * MINUTE));

  const { body } = await getHazards();

  assert.equal(category(body, "gempa").stale, true);
  assert.equal(category(body, "tsunami").stale, true);
  assert.equal(category(body, "gunung").stale, false);
  assert.deepEqual(
    body.categories.map((c) => [c.id, c.maxAgeSeconds]),
    [
      ["gunung", 2700],
      ["gempa", 5400],
      ["tsunami", 5400],
      ["longsor", 10800],
    ],
  );
});

test("a category that was never fetched has empty items, null fetchedAt and stale", async () => {
  await poller().runSource("earthquake");

  const { res, body } = await getHazards();

  assert.equal(res.status, 200);
  const gunung = category(body, "gunung");
  assert.deepEqual(gunung.items, []);
  assert.equal(gunung.fetchedAt, null);
  assert.equal(gunung.stale, true);
  assert.equal(gunung.latestEruption, null);
  assert.equal(gunung.reportsFetchedAt, null);
});

test("a corrupt cache row does not break hazards", async () => {
  await pollAll();
  await db("magma_cache").where({ key: "ground-movement" }).update({ payload: "bukan json" });

  const { res, body } = await getHazards();

  assert.equal(res.status, 200);
  const longsor = category(body, "longsor");
  assert.deepEqual(longsor.items, []);
  assert.equal(longsor.stale, true);
});

test("hazards never calls MAGMA", async () => {
  await pollAll();
  magmaCalls.length = 0;

  await getHazards();
  await getHazards();

  assert.equal(magmaCalls.length, 0);
});

// Penjaga regresi: route hazards tidak punya akses ke token; test ini gagal bila suatu saat ada.
test("the response contains no token", async () => {
  await pollAll();

  const res = await fetch(`${api}/api/magma/hazards`);
  const text = await res.text();

  assert.equal(res.status, 200);
  assert.equal(text.includes(ENV_TOKEN), false);
});
