const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  DEFAULT_HAZARD_CENTER,
  extractMyLocationZones,
  calculateDistanceScore,
  calculateVulnerabilityScore,
  calculateKrbZoneScore,
  formatDistance,
  rankResidents,
} = require("../api/service/priorityScoringService");

test("calculateDistanceScore decays smoothly with Haversine distance", () => {
  assert.equal(calculateDistanceScore(0), 50);
  assert.equal(calculateDistanceScore(10), 25);
  assert.equal(calculateDistanceScore(20), 0);
  assert.equal(calculateDistanceScore(35), 0);
});

test("calculateVulnerabilityScore sums unique weights case-insensitively", () => {
  assert.equal(calculateVulnerabilityScore(["Lansia", "Kursi Roda"]), 50);
  assert.equal(calculateVulnerabilityScore(["Ibu Hamil", "Tandu"]), 50);
  assert.equal(calculateVulnerabilityScore(["Disabilitas", "disabilitas", "Tandu"]), 55);
  assert.equal(calculateVulnerabilityScore([]), 0);
});

test("extractMyLocationZones preserves volcano_advisory (indga: 0) remark verbatim without converting to KRB", () => {
  const advisoryOnly = extractMyLocationZones({
    volcano: null,
    volcano_advisory: {
      indga: 0,
      remark: "Area di luar KRB resmi namun tetap mewaspadai hujan abu tipis.",
    },
  });

  assert.equal(advisoryOnly.krbZone, null);
  assert.deepEqual(advisoryOnly.volcanoAdvisory, {
    indga: 0,
    remark: "Area di luar KRB resmi namun tetap mewaspadai hujan abu tipis.",
  });
  assert.equal(calculateKrbZoneScore(advisoryOnly.krbZone), 0);

  const officialKrb = extractMyLocationZones({
    volcano: { namobj: "RAUNG", indga: 3 },
    volcano_advisory: null,
  });
  assert.equal(officialKrb.krbZone, "KRB III");
  assert.equal(officialKrb.volcanoAdvisory, null);
  assert.equal(calculateKrbZoneScore(officialKrb.krbZone), 20);
});

test("formatDistance formats meters below 1 km and kilometers with Indonesian decimal comma", () => {
  assert.equal(formatDistance(320), "320 m");
  assert.equal(formatDistance(1450), "1,5 km");
});

test("rankResidents orders #1, #2, #3 by score and puts done evacuees after active queue", () => {
  const ranked = rankResidents(
    [
      {
        id: 10,
        name: "Sudah Dievakuasi",
        lat: -8.126,
        lng: 114.042,
        tags: ["Lansia", "Tandu"],
        krbZone: "KRB III",
        status: "done",
      },
      {
        id: 3,
        name: "Pak Karno",
        lat: -8.166,
        lng: 114.014,
        tags: ["Disabilitas"],
        krbZone: "KRB I",
        status: "pending",
      },
      {
        id: 2,
        name: "Ibu Rina",
        lat: -8.156,
        lng: 114.02,
        tags: ["Ibu Hamil"],
        krbZone: "KRB II",
        status: "in_progress",
      },
      {
        id: 1,
        name: "Mbah Suyati",
        lat: -8.151,
        lng: 114.025,
        tags: ["Lansia", "Kursi Roda"],
        krbZone: "KRB III",
        status: "pending",
      },
    ],
    DEFAULT_HAZARD_CENTER,
  );

  assert.deepEqual(
    ranked.map((r) => [r.priority, r.name]),
    [
      [1, "Mbah Suyati"],
      [2, "Ibu Rina"],
      [3, "Pak Karno"],
      [4, "Sudah Dievakuasi"],
    ],
  );
  assert.ok(ranked[0].priorityScore > ranked[1].priorityScore);
  assert.ok(ranked[1].priorityScore > ranked[2].priorityScore);
});
