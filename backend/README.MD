# GEMA-TANGGUH — Backend

Backend untuk MAGMA API Hackathon 2026: agregator API MAGMA Indonesia (PVMBG) dan operasi kesiapsiagaan Destana.

> **GEMA-TANGGUH bukan kanal peringatan resmi PVMBG.**

Status: server Express dasar (`GET /api/health`), validasi `.env`, autentikasi
(`POST /api/auth/register`, `POST /api/auth/login`, middleware `verifyToken` & `requireRole`),
token MAGMA, pemantau MAGMA latar belakang, `GET /api/magma/hazards`, dan notifikasi kedekatan bahaya
(`/api/notifications`, Web Push).

## Menjalankan

```powershell
copy .env.example .env      # lalu isi JWT_SECRET & DATABASE_URL
npm install
npx knex migrate:latest
npx knex seed:run           # akun demo (aman diulang)
npm run dev
```

Akun demo (password publik, hanya untuk demo):

| Peran | Email | Kata sandi |
|---|---|---|
| `warga` | `warga@demo.id` | `warga123` |
| `relawan` (sudah terverifikasi) | `relawan@demo.id` | `relawan123` |

`npm test` butuh MySQL yang berjalan: tes memakai database `<nama DB di DATABASE_URL>_test`
(dibuat otomatis bila belum ada) dan mengosongkan tabelnya setiap tes.

## Autentikasi & peran

- Peran: `warga` | `relawan`. Token JWT (HS256) berisi `{ userId, role }`, berlaku `JWT_EXPIRE` detik.
- `verifyToken({ config, db })` — wajib header `Authorization: Bearer <token>`; user dibaca ulang dari DB
  lalu disimpan di `req.user`. 401 bila token tidak ada/tidak valid/kedaluwarsa atau user sudah dihapus.
- `requireRole("relawan")` — dipasang setelah `verifyToken`; 403 bila peran tidak cocok.
  ⚠️ Siapa pun bisa mendaftar sebagai relawan, dan `requireRole` **tidak** mengecek `isVerified`.
  Endpoint data kelompok rentan wajib memakai middleware verifikasi relawan (tugas berikutnya), bukan `requireRole` saja.
- Validasi password: 8–128 karakter, tetapi bcrypt hanya memakai 72 byte pertama.

```js
router.get("/antrean", verifyToken(deps), requireRole("relawan"), handler);
```

## Data bahaya MAGMA

- **Pemantau latar belakang** (`api/service/magma.poller.service.js`) berjalan 24 jam di proses server
  (`npm run dev` / `npm start`), walau tidak ada pengunjung. Hasilnya di tabel `magma_cache`.

  | Sumber | Endpoint MAGMA | Interval |
  |---|---|---|
  | `eruption` | `/api/v2/volcano/ven/latest` | 1 menit |
  | `volcano-list` | `/api/v2/volcano/list` | 5 menit |
  | `volcano-var` | `/api/v2/volcano/var` | 60 menit |
  | `earthquake` | `/api/v2/earthquake-tsunami` | 15 menit |
  | `ground-movement` | `/api/v2/ground-movement` | 30 menit |

  Total ±1.900 panggilan/hari dari kuota 5.000. Restart melanjutkan dari `fetched_at` di DB.
  MAGMA gagal → data lama tetap disajikan (`stale` menyusul setelah 3 × interval).
- **`GET /api/magma/hazards`** (publik) hanya membaca cache: kategori `gunung`, `gempa`, `tsunami`,
  `longsor`, masing-masing dengan `fetchedAt`, `stale`, `maxAgeSeconds`, dan waktu terbit PVMBG per item
  (`levelSince`, `report.date`, `occurredAt`). Level disalin apa adanya dari MAGMA. 503 bila belum pernah ada data.
- **Kejadian baru** (level naik/turun, letusan, gempa, gerakan tanah) dicatat di `magma_events`
  sebagai sumber notifikasi berikutnya. Data pertama hanya jadi pembanding (tanpa kejadian).
- `MAGMA_MODE=fixture` membaca `api/fixtures/magma/*.json` (tanpa token, tanpa kuota).

## Notifikasi kedekatan bahaya (Web Push)

Gratis, tanpa akun atau paket berlangganan: kunci VAPID dibuat sendiri dan pesan dikirim lewat layanan
push bawaan browser. "Subscribe" = alamat push dari browser saat warga menekan "Izinkan Notifikasi".

- Aktifkan: `npm run vapid` (sekali) → isi `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` di `.env`;
  public key juga ke `VITE_VAPID_PUBLIC_KEY` frontend. Kosong → endpoint 503, pengirim tidak berjalan.
- `GET /api/notifications/public-key` (publik) · `POST /api/notifications/subscribe` dan
  `DELETE /api/notifications/subscribe` (login). Body subscribe: `PushSubscription` + `location: { lat, lng }`.
  Lokasi dicek sekali ke MAGMA `my-location` (publik, tanpa kuota) untuk zona resmi; koordinat disimpan
  dibulatkan 2 desimal (±1 km). Batas 10 subscribe/jam per pengguna.
