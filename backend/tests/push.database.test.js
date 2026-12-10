const { test, before, beforeEach, after } = require("node:test");
const assert = require("node:assert/strict");
const { setupTestDb, truncateTables } = require("./helpers/test.db");
const { createUser } = require("../api/database/user.database");
const { insertEvents } = require("../api/database/magma.database");
const {
  hashEndpoint,
  upsertSubscription,
  deleteSubscription,
  deleteSubscriptionById,
  listSubscriptions,
  listPendingEvents,
  markEventNotified,
  readDeliveries,
  saveDelivery,
} = require("../api/database/push.database");

let db;

before(async () => {
  db = await setupTestDb();
});
beforeEach(() => truncateTables(db));
after(() => db.destroy());

const NOW = new Date("2026-12-11T03:00:00Z");
const ENDPOINT = "https://fcm.googleapis.com/fcm/send/abc-123";

const makeUser = (email) => createUser(db, { name: "Uji", email, password_hash: "x", role: "warga" });

const subscriptionRow = (userId, overrides = {}) => ({
  user_id: userId,
  endpoint: ENDPOINT,
  p256dh: "BPkey",
  auth: "authkey",
  lat: -7.54,
  lng: 110.44,
  province: "JAWA TENGAH",
  regency: "MAGELANG",
  volcano_krb: "MERAPI",
  volcano_krb_level: 3,
  in_tsunami_zone: false,
  ...overrides,
});

const levelEvent = (ref) => ({
  type: "LEVEL_CHANGED",
  ref,
  volcanoCode: "MER",
  levelFrom: 2,
  levelTo: 3,
  tsunamiPotential: false,
  title: "Merapi: Level II (Waspada) → Level III (Siaga)",
  occurredAt: NOW,
  detectedAt: NOW,
  payload: { code: "MER", name: "Merapi", level: 3 },
});

test("hashEndpoint is a 64-character hex digest", () => {
  assert.match(hashEndpoint(ENDPOINT), /^[0-9a-f]{64}$/);
  assert.notEqual(hashEndpoint(ENDPOINT), hashEndpoint(`${ENDPOINT}x`));
});

test("upsertSubscription inserts then updates the same endpoint", async () => {
  const first = await makeUser("a@uji.id");
  const second = await makeUser("b@uji.id");

  const id1 = await upsertSubscription(db, subscriptionRow(first.id), NOW);
  const later = new Date(NOW.getTime() + 60_000);
  const id2 = await upsertSubscription(db, subscriptionRow(second.id, { lat: -8.1, lng: 112.9 }), later);

  assert.equal(id1, id2);
  const rows = await db("push_subscriptions").select();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].user_id, second.id);
  assert.equal(Number(rows[0].lat), -8.1);
  assert.equal(rows[0].created_at.toISOString(), NOW.toISOString());
  assert.equal(rows[0].updated_at.toISOString(), later.toISOString());
});

test("upsertSubscription rounds coordinates to two decimals", async () => {
  const user = await makeUser("a@uji.id");
  await upsertSubscription(db, subscriptionRow(user.id, { lat: -7.541234, lng: 110.446789 }), NOW);

  const [row] = await listSubscriptions(db);
  assert.equal(row.lat, -7.54);
  assert.equal(row.lng, 110.45);
});

test("listSubscriptions returns numbers and booleans", async () => {
  const user = await makeUser("a@uji.id");
  await upsertSubscription(db, subscriptionRow(user.id, { in_tsunami_zone: true }), NOW);

  const [row] = await listSubscriptions(db);
  assert.equal(typeof row.lat, "number");
  assert.equal(typeof row.lng, "number");
  assert.equal(row.in_tsunami_zone, true);
  assert.equal(row.volcano_krb_level, 3);
  assert.equal(row.endpoint, ENDPOINT);
  assert.ok(row.created_at instanceof Date);
});

test("deleteSubscription only deletes the caller's own endpoint", async () => {
  const owner = await makeUser("a@uji.id");
  const other = await makeUser("b@uji.id");
  await upsertSubscription(db, subscriptionRow(owner.id), NOW);

  assert.equal(await deleteSubscription(db, { userId: other.id, endpoint: ENDPOINT }), 0);
  assert.equal((await listSubscriptions(db)).length, 1);
  assert.equal(await deleteSubscription(db, { userId: owner.id, endpoint: ENDPOINT }), 1);
  assert.equal((await listSubscriptions(db)).length, 0);
});

test("deleteSubscriptionById removes one row", async () => {
  const user = await makeUser("a@uji.id");
  const id = await upsertSubscription(db, subscriptionRow(user.id), NOW);

  await deleteSubscriptionById(db, id);
  assert.equal((await listSubscriptions(db)).length, 0);
});

test("deleting a user removes their subscriptions", async () => {
  const user = await makeUser("a@uji.id");
  await upsertSubscription(db, subscriptionRow(user.id), NOW);

  await db("users").where({ id: user.id }).del();
  assert.equal((await listSubscriptions(db)).length, 0);
});

test("listPendingEvents skips notified events and parses the payload", async () => {
  await insertEvents(db, [levelEvent("MER:2->3:a"), levelEvent("MER:2->3:b")]);
  const [first] = await db("magma_events").orderBy("id").select("id");
  await markEventNotified(db, first.id, NOW);

  const pending = await listPendingEvents(db);
  assert.equal(pending.length, 1);
  assert.equal(pending[0].ref, "MER:2->3:b");
  assert.deepEqual(pending[0].payload, { code: "MER", name: "Merapi", level: 3 });
  assert.equal(pending[0].tsunami_potential, false);
  assert.ok(pending[0].detected_at instanceof Date);
});

test("saveDelivery upserts by event and subscription", async () => {
  const user = await makeUser("a@uji.id");
  const subscriptionId = await upsertSubscription(db, subscriptionRow(user.id), NOW);
  await insertEvents(db, [levelEvent("MER:2->3:a")]);
  const [{ id: eventId }] = await db("magma_events").select("id");

  await saveDelivery(db, { eventId, subscriptionId, status: "pending", attempts: 1, lastStatus: 503, at: NOW });
  await saveDelivery(db, { eventId, subscriptionId, status: "sent", attempts: 2, lastStatus: 201, at: NOW });

  assert.equal((await db("push_deliveries").select()).length, 1);
  const deliveries = await readDeliveries(db, eventId);
  assert.deepEqual(deliveries.get(subscriptionId), { status: "sent", attempts: 2 });
});

test("database errors never contain the values being written", async () => {
  const user = await makeUser("a@uji.id");
  const secret = `https://push.example.test/${"rahasia".repeat(3)}`;

  await assert.rejects(
    upsertSubscription(db, subscriptionRow(user.id, { endpoint: secret, province: "P".repeat(200) }), NOW),
    (err) => {
      assert.ok(!err.message.includes("rahasiarahasia"), "message");
      assert.ok(!String(err.stack).includes("rahasiarahasia"), "stack");
      return true;
    },
  );
});
