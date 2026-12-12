import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { HAZARD_DATA, MAP_LAYERS, MAP_LAYER_BUTTONS, TECH_INFO } from "../src/data/hazards.js";
import { INITIAL_REPORTS, INITIAL_RESIDENTS, INITIAL_SHELTERS, INITIAL_TIMELINE } from "../src/data/initialData.js";
import { VILLAGE_CENTER } from "../src/data/relawan.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("hazard and destana static data modules have consistent schemas", () => {
  assert.ok(MAP_LAYERS.length >= 3);
  assert.ok(MAP_LAYER_BUTTONS.length >= 3);
  for (const key of ["gunung", "gempa", "tsunami", "longsor"]) {
    assert.ok(HAZARD_DATA[key], `missing HAZARD_DATA.${key}`);
  }
  assert.ok(TECH_INFO.koordinat);
  assert.equal(VILLAGE_CENTER.length, 2);
  assert.ok(INITIAL_SHELTERS.length >= 1);
  assert.ok(INITIAL_RESIDENTS.length >= 1);
  assert.ok(INITIAL_REPORTS.length >= 1);
  assert.ok(INITIAL_TIMELINE.length >= 1);
  assert.ok(INITIAL_RESIDENTS.every((r) => ["pending", "in_progress", "done"].includes(r.status)));
});

test("integrated UI modules do not hardcode stale Level III or static distance data", () => {
  const integratedFiles = [
    "src/components/dasbor/BoardHeader.jsx",
    "src/components/beranda/ProtocolCard.jsx",
    "src/components/home/AntiHoaksCard.jsx",
    "src/components/home/LocationCard.jsx",
    "src/lib/sitrep.js",
    "src/components/map/mapLayers.js",
    "src/lib/raungScene.js",
  ];

  for (const rel of integratedFiles) {
    const content = fs.readFileSync(path.join(ROOT, rel), "utf8");
    assert.doesNotMatch(
      content,
      /Level III \(Siaga\)|VONA: ORANGE|Jarak: 6,4 km/,
      `${rel} masih mengandung hardcode status Level III / VONA ORANGE / jarak statis`
    );
  }

  const antiHoaks = fs.readFileSync(path.join(ROOT, "src/components/home/AntiHoaksCard.jsx"), "utf8");
  for (const catId of ['"gunung"', '"gempa"', '"tsunami"', '"longsor"']) {
    assert.ok(antiHoaks.includes(catId), `AntiHoaksCard.jsx harus membaca kategori ${catId}`);
  }
});