- Penerima: level gunung berubah / letusan → warga di **KRB resmi** gunung itu; gempa → dalam
  `NOTIFY_EARTHQUAKE_RADIUS_KM` (100); berpotensi tsunami → juga zona tsunami resmi dalam
  `NOTIFY_TSUNAMI_RADIUS_KM` (300); gerakan tanah → dalam `NOTIFY_GROUND_MOVEMENT_RADIUS_KM` (25).
- Pengirim (`notification.dispatcher.service.js`) berjalan setelah pemantau menulis kejadian baru dan
  setiap menit. Satu alamat menerima satu kejadian sekali; kejadian > 24 jam dan kejadian sebelum warga
  berlangganan tidak dikirim; gagal sementara dicoba maks 3 kali; alamat kedaluwarsa (404/410) dihapus.
- Isi pesan menyalin teks resmi (label level, judul MAGMA), menyebut jarak apa adanya, dan diakhiri
  "Sumber: MAGMA Indonesia, PVMBG. Bukan kanal peringatan resmi PVMBG."

## Deploy: Render (backend) + Aiven (MySQL)

**Aiven** (Create service → MySQL, paket Free): dari halaman *Overview* salin **Service URI**
(`mysql://avnadmin:…@…aivencloud.com:<port>/defaultdb?ssl-mode=REQUIRED`) dan unduh **CA certificate**.
Tabel dibuat oleh migrasi saat backend start (semua tabel punya primary key, syarat Aiven).

**Render** (Web Service, Root Directory `backend`, runtime Node 22 dari `.node-version`):

| Isian | Nilai |
|---|---|
| Build Command | `npm ci` |
| Start Command | `npm run migrate && npm start` |
| Health Check Path | `/api/health` |

Environment (isi di Render, jangan di Git):

| Variabel | Isi |
|---|---|
| `NODE_ENV` | `production` |
| `DATABASE_URL` | Service URI Aiven |
| `DATABASE_SSL_CA` | isi file CA Aiven (seluruh teks `-----BEGIN CERTIFICATE-----` … `END`) |
| `JWT_SECRET` | ≥ 32 karakter acak |
| `APP_CORS_ORIGINS` | URL frontend, mis. `https://gema-tangguh.onrender.com` |
| `MAGMA_MODE`, `MAGMA_BASE_URL` | `fixture` untuk demo tanpa kuota, atau `live` + `MAGMA_APP_ID`, `MAGMA_SECRET_KEY`, `APP_DATA_KEY` |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | opsional, untuk notifikasi |

Jangan isi `APP_PORT`: backend memakai `PORT` dari Render. Jangan pakai
`DATABASE_SSL_REJECT_UNAUTHORIZED=0` bila CA sudah diisi (CA membuat koneksi terverifikasi).

Batas paket gratis Render: layanan tidur setelah ±15 menit tanpa permintaan, jadi pemantau MAGMA dan
pengirim notifikasi ikut berhenti sampai ada permintaan berikutnya; folder `uploads/` (foto laporan)
terhapus setiap deploy/restart.

## Stack

Node.js 22 · Express 5 · MySQL 8 (Knex, tanpa ORM) · JWT · Joi

## Struktur

```text
backend/
├─ app.js                    # entry point (Express + helmet + cors)
├─ knexfile.js               # konfigurasi koneksi DB untuk app & CLI migrasi
├─ .env.example              # template .env (tanpa rahasia)
├─ database/
│  ├─ migrations/            # definisi tabel (1 file per tabel)
│  └─ seeds/                 # data demo
├─ api/
│  ├─ config/                # konfigurasi aplikasi
│  ├─ routes/                # definisi endpoint
│  ├─ controller/            # validasi input + bentuk respons
│  ├─ database/              # query Knex per tabel (model)
│  ├─ service/               # client & poller MAGMA, logika bisnis
│  ├─ middleware/            # koneksi DB, auth, rate limit, upload, error
│  ├─ helpers/               # fungsi bantu
│  └─ fixtures/magma/        # contoh respons API MAGMA (mode pengembangan)
├─ scripts/                  # skrip bantu
├─ tests/                    # tes (node:test)
└─ tiles/                    # peta offline .pmtiles (tidak di-commit)
```

Alur: **routes → controller → service / database → MySQL**. Hanya layanan client MAGMA di `api/service/` yang boleh memanggil API MAGMA.

## Konvensi

- Nama file, fungsi, method, variabel, tabel, dan kolom DB memakai **bahasa Inggris**.
- Path API dan nama field JSON mengikuti kontrak frontend (README frontend bagian 6).
- Pola nama file: `name.routes.js`, `name.controller.js`, `name.database.js`, `name.service.js`, `name.helper.js`, `name.middleware.js`.
- Skema DB hanya diubah lewat migrasi (`npx knex migrate:make <name>`).
- Kredensial MAGMA, token, dan password hanya di `.env` (salin dari `.env.example`). Jangan commit `.env`.
