const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  distanceKm,
  normalizeVolcanoName,
  selectRecipients,
  buildMessage,
  SOURCE_LINE,
} = require("../api/helpers/notification.helper");

const RADIUS = { earthquake: 100, tsunami: 300, groundMovement: 25 };
const DETECTED_AT = new Date("2026-12-11T03:00:00Z");

const sub = (id, overrides = {}) => ({
  id,
  lat: -7.54,
  lng: 110.45,
  volcano_krb: null,
  volcano_krb_level: null,
  in_tsunami_zone: false,
  ...overrides,
});

const levelEvent = (overrides = {}) => ({
  id: 1,
  type: "LEVEL_CHANGED",
  volcano_code: "MER",
  level_from: 2,
  level_to: 3,
  tsunami_potential: false,
  title: "Merapi: Level II (Waspada) → Level III (Siaga)",
  occurred_at: DETECTED_AT,
  detected_at: DETECTED_AT,
  payload: { code: "MER", name: "Merapi", level: 3 },
  ...overrides,
});

const quakeEvent = (overrides = {}) => ({
  id: 2,
  type: "NEW_EARTHQUAKE",
  tsunami_potential: false,
  title: "ANALISIS GEOLOGI KEJADIAN GEMPA BUMI DI TANIMBAR",
  occurred_at: DETECTED_AT,
  detected_at: DETECTED_AT,
  payload: { id: "q1", magnitude: 5.5, latitude: -7.08, longitude: 130.07, title: "ANALISIS GEOLOGI KEJADIAN GEMPA BUMI DI TANIMBAR" },
  ...overrides,
});

const ids = (recipients) => recipients.map((r) => r.subscription.id);

test("distanceKm between Merapi and Yogyakarta is about 29 km", () => {
  const d = distanceKm({ lat: -7.54, lng: 110.446 }, { lat: -7.797, lng: 110.37 });
  assert.ok(d > 27 && d < 31, `got ${d}`);
  assert.equal(distanceKm({ lat: -7.54, lng: 110.446 }, { lat: -7.54, lng: 110.446 }), 0);
});

test("volcano names match across formats", () => {
  assert.equal(normalizeVolcanoName("LEWOTOBI LAKI-LAKI"), normalizeVolcanoName("Lewotobi Laki-laki"));
  assert.equal(normalizeVolcanoName("G. Merapi"), normalizeVolcanoName("MERAPI"));
  assert.equal(normalizeVolcanoName("Gunung Semeru"), normalizeVolcanoName("SEMERU"));
  assert.notEqual(normalizeVolcanoName("LEWOTOBI PEREMPUAN"), normalizeVolcanoName("Lewotobi Laki-laki"));
  assert.equal(normalizeVolcanoName("Gamalama"), "GAMALAMA");
});

test("a level change reaches only subscribers in that volcano KRB", () => {
  const subs = [
    sub(1, { volcano_krb: "MERAPI", volcano_krb_level: 3 }),
    sub(2, { volcano_krb: "MERBABU" }),
    sub(3, { volcano_krb: null }),
  ];

  const recipients = selectRecipients(levelEvent(), subs, RADIUS);

  assert.deepEqual(ids(recipients), [1]);
  assert.equal(recipients[0].reason, "krb");
  assert.equal(recipients[0].distanceKm, null);
});

test("a similar volcano name does not match the KRB", () => {
  const event = levelEvent({ payload: { code: "LWK", name: "Lewotobi Laki-laki", level: 3 } });
  const subs = [sub(1, { volcano_krb: "LEWOTOBI PEREMPUAN" }), sub(2, { volcano_krb: "LEWOTOBI LAKI-LAKI" })];

  assert.deepEqual(ids(selectRecipients(event, subs, RADIUS)), [2]);
});

test("an eruption reaches subscribers in that volcano KRB", () => {
  const event = {
    id: 3,
    type: "NEW_ERUPTION",
    volcano_code: "SMR",
    tsunami_potential: false,
    title: null,
    occurred_at: DETECTED_AT,
    detected_at: DETECTED_AT,
    payload: { id: "v1", volcanoCode: "SMR", volcanoName: "Semeru", levelLabel: "Level III (Siaga)" },
  };
  const subs = [sub(1, { volcano_krb: "SEMERU" }), sub(2, { volcano_krb: "MERAPI" })];

  assert.deepEqual(ids(selectRecipients(event, subs, RADIUS)), [1]);
});

test("an earthquake reaches subscribers within the radius, not beyond", () => {
  // Pusat gempa -7.08, 130.07. ±0.5° lintang ≈ 56 km; ±1.5° ≈ 167 km.
  const subs = [sub(1, { lat: -7.58, lng: 130.07 }), sub(2, { lat: -8.58, lng: 130.07 })];

  const recipients = selectRecipients(quakeEvent(), subs, RADIUS);

  assert.deepEqual(ids(recipients), [1]);
  assert.equal(recipients[0].reason, "distance");
  assert.ok(Math.abs(recipients[0].distanceKm - 55.6) < 1);
});

test("a tsunami-potential earthquake also reaches tsunami-zone subscribers within 300 km", () => {
  const event = quakeEvent({ tsunami_potential: true });
  const subs = [
    sub(1, { lat: -8.58, lng: 130.07, in_tsunami_zone: true }), // ±167 km, zona tsunami
    sub(2, { lat: -8.58, lng: 130.07, in_tsunami_zone: false }), // ±167 km, bukan zona tsunami
    sub(3, { lat: -10.23, lng: 130.07, in_tsunami_zone: true }), // ±350 km
  ];

  const recipients = selectRecipients(event, subs, RADIUS);

  assert.deepEqual(ids(recipients), [1]);
  assert.equal(recipients[0].reason, "tsunami");
});

