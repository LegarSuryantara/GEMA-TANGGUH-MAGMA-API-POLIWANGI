# GEMA-TANGGUH — Backend

Backend untuk MAGMA API Hackathon 2026: agregator API MAGMA Indonesia (PVMBG) dan operasi kesiapsiagaan Destana.

> **GEMA-TANGGUH bukan kanal peringatan resmi PVMBG.**

Status: server Express dasar (`GET /api/health`), validasi `.env`, dan autentikasi
(`POST /api/auth/register`, `POST /api/auth/login`, middleware `verifyToken` & `requireRole`).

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
