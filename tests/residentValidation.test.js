import test from "node:test";
import assert from "node:assert/strict";
import {
  estimateResidentScaleScore,
  parseCoordinateInput,
  validateResidentForm,
} from "../src/lib/residentValidation.js";

test("parseCoordinateInput validates Indonesian geographic coordinate ranges", () => {
  assert.deepEqual(parseCoordinateInput(""), { empty: true, lat: null, lng: null, valid: true });
  assert.equal(parseCoordinateInput("-8.1612, 114.0184").valid, true);
  assert.equal(parseCoordinateInput("bukan-koordinat").valid, false);
  assert.equal(parseCoordinateInput("45.0, 114.0").valid, false);
});

test("estimateResidentScaleScore computes scale + category + aid base score", () => {
  const high = estimateResidentScaleScore({
    vulnerabilityCategories: ["Lansia", "Disabilitas"],
    aidNeeds: ["Tandu"],
    priorityScale: 3,
  });
  // 45 (KRB III) + 40 (2 kategori) + 30 (Tandu) = 115
  assert.equal(high.baseScore, 115);

  const low = estimateResidentScaleScore({
    vulnerabilityCategories: ["Lansia"],
    aidNeeds: ["Tanpa Alat Bantu"],
    priorityScale: 1,
  });
  // 15 (KRB I) + 20 (1 kategori) + 0 = 35
  assert.equal(low.baseScore, 35);
});

test("validateResidentForm rejects missing name, address, category, aid need, invalid scale, or conflicting aid", () => {
  const invalid = validateResidentForm({
    name: "A",
    address: "RT",
    vulnerabilityCategories: [],
    aidNeeds: [],
    priorityScale: 9,
    coordinate: "abc",
  });
  assert.equal(invalid.ok, false);
  assert.ok(invalid.errors.name);
  assert.ok(invalid.errors.address);
  assert.ok(invalid.errors.vulnerabilityCategories);
  assert.ok(invalid.errors.aidNeeds);
  assert.ok(invalid.errors.priorityScale);
  assert.ok(invalid.errors.coordinate);

  const conflictAid = validateResidentForm({
    name: "Mbah Darmin",
    address: "Dusun Krajan RT 02",
    vulnerabilityCategories: ["Lansia"],
    aidNeeds: ["Tanpa Alat Bantu", "Tandu"],
    priorityScale: 2,
  });
  assert.equal(conflictAid.ok, false);
  assert.match(conflictAid.errors.aidNeeds, /tidak dapat digabung/);
});

test("validateResidentForm accepts valid input and builds backend payload", () => {
  const res = validateResidentForm({
    name: "Ibu Wati",
    address: "Dusun Krajan RT 02 / RW 01",
    vulnerabilityCategories: ["Ibu Hamil"],
    aidNeeds: ["Kursi Roda"],
    priorityScale: 3,
    coordinate: "-8.1480, 114.0310",
    shelterId: "1",
  });
  assert.equal(res.ok, true);
  assert.equal(res.payload.krbZone, "Zona KRB III (PVMBG)");
  assert.deepEqual(res.payload.tags, ["Ibu Hamil", "Kursi Roda"]);
  assert.equal(res.payload.shelterId, 1);
  assert.equal(res.payload.lat, -8.148);
});
