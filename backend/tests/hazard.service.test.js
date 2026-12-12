const { test, before, beforeEach, after } = require("node:test");
const assert = require("node:assert/strict");
const { setupTestDb, truncateTables } = require("./helpers/test.db");
const { saveCache } = require("../api/database/magma.database");
const { buildHazards, SOURCE_INFO } = require("../api/service/hazard.service");

let db;

before(async () => {
  db = await setupTestDb();
});
beforeEach(() => truncateTables(db));
after(() => db.destroy());

test("buildHazards returns null when magma_cache is empty", async () => {
  const res = await buildHazards(db);
  assert.equal(res, null);
});

test("buildHazards builds all 4 categories, filters recommendations to level >= 2, and marks stale caches", async () => {
  const nowMs = Date.UTC(2026, 11, 12, 12, 0, 0);
  const freshAt = new Date(nowMs - 60 * 1000);
  const staleAt = new Date(nowMs - 60 * 60 * 1000); // > 3x interval for earthquake (45m) & volcano-list (15m)

  await saveCache(
    db,
    "volcano-list",
    [
      { code: "MER", name: "Merapi", level: 3, levelLabel: "Level III (Siaga)" },
      { code: "BTR", name: "Batur", level: 1, levelLabel: "Level I (Normal)" },
    ],
    staleAt
  );
  await saveCache(
    db,
    "volcano-var",
    {
      MER: { recommendation: "Jauhi radius 5 km.", date: "2026-12-12" },
      BTR: { recommendation: "Aman terkendali.", date: "2026-12-12" },
    },
    freshAt
  );
  await saveCache(
    db,
    "earthquake",
    [
      { id: "eq1", magnitude: 4.5, tsunamiPotential: false },
      { id: "eq2", magnitude: 7.4, tsunamiPotential: true },
    ],
    freshAt
  );
  await saveCache(db, "ground-movement", [{ id: "gm1", title: "Longsor" }], freshAt);

  const res = await buildHazards(db, () => nowMs);
  assert.equal(res.source, SOURCE_INFO.source);
  assert.equal(res.disclaimer, SOURCE_INFO.disclaimer);

  const gunung = res.categories.find((c) => c.id === "gunung");
  assert.equal(gunung.stale, true);
  assert.equal(gunung.items[0].report.recommendation, "Jauhi radius 5 km.");
  assert.equal(gunung.items[1].report.recommendation, undefined);

  const gempa = res.categories.find((c) => c.id === "gempa");
  assert.equal(gempa.stale, false);
  assert.equal(gempa.items.length, 2);

  const tsunami = res.categories.find((c) => c.id === "tsunami");
  assert.equal(tsunami.items.length, 1);
  assert.equal(tsunami.items[0].id, "eq2");

  const longsor = res.categories.find((c) => c.id === "longsor");
  assert.equal(longsor.items.length, 1);
});
