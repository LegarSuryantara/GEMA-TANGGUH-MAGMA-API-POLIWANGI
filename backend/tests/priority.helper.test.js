const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  DEFAULT_HAZARD_POINT,
  formatDistance,
  scoreResident,
  rankResidents,
} = require("../api/helpers/priority.helper");

test("formatDistance formats meters and kilometers cleanly", () => {
  assert.equal(formatDistance(-1), "-");
  assert.equal(formatDistance(Number.NaN), "-");
  assert.equal(formatDistance(0.45), "450 m");
  assert.equal(formatDistance(2.35), "2,4 km");
});

test("scoreResident weights KRB III, Tandu, and proximity higher than KRB I without mobility aid", () => {
  const urgent = scoreResident(
    {
      lat: DEFAULT_HAZARD_POINT.lat,
      lng: DEFAULT_HAZARD_POINT.lng,
      krbZone: "Zona KRB III",
      tags: ["Tandu", "Lansia"],
    },
    DEFAULT_HAZARD_POINT
  );
  const low = scoreResident(
    {
      lat: DEFAULT_HAZARD_POINT.lat + 0.08,
      lng: DEFAULT_HAZARD_POINT.lng + 0.08,
      krbZone: "Zona KRB I",
      tags: ["Lansia"],
    },
    DEFAULT_HAZARD_POINT
  );

  assert.ok(urgent.priorityScore > low.priorityScore);
  assert.equal(urgent.distance, "0 m");

  const withoutAid = scoreResident(
    {
      lat: DEFAULT_HAZARD_POINT.lat,
      lng: DEFAULT_HAZARD_POINT.lng,
      krbZone: "Zona KRB I",
      tags: ["Lansia", "Tanpa Alat Bantu"],
    },
    DEFAULT_HAZARD_POINT
  );
  // 15 (KRB I) + 20 (Lansia) + 0 (Tanpa Alat Bantu) + 40 (distance=0) = 75
  assert.equal(withoutAid.priorityScore, 75);
});

test("rankResidents sorts incomplete residents by highest score first and pushes done to the bottom", () => {
  const ranked = rankResidents(
    [
      {
        id: 1,
        name: "Sudah Evakuasi",
        lat: DEFAULT_HAZARD_POINT.lat,
        lng: DEFAULT_HAZARD_POINT.lng,
        krbZone: "Zona KRB III",
        tags: ["Tandu"],
        status: "done",
      },
      {
        id: 2,
        name: "Prioritas Rendah",
        lat: DEFAULT_HAZARD_POINT.lat + 0.05,
        lng: DEFAULT_HAZARD_POINT.lng + 0.05,
        krbZone: "Zona KRB I",
        tags: ["Lansia"],
        status: "pending",
      },
      {
        id: 3,
        name: "Prioritas Tinggi",
        lat: DEFAULT_HAZARD_POINT.lat + 0.01,
        lng: DEFAULT_HAZARD_POINT.lng,
        krbZone: "Zona KRB III",
        tags: ["Tandu", "Ibu Hamil"],
        status: "pending",
      },
    ],
    [{ code: "RAU", name: "Raung", level: 2, latitude: DEFAULT_HAZARD_POINT.lat, longitude: DEFAULT_HAZARD_POINT.lng }]
  );

  assert.equal(ranked[0].id, 3);
  assert.equal(ranked[0].priority, 1);
  assert.equal(ranked[1].id, 2);
  assert.equal(ranked[1].priority, 2);
  assert.equal(ranked[2].id, 1);
  assert.equal(ranked[2].priority, 3);
});
