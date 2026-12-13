import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildEmergencyProtocol } from "../src/lib/emergencyProtocol.js";
import { buildHazardCardModel } from "../src/lib/magmaView.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("ProtocolCard renders an ordinary list without checkbox inputs", () => {
  const src = fs.readFileSync(path.join(ROOT, "src/components/beranda/ProtocolCard.jsx"), "utf8");
  assert.doesNotMatch(src, /type="checkbox"/i);
  assert.match(src, /<ol\b/);
  assert.match(src, /buildEmergencyProtocol/);
});

test("buildEmergencyProtocol adapts across all 4 volcano levels when clicked on the map", () => {
  const level1 = buildEmergencyProtocol({
    hazardKind: "gunung",
    volcano: { name: "Bromo", level: 1, levelLabel: "Level I (Normal)" },
  });
  assert.match(level1.subtitle, /Gunung Bromo: Level I \(Normal\)/);
  assert.equal(level1.steps.length, 4);
  assert.match(level1.steps[0], /batas dasar|normal/i);

  const level2 = buildEmergencyProtocol({
    hazardKind: "gunung",
    volcano: { name: "Raung", level: 2, levelLabel: "Level II (Waspada)" },
  });
  assert.match(level2.subtitle, /Gunung Raung: Level II \(Waspada\)/);
  assert.match(level2.steps.join(" "), /masker basah|N95/i);

  const level3 = buildEmergencyProtocol({
    hazardKind: "gunung",
    volcano: {
      name: "Semeru",
      level: 3,
      levelLabel: "Level III (Siaga)",
      report: { recommendation: "Jangan beraktivitas di sektor tenggara 13 km." },
    },
  });
  assert.match(level3.subtitle, /Gunung Semeru: Level III \(Siaga\)/);
  assert.match(level3.steps.join(" "), /awan panas|sterilkan/i);
  assert.equal(level3.officialNote, "Jangan beraktivitas di sektor tenggara 13 km.");

  const level4 = buildEmergencyProtocol({
    hazardKind: "gunung",
    volcano: { name: "Lewotobi Laki-laki", level: 4, levelLabel: "Level IV (Awas)" },
  });
  assert.match(level4.subtitle, /Gunung Lewotobi Laki-laki: Level IV \(Awas\)/);
  assert.match(level4.steps[0], /Evakuasi WAJIB/i);
});

test("buildEmergencyProtocol adapts for gempa, tsunami, and longsor categories", () => {
  const strongQuake = buildEmergencyProtocol({
    hazardKind: "gempa",
    selectedEvent: { title: "Gempa M 6.1", magnitude: 6.1, tsunamiPotential: false },
  });
  assert.match(strongQuake.subtitle, /Gempa Bumi/);
  assert.match(strongQuake.badgeLabel, /M 6,1/);
  assert.match(strongQuake.steps.join(" "), /meja kokoh|gempa susulan/i);

  const tsunamiActive = buildEmergencyProtocol({
    hazardKind: "tsunami",
    selectedEvent: { title: "Gempa Mentawai", magnitude: 7.4, tsunamiPotential: true },
  });
  assert.match(tsunamiActive.badgeLabel, /Berpotensi Tsunami/i);
  assert.match(tsunamiActive.steps[0], /Evakuasi SEGERA/i);

  const tsunamiCalm = buildEmergencyProtocol({
    hazardKind: "tsunami",
    hazardModel: { level: "0 Kejadian Aktif", badge: "TIDAK ADA POTENSI" },
  });
  assert.match(tsunamiCalm.steps[0], /jalur evakuasi tsunami/i);

  const longsorActive = buildEmergencyProtocol({
    hazardKind: "longsor",
    selectedEvent: { title: "Gerakan Tanah Songgon", district: "Songgon", regency: "Banyuwangi" },
    hazardModel: { badge: "Banyuwangi" },
  });
  assert.match(longsorActive.subtitle, /Gerakan Tanah/);
  assert.match(longsorActive.steps.join(" "), /tebing curam|retakan/i);
});

test("buildHazardCardModel selects specific non-volcano event by selectedEventId", () => {
  const payload = {
    source: "MAGMA Indonesia, PVMBG",
    disclaimer: "Bukan merupakan kanal peringatan resmi PVMBG.",
    categories: [
      {
        id: "gempa",
        fetchedAt: "2026-12-13T10:00:00Z",
        stale: false,
        items: [
          { id: "eq-1", title: "Gempa A", magnitude: 4.2, depthKm: 10, tsunamiPotential: false },
          { id: "eq-2", title: "Gempa B", magnitude: 6.4, depthKm: 15, tsunamiPotential: true },
        ],
      },
    ],
  };

  const selected = buildHazardCardModel(payload, "gempa", { selectedEventId: "eq-2" });
  assert.equal(selected.title, "Gempa B");
  assert.equal(selected.m3Val, "Berpotensi Tsunami");
});
