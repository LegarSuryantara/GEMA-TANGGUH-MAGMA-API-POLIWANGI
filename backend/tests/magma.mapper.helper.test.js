const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  levelLabel,
  mapVolcanoList,
  mapVolcanoReports,
  mapEruption,
  mapEarthquakes,
  mapGroundMovements,
} = require("../api/helpers/magma.mapper.helper");
const { MagmaError } = require("../api/service/magma.token.service");

const fixture = (name) => structuredClone(require(`../api/fixtures/magma/${name}.json`));
const isFormatError = (err) => err instanceof MagmaError && err.status === 502;

test("mapVolcanoList keeps ga_status and the official label", () => {
  const lew = mapVolcanoList(fixture("v2_volcano_list")).find((v) => v.code === "LEW");

  assert.deepEqual(lew, {
    code: "LEW",
    name: "Ili Lewotolok",
    level: 2,
    levelLabel: "Level II (Waspada)",
    levelSince: "2026-07-14",
    latitude: -8.272,
    longitude: 123.505,
    elevationM: 1423,
    province: "Nusa Tenggara Timur",
    regency: "Larantuka",
    hasVona: true,
  });
});

test("mapVolcanoList sorts by level then name", () => {
  const volcanoes = mapVolcanoList(fixture("v2_volcano_list"));

  assert.deepEqual(
    volcanoes.slice(0, 4).map((v) => v.code),
    ["KRA", "LWK", "MER", "SMR"],
  );
  assert.equal(volcanoes.at(-1).level, 1);
});

test("levelLabel returns null outside 1 to 4", () => {
  for (const value of [0, 5, null, undefined, "3", 2.5]) {
    assert.equal(levelLabel(value), null);
  }
  assert.equal(levelLabel(4), "Level IV (Awas)");
});

test("LEVEL_LABELS match the MAGMA status text", () => {
  const levels = fixture("v2_home_esdm").gunung_api.original;

  assert.deepEqual(
    levels.map((l) => l.level).sort(),
    [1, 2, 3, 4],
  );
  for (const { level, status } of levels) {
    assert.equal(levelLabel(level), status);
  }
});

test("mapVolcanoList rejects an empty or non-array payload", () => {
  for (const raw of [[], {}, null, "x"]) {
    assert.throws(() => mapVolcanoList(raw), isFormatError);
  }
});

test("mapVolcanoList keeps an unknown level without guessing a label", () => {
  const raw = fixture("v2_volcano_list");
  raw[0].ga_status = 7;

  const item = mapVolcanoList(raw).find((v) => v.code === raw[0].ga_code);

  assert.equal(item.level, 7);
  assert.equal(item.levelLabel, null);
});

test("mapVolcanoReports keeps the recommendation verbatim", () => {
  const raw = fixture("v2_volcano_var");
  const reports = mapVolcanoReports(raw);

  assert.deepEqual(reports.LEW, {
    noticeNumber: raw[0].laporan_terakhir.noticenumber,
    date: raw[0].laporan_terakhir.tanggal,
    recommendation: raw[0].laporan_terakhir.rekomendasi,
  });
  assert.equal(Object.keys(reports).length, raw.length);
});

test("mapVolcanoReports rejects a non-array payload", () => {
  assert.throws(() => mapVolcanoReports({}), isFormatError);
});

test("mapVolcanoReports rejects an empty list", () => {
  assert.throws(() => mapVolcanoReports([]), isFormatError);
});

test("mapEruption maps the latest VEN", () => {
  assert.deepEqual(mapEruption(fixture("v2_volcano_ven_latest")), {
    id: "1ab9e0cb-575f-490c-b082-2aa1954d4554",
    volcanoCode: "SMR",
    volcanoName: "Semeru",
    occurredAt: "2026-12-05T05:39:00Z",
    levelLabel: "Level III (Siaga)",
  });
});

test("mapEruption rejects a payload without an eruption", () => {
  for (const raw of [{ success: true, data: null }, {}, null]) {
    assert.throws(() => mapEruption(raw), isFormatError);
  }
});

test("mapEarthquakes builds occurredAt with the WIB offset", () => {
  const [first] = mapEarthquakes(fixture("v2_earthquake-tsunami"));

  assert.deepEqual(first, {
    id: "425e2970-1de8-4678-aeaa-f272f1b3d69d",
    title: "ANALISIS GEOLOGI KEJADIAN GEMPA BUMI DI 169 KM BARATLAUT TANIMBAR TANGGAL 2 November 2026",
    occurredAt: "2026-11-02T07:53:11+07:00",
    magnitude: 5.5,
    depthKm: 130,
    latitude: -7.08,
    longitude: 130.07,
    location: "TANIMBAR",
    nearestCity: "169 km BaratLaut TANIMBAR",
    intensity: null,
    tsunamiPotential: false,
    url: "https://magma.esdm.go.id/earthquake/event-study/425e2970-1de8-4678-aeaa-f272f1b3d69d/detail",
  });
});

test("unknown time zone gives null occurredAt", () => {
  const raw = fixture("v2_earthquake-tsunami");
  raw.data[0].time_zone = "UTC+5";
  raw.data[1].time_zone = "WITA";

  const [first, second] = mapEarthquakes(raw);

  assert.equal(first.occurredAt, null);
  assert.equal(second.occurredAt, `${raw.data[1].local_datetime.replace(" ", "T")}+08:00`);
});

test("mapGroundMovements maps the first report", () => {
  const [first] = mapGroundMovements(fixture("v2_ground-movement"));

  assert.deepEqual(first, {
    id: "65e862d6-9f63-4bca-9e76-f2088a01c3dc",
    title: "Laporan Pemeriksaan Lahan Relokasi  di Kecamatan Batahan, Kabupaten Mandailing Natal,  Provinsi Sumatera Utara",
    occurredAt: "2026-11-25T12:21:00+07:00",
    latitude: 0.347016,
    longitude: 99.196242,
    province: "SUMATERA UTARA",
    regency: "KABUPATEN MANDAILING NATAL",
    district: "BATAHAN",
    village: "BATAHAN III",
    url: "https://magma.esdm.go.id/landslide/investigation/65e862d6-9f63-4bca-9e76-f2088a01c3dc/detail",
  });
});

test("mappers reject a payload without data", () => {
  for (const map of [mapEarthquakes, mapGroundMovements]) {
    assert.throws(() => map({}), isFormatError);
    assert.throws(() => map(null), isFormatError);
  }
});

test("mappers reject an empty data page", () => {
  for (const map of [mapEarthquakes, mapGroundMovements]) {
    assert.throws(() => map({ data: [] }), isFormatError);
  }
});

test("mapped items keep the PVMBG time", () => {
  for (const v of mapVolcanoList(fixture("v2_volcano_list"))) assert.ok("levelSince" in v);
  for (const r of Object.values(mapVolcanoReports(fixture("v2_volcano_var")))) assert.ok(r.date);
  for (const e of mapEarthquakes(fixture("v2_earthquake-tsunami"))) assert.ok(e.occurredAt);
  for (const g of mapGroundMovements(fixture("v2_ground-movement"))) assert.ok(g.occurredAt);
  assert.ok(mapEruption(fixture("v2_volcano_ven_latest")).occurredAt);
});

test("mapVolcanoList rejects a level that is not a whole number", () => {
  for (const bad of ["3", 2.5, "Level III"]) {
    const raw = fixture("v2_volcano_list");
    raw[5].ga_status = bad;
    assert.throws(() => mapVolcanoList(raw), isFormatError);
  }
});
