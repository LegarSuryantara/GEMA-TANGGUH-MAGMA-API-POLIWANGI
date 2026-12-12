const { test, before, beforeEach, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const sharp = require("sharp");
const { createApp } = require("../app");
const { createUser } = require("../api/database/user.database");
const { signSession } = require("../api/controller/auth.controller");
const { setupTestDb, truncateTables } = require("./helpers/test.db");
const { testConfig, startServer } = require("./helpers/test.app");

let db;
let server;
let api;
let config;
let tempUploadDir;

before(async () => {
  tempUploadDir = await fs.mkdtemp(path.join(os.tmpdir(), "gema-uploads-test-"));
  config = testConfig({ NODE_ENV: "test", APP_UPLOAD_DIR: tempUploadDir });
  db = await setupTestDb();
  ({ server, baseUrl: api } = await startServer(createApp(config, db)));
});

beforeEach(() => truncateTables(db));

after(async () => {
  server.close();
  await db.destroy();
  await fs.rm(tempUploadDir, { recursive: true, force: true }).catch(() => {});
});

async function makeSession(role, isVerified = true, suffix = Math.random().toString(36).slice(2, 7)) {
  const user = await createUser(db, {
    name: `User ${role}`,
    email: `${role}-${suffix}@desa.id`,
    password_hash: "x",
    role,
    is_verified: isVerified,
  });
  return { user, token: signSession(config, user).token };
}

function authJson(token, extra = {}) {
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };
}

test("unauthenticated report upload is rejected with 401 (Bab 7.1)", async () => {
  const res = await fetch(`${api}/api/reports`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type: "Retakan Tanah", location: "Dusun Krajan", coord: "-8.1612, 114.0184" }),
  });
  assert.equal(res.status, 401);
});