test("a ground movement report uses the 25 km radius", () => {
  const event = {
    id: 4,
    type: "NEW_GROUND_MOVEMENT",
    tsunami_potential: false,
    title: "Laporan Gerakan Tanah di Batahan",
    occurred_at: DETECTED_AT,
    detected_at: DETECTED_AT,
    payload: { id: "g1", latitude: 0.347, longitude: 99.196, title: "Laporan Gerakan Tanah di Batahan" },
  };
  const subs = [sub(1, { lat: 0.5, lng: 99.2 }), sub(2, { lat: 0.6, lng: 99.2 })]; // ±17 km dan ±28 km

  assert.deepEqual(ids(selectRecipients(event, subs, RADIUS)), [1]);
});

test("an earthquake without coordinates reaches nobody", () => {
  const event = quakeEvent({ payload: { id: "q1", magnitude: 5.5, latitude: null, longitude: null } });

  assert.deepEqual(selectRecipients(event, [sub(1, { lat: -7.08, lng: 130.07 })], RADIUS), []);
});

test("a VONA event reaches nobody", () => {
  assert.deepEqual(selectRecipients({ ...levelEvent(), type: "NEW_VONA" }, [sub(1, { volcano_krb: "MERAPI" })], RADIUS), []);
});

test("level message copies the official labels and ends with the source line", () => {
  const recipient = { subscription: sub(1, { volcano_krb: "MERAPI" }), distanceKm: null, reason: "krb" };

  const rise = buildMessage(levelEvent(), recipient);
  assert.equal(rise.title, "Merapi: Level II (Waspada) → Level III (Siaga)");
  assert.match(rise.body, /Kawasan Rawan Bencana G\. Merapi/);
  assert.ok(rise.body.endsWith(SOURCE_LINE));
  assert.equal(SOURCE_LINE, "Sumber: MAGMA Indonesia, PVMBG. Bukan kanal peringatan resmi PVMBG.");
  assert.equal(rise.urgency, "high");
  assert.deepEqual(rise.payload, {
    title: rise.title,
    body: rise.body,
    url: "/",
    type: "LEVEL_CHANGED",
    eventId: 1,
    source: "MAGMA Indonesia, PVMBG",
    issuedAt: DETECTED_AT.toISOString(),
    detectedAt: DETECTED_AT.toISOString(),
  });

  const fall = buildMessage(levelEvent({ level_from: 3, level_to: 2 }), recipient);
  assert.equal(fall.urgency, "normal");
});

test("eruption message names the volcano and the official level", () => {
  const event = {
    id: 3,
    type: "NEW_ERUPTION",
    tsunami_potential: false,
    title: null,
    occurred_at: DETECTED_AT,
    detected_at: DETECTED_AT,
    payload: { volcanoName: "Semeru", levelLabel: "Level III (Siaga)" },
  };

  const message = buildMessage(event, { subscription: sub(1), distanceKm: null, reason: "krb" });

  assert.equal(message.title, "Erupsi G. Semeru");
  assert.match(message.body, /Level III \(Siaga\)/);
  assert.ok(message.body.endsWith(SOURCE_LINE));
  assert.equal(message.urgency, "high");
});

test("earthquake message states magnitude and rounded distance", () => {
  const recipient = { subscription: sub(1), distanceKm: 42.3, reason: "distance" };

  const plain = buildMessage(quakeEvent(), recipient);
  assert.equal(plain.title, "Gempa M5,5 — ±42 km dari lokasi Anda");
  assert.match(plain.body, /ANALISIS GEOLOGI KEJADIAN GEMPA BUMI DI TANIMBAR/);
  assert.doesNotMatch(plain.body, /tsunami/i);
  assert.equal(plain.urgency, "normal");

  const tsunami = buildMessage(quakeEvent({ tsunami_potential: true }), recipient);
  assert.match(tsunami.body, /Kajian PVMBG: berpotensi tsunami/);
  assert.ok(tsunami.body.endsWith(SOURCE_LINE));
  assert.equal(tsunami.urgency, "high");
});

test("ground movement message states the distance and the report title", () => {
  const event = {
    id: 4,
    type: "NEW_GROUND_MOVEMENT",
    tsunami_potential: false,
    title: "Laporan Gerakan Tanah di Batahan",
    occurred_at: null,
    detected_at: DETECTED_AT,
    payload: { title: "Laporan Gerakan Tanah di Batahan" },
  };

  const message = buildMessage(event, { subscription: sub(1), distanceKm: 0.4, reason: "distance" });

  assert.equal(message.title, "Laporan gerakan tanah ±1 km dari lokasi Anda");
  assert.match(message.body, /Laporan Gerakan Tanah di Batahan/);
  assert.equal(message.urgency, "normal");
  assert.equal(message.payload.issuedAt, null);
  assert.equal(message.payload.detectedAt, DETECTED_AT.toISOString());
});

test("a level change carries the PVMBG level date, not our detection time", () => {
  const event = levelEvent({ occurred_at: null, payload: { code: "MER", name: "Merapi", level: 3, levelSince: "2026-12-10" } });

  const message = buildMessage(event, { subscription: sub(1), distanceKm: null, reason: "krb" });

  assert.equal(message.payload.issuedAt, "2026-12-10");
  assert.equal(message.payload.detectedAt, DETECTED_AT.toISOString());
});
