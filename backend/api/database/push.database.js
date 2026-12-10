// Query tabel push_subscriptions, push_deliveries, dan kejadian magma_events yang belum dikirim.
// Baris dikembalikan dengan nama kolom DB (snake_case); angka & boolean sudah dikonversi.
const crypto = require("node:crypto");

const SUBSCRIPTIONS = "push_subscriptions";
const DELIVERIES = "push_deliveries";
const EVENTS = "magma_events";

const hashEndpoint = (endpoint) => crypto.createHash("sha256").update(String(endpoint)).digest("hex");
const round2 = (value) => Math.round(Number(value) * 100) / 100;

// Alamat push yang sama (berlangganan ulang, pindah lokasi, atau HP dipakai pengguna lain)
// memperbarui baris yang ada. created_at tetap: kejadian lama tidak dikirim ulang.
async function upsertSubscription(db, row, now = new Date()) {
  const endpointHash = hashEndpoint(row.endpoint);
  const values = {
    user_id: row.user_id,
    endpoint: row.endpoint,
    p256dh: row.p256dh,
    auth: row.auth,
    lat: round2(row.lat),
    lng: round2(row.lng),
    province: row.province ?? null,
    regency: row.regency ?? null,
    volcano_krb: row.volcano_krb ?? null,
    volcano_krb_level: row.volcano_krb_level ?? null,
    in_tsunami_zone: Boolean(row.in_tsunami_zone),
    updated_at: now,
  };
  await db(SUBSCRIPTIONS)
    .insert({ ...values, endpoint_hash: endpointHash, created_at: now })
    .onConflict("endpoint_hash")
    .merge(Object.keys(values));
  const { id } = await db(SUBSCRIPTIONS).where({ endpoint_hash: endpointHash }).first("id");
  return id;
}

const deleteSubscription = (db, { userId, endpoint }) =>
  db(SUBSCRIPTIONS).where({ user_id: userId, endpoint_hash: hashEndpoint(endpoint) }).del();

const deleteSubscriptionById = (db, id) => db(SUBSCRIPTIONS).where({ id }).del();

async function listSubscriptions(db) {
  const rows = await db(SUBSCRIPTIONS).orderBy("id").select();
  return rows.map((row) => ({
    ...row,
    lat: Number(row.lat),
    lng: Number(row.lng),
    in_tsunami_zone: Boolean(row.in_tsunami_zone),
  }));
}

const parseJson = (value) => (typeof value === "string" ? JSON.parse(value) : value);

async function listPendingEvents(db) {
  const rows = await db(EVENTS).whereNull("notified_at").orderBy("id").select();
  return rows.map((row) => ({
    ...row,
    payload: parseJson(row.payload),
    tsunami_potential: Boolean(row.tsunami_potential),
  }));
}

const markEventNotified = (db, eventId, at) => db(EVENTS).where({ id: eventId }).update({ notified_at: at });

async function readDeliveries(db, eventId) {
  const rows = await db(DELIVERIES).where({ event_id: eventId }).select("subscription_id", "status", "attempts");
  return new Map(rows.map((row) => [row.subscription_id, { status: row.status, attempts: row.attempts }]));
}

const saveDelivery = (db, { eventId, subscriptionId, status, attempts, lastStatus = null, at }) =>
  db(DELIVERIES)
    .insert({ event_id: eventId, subscription_id: subscriptionId, status, attempts, last_status: lastStatus, updated_at: at })
    .onConflict(["event_id", "subscription_id"])
    .merge(["status", "attempts", "last_status", "updated_at"]);

module.exports = {
  hashEndpoint,
  upsertSubscription,
  deleteSubscription,
  deleteSubscriptionById,
  listSubscriptions,
  listPendingEvents,
  markEventNotified,
  readDeliveries,
  saveDelivery,
};
