import test from "node:test";
import assert from "node:assert/strict";
import { makeClientEventId } from "../src/lib/offlineDb.js";

test("makeClientEventId generates unique non-empty identifiers", () => {
  const ids = new Set();
  for (let i = 0; i < 50; i += 1) {
    const id = makeClientEventId();
    assert.equal(typeof id, "string");
    assert.ok(id.length >= 10);
    ids.add(id);
  }
  assert.equal(ids.size, 50);
});

test("offlineDb module exports expected queue and cache API functions", async () => {
  const mod = await import("../src/lib/offlineDb.js");
  for (const fn of [
    "makeClientEventId",
    "enqueueOfflineReport",
    "listQueuedReports",
    "removeQueuedReport",
    "countQueuedReports",
    "saveCachedHazards",
    "loadCachedHazards",
  ]) {
    assert.equal(typeof mod[fn], "function", `missing export ${fn}`);
  }
  assert.ok(mod.offlineDb);
});