test("unverified relawan is blocked from vulnerable residents until verified by verified relawan", async () => {
  const unverified = await makeSession("relawan", false, "baru");
  const verified = await makeSession("relawan", true, "senior");

  const blocked = await fetch(`${api}/api/residents`, {
    headers: { Authorization: `Bearer ${unverified.token}` },
  });
  assert.equal(blocked.status, 403);

  const approve = await fetch(`${api}/api/auth/volunteers/${unverified.user.id}/verify`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${verified.token}` },
  });
  assert.equal(approve.status, 200);

  const allowed = await fetch(`${api}/api/residents`, {
    headers: { Authorization: `Bearer ${unverified.token}` },
  });
  assert.equal(allowed.status, 200);
});

test("vulnerable residents are encrypted at rest, ranked by priority, and update shelter occupancy", async () => {
  const relawan = await makeSession("relawan", true);

  const shelterRes = await fetch(`${api}/api/shelters`, {
    method: "POST",
    headers: authJson(relawan.token),
    body: JSON.stringify({ name: "Balai Desa", capacity: 50, occupied: 10, status: "Aktif", lat: -8.158, lng: 114.021 }),
  });
  assert.equal(shelterRes.status, 201);
  const { shelter } = await shelterRes.json();

  const r1 = await fetch(`${api}/api/residents`, {
    method: "POST",
    headers: authJson(relawan.token),
    body: JSON.stringify({
      name: "Pak Karno",
      address: "RT 04",
      krbZone: "Zona KRB I (PVMBG)",
      tags: ["Disabilitas"],
      lat: -8.175,
      lng: 114.01,
      shelterId: shelter.id,
    }),
  });
  assert.equal(r1.status, 201);

  const r2 = await fetch(`${api}/api/residents`, {
    method: "POST",
    headers: authJson(relawan.token),
    body: JSON.stringify({
      name: "Mbah Suyati",
      address: "RT 01",
      krbZone: "Zona KRB III (PVMBG)",
      tags: ["Lansia", "Kursi Roda", "Tandu"],
      lat: -8.132,
      lng: 114.038,
      shelterId: shelter.id,
    }),
  });
  assert.equal(r2.status, 201);
  const { resident: suyati } = await r2.json();

  // Pastikan nama & alamat di DB terenkripsi (bukan plaintext).
  const rawRow = await db("vulnerable_residents").where({ id: suyati.id }).first();
  assert.ok(rawRow.name_enc.startsWith("enc:"));
  assert.ok(!rawRow.name_enc.includes("Suyati"));

  // Mbah Suyati harus prioritas #1.
  const listRes = await fetch(`${api}/api/residents`, {
    headers: { Authorization: `Bearer ${relawan.token}` },
  });
  const { items } = await listRes.json();
  assert.equal(items[0].name, "Mbah Suyati");
  assert.equal(items[0].priority, 1);

  // Transisi ke done otomatis menambah occupied posko dari 10 → 11.
  const doneRes = await fetch(`${api}/api/residents/${suyati.id}/status`, {
    method: "PATCH",
    headers: authJson(relawan.token),
    body: JSON.stringify({ status: "done" }),
  });
  assert.equal(doneRes.status, 200);
  const doneBody = await doneRes.json();
  assert.equal(doneBody.resident.status, "done");
  assert.equal(doneBody.shelter.occupied, 11);

  // Ringkasan KPI Dasbor.
  const kpiRes = await fetch(`${api}/api/dasbor/summary`, {
    headers: { Authorization: `Bearer ${relawan.token}` },
  });
  assert.equal(kpiRes.status, 200);
  const kpi = await kpiRes.json();
  assert.equal(kpi.totalResidents, 2);
  assert.equal(kpi.evacuatedResidents, 1);
  assert.equal(kpi.totalShelterOccupied, 11);
});

test("photo upload validates MIME, rejects spoofed/oversized files, and serves real images safely", async () => {
  const warga = await makeSession("warga", true);
  const relawan = await makeSession("relawan", true);

  // 1. File bukan gambar ditolak 400.
  const badMimeForm = new FormData();
  badMimeForm.set("type", "Hujan Abu");
  badMimeForm.set("location", "Dusun Krajan");
  badMimeForm.set("coord", "-8.1612, 114.0184");
  badMimeForm.set("photo", new Blob(["<script>alert(1)</script>"], { type: "text/html" }), "evil.html");
  const badMimeRes = await fetch(`${api}/api/reports`, {
    method: "POST",
    headers: { Authorization: `Bearer ${warga.token}` },
    body: badMimeForm,
  });
  assert.equal(badMimeRes.status, 400);

  // 2. File ekstensi/MIME palsu (image/jpeg tetapi bukan piksel JPEG asli) ditolak sharp dengan 400.
  const spoofForm = new FormData();
  spoofForm.set("type", "Hujan Abu");
  spoofForm.set("location", "Dusun Krajan");
  spoofForm.set("coord", "-8.1612, 114.0184");
  spoofForm.set("photo", new Blob(["bukan-jpeg-asli"], { type: "image/jpeg" }), "palsu.jpg");
  const spoofRes = await fetch(`${api}/api/reports`, {
    method: "POST",
    headers: { Authorization: `Bearer ${warga.token}` },
    body: spoofForm,
  });
  assert.equal(spoofRes.status, 400);

  // 3. File > 2 MB ditolak 400.
  const bigForm = new FormData();
  bigForm.set("type", "Hujan Abu");
  bigForm.set("location", "Dusun Krajan");
  bigForm.set("coord", "-8.1612, 114.0184");
  bigForm.set("photo", new Blob([Buffer.alloc(2 * 1024 * 1024 + 1024)], { type: "image/png" }), "besar.png");
  const bigRes = await fetch(`${api}/api/reports`, {
    method: "POST",
    headers: { Authorization: `Bearer ${warga.token}` },
    body: bigForm,
  });
  assert.equal(bigRes.status, 400);

  // 4. Foto PNG asli <= 2 MB diterima, awalnya belum tampil di publik sampai diverifikasi relawan.
  const validPng = await sharp({
    create: { width: 32, height: 32, channels: 3, background: { r: 20, g: 150, b: 90 } },
  })
    .png()
    .toBuffer();
  const okForm = new FormData();
  okForm.set("type", "Jalan Longsor / Putus");
  okForm.set("location", "Dusun Krajan");
  okForm.set("coord", "-8.1612, 114.0184");
  okForm.set("photo", new Blob([validPng], { type: "image/png" }), "lapangan.png");

  const okRes = await fetch(`${api}/api/reports`, {
    method: "POST",
    headers: { Authorization: `Bearer ${warga.token}` },
    body: okForm,
  });
  assert.equal(okRes.status, 201);
  const { report } = await okRes.json();
  assert.ok(report.photoUrl.startsWith("/api/reports/photo/"));

  const photoRes = await fetch(`${api}${report.photoUrl}`);
  assert.equal(photoRes.status, 200);
  assert.equal(photoRes.headers.get("x-content-type-options"), "nosniff");

  // Publik belum melihat laporan unverified.
  const pubBefore = await (await fetch(`${api}/api/reports`)).json();
  assert.equal(pubBefore.items.length, 0);

  // Verifikasi oleh relawan → tampil di layer publik dengan atribusi komunitas.
  const verRes = await fetch(`${api}/api/reports/${report.id}/verify`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${relawan.token}` },
  });
  assert.equal(verRes.status, 200);

  const pubAfter = await (await fetch(`${api}/api/reports`)).json();
  assert.equal(pubAfter.layer, "community");
  assert.equal(pubAfter.items.length, 1);
});

