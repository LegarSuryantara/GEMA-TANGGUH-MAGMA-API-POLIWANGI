# GEMA-TANGGUH — Backend

Backend untuk MAGMA API Hackathon 2026: agregator API MAGMA Indonesia (PVMBG) dan operasi kesiapsiagaan Destana.

> **GEMA-TANGGUH bukan kanal peringatan resmi PVMBG.**

Status: server Express dasar (`GET /api/health`) + validasi konfigurasi `.env`.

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
