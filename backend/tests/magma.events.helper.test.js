const { test } = require("node:test");
const assert = require("node:assert/strict");
const { detectEvents, nextLevelState } = require("../api/helpers/magma.events.helper");

const AT = new Date("2026-12-11T03:00:00Z");

const volcano = (code, level, levelSince = "2026-07-14") => ({
  code,
  name: `Gunung ${code}`,
  level,
  levelLabel: { 1: "Level I (Normal)", 2: "Level II (Waspada)", 3: "Level III (Siaga)" }[level] ?? null,
  levelSince,
});
const quake = (id, tsunamiPotential = false, occurredAt = "2026-11-02T07:53:11+07:00") => ({
  id,
  title: `Gempa ${id}`,
  occurredAt,
  tsunamiPotential,
});
// Status level terakhir yang diketahui (bukan snapshot mentah): { levels: { kode: level }, updatedAt }.
const STATE_AT = "2026-12-11T02:55:00.000Z";
const levelState = (levels) => ({ levels, updatedAt: STATE_AT });

test("no previous snapshot gives no events", () => {
  assert.deepEqual(detectEvents("volcano-list", undefined, [volcano("SMR", 3)], AT), []);
  assert.deepEqual(detectEvents("earthquake", undefined, [quake("a")], AT), []);
  assert.deepEqual(detectEvents("eruption", undefined, { id: "x" }, AT), []);
});

test("a level rise and a level fall are both reported", () => {
  const previous = levelState({ SMR: 2, MER: 3, AGU: 1 });
  const current = [volcano("SMR", 3, "2026-12-11"), volcano("MER", 2, "2026-12-11"), volcano("AGU", 1)];

  const events = detectEvents("volcano-list", previous, current, AT);

  assert.equal(events.length, 2);
  const smr = events.find((e) => e.volcanoCode === "SMR");
  assert.deepEqual(smr, {
    type: "LEVEL_CHANGED",
    ref: `SMR:2->3:${STATE_AT}`,
    volcanoCode: "SMR",
    levelFrom: 2,
    levelTo: 3,
    tsunamiPotential: false,
    title: "Gunung SMR: Level II (Waspada) → Level III (Siaga)",
    occurredAt: null,
    detectedAt: AT,
    payload: current[0],
  });
  const mer = events.find((e) => e.volcanoCode === "MER");
  assert.equal(mer.levelFrom, 3);
  assert.equal(mer.levelTo, 2);
});

test("a level change to null is not reported", () => {
  const events = detectEvents("volcano-list", levelState({ SMR: 2 }), [volcano("SMR", null)], AT);

  assert.deepEqual(events, []);
});

test("a level change after a null poll is still reported", () => {
  const afterNull = nextLevelState({ SMR: 2 }, [volcano("SMR", null)]);
  assert.deepEqual(afterNull, { SMR: 2 });

  const [event] = detectEvents("volcano-list", levelState(afterNull), [volcano("SMR", 3)], AT);

  assert.equal(event.levelFrom, 2);
  assert.equal(event.levelTo, 3);
});

test("a volcano missing for one poll keeps its last level", () => {
  const afterMissing = nextLevelState({ SMR: 2, MER: 3 }, [volcano("MER", 3)]);
  assert.deepEqual(afterMissing, { SMR: 2, MER: 3 });

  const events = detectEvents("volcano-list", levelState(afterMissing), [volcano("SMR", 3), volcano("MER", 3)], AT);

  assert.deepEqual(
    events.map((e) => [e.volcanoCode, e.levelFrom, e.levelTo]),
    [["SMR", 2, 3]],
  );
});

test("nextLevelState adds new volcanoes and ignores non-integer levels", () => {
  assert.deepEqual(nextLevelState(undefined, [volcano("SMR", 3), volcano("X", "3")]), { SMR: 3 });
});

test("a repeated transition gets a different ref", () => {
  const first = detectEvents("volcano-list", levelState({ SMR: 2 }), [volcano("SMR", 3)], AT)[0];
  const second = detectEvents(
    "volcano-list",
    { levels: { SMR: 2 }, updatedAt: "2026-12-11T05:00:00.000Z" },
    [volcano("SMR", 3)],
    AT,
  )[0];

  assert.notEqual(first.ref, second.ref);
});