test("offline batch sync is idempotent on clientEventId", async () => {
  const warga = await makeSession("warga", true);
  const payload = {
    items: [
      {
        clientEventId: "offline-evt-001",
        type: "Retakan Tanah",
        location: "Dusun Rowo",
        coord: "-8.1725, 114.0098",
      },
      {
        clientEventId: "offline-evt-002",
        type: "Bau Belerang",
        location: "Dusun Sumberarum",
        coord: "-8.1540, 114.0221",
      },
    ],
  };

  const first = await fetch(`${api}/api/reports/sync`, {
    method: "POST",
    headers: authJson(warga.token),
    body: JSON.stringify(payload),
  });
  assert.equal(first.status, 200);
  const firstBody = await first.json();
  assert.equal(firstBody.syncedCount, 2);
  assert.equal(firstBody.duplicateCount, 0);

  // Kirim ulang antrean yang sama → tidak menggandakan baris di database.
  const second = await fetch(`${api}/api/reports/sync`, {
    method: "POST",
    headers: authJson(warga.token),
    body: JSON.stringify(payload),
  });
  assert.equal(second.status, 200);
  const secondBody = await second.json();
  assert.equal(secondBody.syncedCount, 0);
  assert.equal(secondBody.duplicateCount, 2);
});

test("POST /api/residents validates vulnerability categories, aid needs, priority scale, and coordinates", async () => {
  const relawan = await makeSession("relawan", true);

  const missingCat = await fetch(`${api}/api/residents`, {
    method: "POST",
    headers: authJson(relawan.token),
    body: JSON.stringify({
      name: "Budi",
      address: "Krajan",
      tags: ["Kursi Roda"],
    }),
  });
  assert.equal(missingCat.status, 400);

  const badCoord = await fetch(`${api}/api/residents`, {
    method: "POST",
    headers: authJson(relawan.token),
    body: JSON.stringify({
      name: "Budi",
      address: "Krajan",
      vulnerabilityCategories: ["Lansia"],
      aidNeeds: ["Tanpa Alat Bantu"],
      priorityScale: 3,
      coordinate: "bukan-koordinat",
    }),
  });
  assert.equal(badCoord.status, 400);

  const valid = await fetch(`${api}/api/residents`, {
    method: "POST",
    headers: authJson(relawan.token),
    body: JSON.stringify({
      name: "Mbah Darmin",
      address: "Dusun Krajan RT 02",
      vulnerabilityCategories: ["Lansia"],
      aidNeeds: ["Tanpa Alat Bantu"],
      priorityScale: 3,
      coordinate: "-8.1480, 114.0310",
    }),
  });
  assert.equal(valid.status, 201);
  const body = await valid.json();
  assert.equal(body.resident.krbZone, "Zona KRB III (PVMBG)");
  assert.deepEqual(body.resident.tags, ["Lansia", "Tanpa Alat Bantu"]);
});
