const { test, before, beforeEach, after } = require("node:test");
const assert = require("node:assert/strict");
const { createApp } = require("../app");
const { setupTestDb, truncateTables } = require("./helpers/test.db");
const { startServer, testConfig } = require("./helpers/test.app");
const { createUser } = require("../api/database/user.database");
const { signSession } = require("../api/controller/auth.controller");

let db;
let server;
let api;
let config;

before(async () => {
  db = await setupTestDb();
  config = testConfig({ APP_DATA_KEY: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef" });
  ({ server, baseUrl: api } = await startServer(createApp(config, db)));
});

beforeEach(() => truncateTables(db));
after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await db.destroy();
});

async function makeSession(role, verified) {
  const user = await createUser(db, {
    name: `${role}-${Math.random().toString(36).slice(2, 6)}`,
    email: `${role}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@desa.id`,
    password_hash: "$2b$10$abcdefghijklmnopqrstuv",
    role,
    is_verified: verified,
  });
  return { user, token: signSession(config, user).token };
}

test("instant 1-click SOS works without form, encrypts PII, allows post-SOS optional details, and enforces relawan RBAC", async () => {
  const warga = await makeSession("warga", true);
  const relawan = await makeSession("relawan", true);

  // Warga darurat bisa kirim SOS 1-klik cukup koordinat GPS tanpa wajib isi form/tag.
  const sent = await fetch(`${api}/api/sos`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ lat: -8.1612, lng: 114.0184 }),
  });
  assert.equal(sent.status, 201);
  const sentBody = await sent.json();
  assert.equal(sentBody.sos.status, "menunggu");
  assert.equal(sentBody.sos.name, "Warga Darurat");
  assert.deepEqual(sentBody.sos.tags, []);
  const clientToken = sentBody.sos.clientToken;
  assert.ok(clientToken);

  // Enkripsi at rest di tabel sos_requests.
  const [rawRow] = await db("sos_requests").where({ id: sentBody.sos.id });
  assert.match(rawRow.name_enc, /^enc:/);

  // Daftar semua SOS diblokir untuk publik dan warga biasa (UU PDP).
  assert.equal((await fetch(`${api}/api/sos`)).status, 401);
  assert.equal(
    (await fetch(`${api}/api/sos`, { headers: { Authorization: `Bearer ${warga.token}` } })).status,
    403,
  );

  // Pengirim boleh melengkapi detail cepat secara opsional setelah SOS terkirim.
  const updated = await fetch(`${api}/api/sos/mine`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      clientToken,
      address: "Dekat Masjid Dusun Krajan",
      peopleCount: "2 Dewasa, 1 Lansia",
      tags: ["Lansia", "Kursi Roda"],
    }),
  });
  assert.equal(updated.status, 200);
  const updatedBody = await updated.json();
  assert.equal(updatedBody.sos.address, "Dekat Masjid Dusun Krajan");
  assert.deepEqual(updatedBody.sos.tags, ["Lansia", "Kursi Roda"]);

  // Relawan terverifikasi melihat SOS & mengubah status ke terverifikasi -> terjemput.
  const listRes = await fetch(`${api}/api/sos`, {
    headers: { Authorization: `Bearer ${relawan.token}` },
  });
  assert.equal(listRes.status, 200);
  const listBody = await listRes.json();
  assert.equal(listBody.items.length, 1);
  assert.equal(listBody.items[0].clientToken, undefined);

  const verifyRes = await fetch(`${api}/api/sos/${sentBody.sos.id}/status`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${relawan.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ status: "terverifikasi" }),
  });
  assert.equal(verifyRes.status, 200);
  assert.equal((await verifyRes.json()).sos.status, "terverifikasi");

  const mineRes = await fetch(`${api}/api/sos/mine`, {
    headers: { "x-sos-token": clientToken },
  });
  assert.equal(mineRes.status, 200);
  assert.equal((await mineRes.json()).sos.status, "terverifikasi");
});