test("a level change of a volcano without levelSince still has a unique ref", () => {
  const [event] = detectEvents("volcano-list", levelState({ SMR: 2 }), [volcano("SMR", 3, null)], AT);

  assert.equal(event.ref.includes("null"), false);
});

test("a new VEN id gives NEW_ERUPTION; the same id gives none", () => {
  const old = { id: "a", volcanoCode: "SMR", volcanoName: "Semeru", occurredAt: "2026-12-05T05:39:00Z" };
  const fresh = { ...old, id: "b", occurredAt: "2026-12-11T02:10:00Z" };

  assert.deepEqual(detectEvents("eruption", old, old, AT), []);
  const [event] = detectEvents("eruption", old, fresh, AT);
  assert.equal(event.type, "NEW_ERUPTION");
  assert.equal(event.ref, "b");
  assert.equal(event.volcanoCode, "SMR");
  assert.equal(event.title, "Erupsi Semeru");
  assert.equal(event.occurredAt.toISOString(), "2026-12-11T02:10:00.000Z");
  assert.deepEqual(detectEvents("eruption", old, null, AT), []);
});

test("an older VEN becoming latest again is not NEW_ERUPTION", () => {
  const newer = { id: "b", volcanoName: "Semeru", occurredAt: "2026-12-11T02:10:00Z" };
  const older = { id: "a", volcanoName: "Semeru", occurredAt: "2026-12-05T05:39:00Z" };

  assert.deepEqual(detectEvents("eruption", newer, older, AT), []);
});

test("an older earthquake sliding back onto the page is not new", () => {
  const previous = [quake("b", false, "2026-11-10T00:00:00+07:00"), quake("a", false, "2026-11-05T00:00:00+07:00")];
  const current = [quake("a", false, "2026-11-05T00:00:00+07:00"), quake("old", false, "2026-11-01T00:00:00+07:00")];

  assert.deepEqual(detectEvents("earthquake", previous, current, AT), []);
});

test("a new earthquake without a known time is still reported", () => {
  const previous = [quake("a", false, "2026-11-05T00:00:00+07:00")];

  const events = detectEvents("earthquake", previous, [quake("x", true, null), ...previous], AT);

  assert.deepEqual(
    events.map((e) => e.ref),
    ["x"],
  );
});

test("new earthquake ids are reported with tsunamiPotential", () => {
  const events = detectEvents("earthquake", [quake("a")], [quake("c", true), quake("b"), quake("a")], AT);

  assert.deepEqual(
    events.map((e) => [e.type, e.ref, e.tsunamiPotential]),
    [
      ["NEW_EARTHQUAKE", "c", true],
      ["NEW_EARTHQUAKE", "b", false],
    ],
  );
  assert.equal(events[0].title, "Gempa c");
  assert.equal(events[0].occurredAt.toISOString(), "2026-11-02T00:53:11.000Z");
});

test("new ground movement ids are reported", () => {
  const item = { id: "g2", title: "Laporan baru", occurredAt: null };

  const [event] = detectEvents("ground-movement", [{ id: "g1" }], [item, { id: "g1" }], AT);

  assert.equal(event.type, "NEW_GROUND_MOVEMENT");
  assert.equal(event.ref, "g2");
  assert.equal(event.occurredAt, null);
});

test("volcano reports never produce events", () => {
  assert.deepEqual(detectEvents("volcano-var", { LEW: {} }, { LEW: {}, CER: {} }, AT), []);
});

test("a level outside 1 to 4 gets a readable title", () => {
  const [event] = detectEvents("volcano-list", levelState({ SMR: 2 }), [volcano("SMR", 7)], AT);

  assert.equal(event.title, "Gunung SMR: Level II (Waspada) → Level 7");
});

test("an earthquake flagged for tsunami later gives a tsunami event", () => {
  const [event] = detectEvents("earthquake", [quake("a", false)], [quake("a", true)], AT);

  assert.equal(event.type, "NEW_EARTHQUAKE");
  assert.equal(event.ref, "a:tsunami");
  assert.equal(event.tsunamiPotential, true);
  assert.deepEqual(detectEvents("earthquake", [quake("a", true)], [quake("a", true)], AT), []);
  assert.deepEqual(detectEvents("earthquake", [quake("a", true)], [quake("a", false)], AT), []);
});
