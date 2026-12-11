# GEMA-TANGGUH

Aplikasi informasi kebencanaan geologi berbasis data publik **MAGMA Indonesia (PVMBG)**: frontend PWA React dan backend API Express + MySQL dalam satu repositori.

> **GEMA-TANGGUH bukan kanal peringatan resmi PVMBG.** Level dan status gunung api ditampilkan apa adanya dari sumber resmi. Data contoh pada repositori ini bukan status resmi terkini.

---

## Status saat ini

- **Frontend** masih berupa prototipe statis: data berasal dari `src/data/` dan state lokal React. Belum ada pemanggilan API ke backend, dan variabel `VITE_*` belum dibaca kode.
- **Backend** sudah berjalan dengan autentikasi JWT, cache/pemantau MAGMA, dan notifikasi Web Push.
- **Integrasi frontend → backend belum tersedia.** Jalankan keduanya sebagai dua aplikasi terpisah.

---

## Fitur

**Frontend**

- Beranda warga: tab gunung api, gempa, tsunami, gerakan tanah, dan anti-hoaks; peta Leaflet; kartu laporan warga.
- Dasbor relawan: peta shelter, antrean warga, verifikasi laporan, tambah aset/shelter.
- Login/daftar (UI saja, belum terhubung backend).
- PWA: manifest, ikon, dan service worker melalui `vite-plugin-pwa`.

**Backend**

- Autentikasi: register dan login (JWT HS256), middleware verifikasi token dan peran.
- Pemantau MAGMA latar belakang (mode `fixture` atau `live`) dan endpoint `GET /api/magma/hazards`.
- Notifikasi kedekatan bahaya melalui Web Push (VAPID).

---

## Prasyarat

- Node.js 20+ (diuji dengan Node 22.14) dan npm.
- MySQL 8 (lokal atau container Docker). Jika belum ada MySQL, gunakan Docker seperti di bawah.
- Docker + Docker Compose (opsional, untuk MySQL/backend).

---

## Struktur repositori

```text
.
├─ src/                      # frontend React
│  ├─ components/            # home, relawan, auth, layout, icons
│  ├─ pages/                 # BerandaWarga, DasborRelawan, Login
│  ├─ state/AppContext.jsx   # state lokal aplikasi
│  ├─ data/                  # data statis prototipe
│  └─ lib/                   # peta, tile, basemap
├─ backend/
│  ├─ app.js                 # entry point Express
│  ├─ api/                   # routes → controller → service/database
│  ├─ database/              # migrasi & seed Knex
│  ├─ tests/                 # tes node:test
│  └─ .env.example           # template konfigurasi backend
├─ docker-compose.yml
├─ vite.config.js
└─ package.json
```

---

## Menjalankan

Nama folder proyek: `GEMA-TANGGUH-MAGMA-API-POLIWANGI`. Buka terminal di direktori induk, lalu masuk ke folder proyek:

```powershell
cd GEMA-TANGGUH-MAGMA-API-POLIWANGI
```

### 1. Siapkan MySQL

Jika belum punya MySQL lokal, jalankan container:

```powershell
docker run -d --name gema-db -p 3306:3306 `
  -e MYSQL_DATABASE=gema_tangguh `
  -e MYSQL_USER=gema `
  -e MYSQL_PASSWORD=gema12345 `
  -e MYSQL_RANDOM_ROOT_PASSWORD=yes `
  mysql:8.4
```

Container yang sudah ada cukup dijalankan ulang: `docker start gema-db`.

### 2. Backend

```powershell
cd backend
copy .env.example .env
```

Isi minimal `backend/.env`:

```env
APP_PORT=8084
APP_CORS_ORIGINS=http://localhost:5173
JWT_SECRET=<minimal 32 karakter acak>
DATABASE_URL=mysql://gema:gema12345@127.0.0.1:3306/gema_tangguh
MAGMA_MODE=fixture
```

Buat `JWT_SECRET`:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Lalu jalankan migrasi, seed, dan server:

```powershell
npm install
npx knex migrate:latest
npx knex seed:run
npm run dev
```

Backend berjalan di `http://localhost:8084`. Verifikasi dengan `curl http://localhost:8084/api/health` → `{"status":"ok"}`.

**Alternatif Docker Compose** (MySQL + backend dalam container):

```powershell
# dari root repositori GEMA-TANGGUH-MAGMA-API-POLIWANGI
copy backend\.env.example backend\.env   # isi JWT_SECRET, DB_PASSWORD, DB_USER, DB_DATABASE, DATABASE_URL
docker compose --env-file backend/.env up -d --build db backend
docker compose exec backend npx knex seed:run
```

Backend tetap tersedia di `http://localhost:8084`. Migrasi dijalankan otomatis oleh container.

> Service `web` pada `docker-compose.yml` belum dapat dibangun karena `deploy/frontend.Dockerfile` belum ada. Jalankan frontend secara native (langkah 3).

### 3. Frontend

```powershell
cd ..    # kembali ke root repositori GEMA-TANGGUH-MAGMA-API-POLIWANGI
npm install
npm run dev
```

Buka `http://localhost:5173`.

Perintah lain:

```powershell
npm run build      # build produksi ke dist/
npm run preview    # pratinjau build produksi
```

---

## Konfigurasi environment

**Backend (`backend/.env`)** — salin dari `backend/.env.example`.

| Variabel | Contoh | Keterangan |
|---|---|---|
| `APP_PORT` | `8084` | Port backend |
| `APP_CORS_ORIGINS` | `http://localhost:5173` | Origin frontend yang diizinkan |
| `JWT_SECRET` | `<acak>` | **Wajib**, minimal 32 karakter |
| `JWT_EXPIRE` | `3600` | Masa berlaku token (detik) |
| `DATABASE_URL` | `mysql://gema:...@127.0.0.1:3306/gema_tangguh` | **Wajib** |
| `MAGMA_MODE` | `fixture` | `fixture` = data contoh tanpa kuota; `live` = API MAGMA asli |
| `MAGMA_APP_ID` / `MAGMA_SECRET_KEY` | | Wajib hanya bila `MAGMA_MODE=live` |
| `APP_DATA_KEY` | 64 karakter hex | Wajib bila `MAGMA_MODE=live` |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` / `VAPID_SUBJECT` | | Opsional; isi ketiganya bersamaan untuk mengaktifkan Web Push |
| `DB_USER` / `DB_PASSWORD` / `DB_DATABASE` | `gema` / `<rahasia>` / `gema_tangguh` | Khusus `docker compose` |

**Frontend (`.env`)** — salin dari `.env.example` bila belum ada. Semua nilai bersifat publik.

| Variabel | Contoh | Keterangan |
|---|---|---|
| `VITE_USE_MOCK` | `true` | Rencana switch mock/backend; **belum dipakai kode saat ini** |
| `VITE_API_BASE_URL` | `http://localhost:8084` | Basis URL backend; **belum dipakai kode saat ini** |
| `VITE_VAPID_PUBLIC_KEY` | | Kunci publik VAPID; **belum dipakai kode saat ini** |

Jangan pernah menaruh App ID, Secret Key, atau token MAGMA di frontend. Rahasia hanya di `backend/.env`.

---

## Akun demo

Tersedia setelah `npx knex seed:run`. Hanya untuk demo/uji API.

| Peran | Email | Kata sandi |
|---|---|---|
| warga | `warga@demo.id` | `warga123` |
| relawan (terverifikasi) | `relawan@demo.id` | `relawan123` |

Contoh uji login:

```powershell
curl -X POST http://localhost:8084/api/auth/login `
  -H "Content-Type: application/json" `
  -d '{"email":"warga@demo.id","password":"warga123"}'
```

---

## Endpoint backend

| Method | Path | Akses | Keterangan |
|---|---|---|---|
| GET | `/api/health` | Publik | Cek status server |
| POST | `/api/auth/register` | Publik | Registrasi pengguna |
| POST | `/api/auth/login` | Publik | Login, mengembalikan JWT |
| GET | `/api/magma/hazards` | Publik | Data bahaya dari cache MAGMA |
| GET | `/api/notifications/public-key` | Publik | Kunci publik VAPID |
| POST | `/api/notifications/subscribe` | Login | Simpan langganan push (maks. 10/jam) |
| DELETE | `/api/notifications/subscribe` | Login | Hapus langganan push |

---

## Tes

Tes backend membutuhkan MySQL yang berjalan dan memakai database `<nama DB>_test`.

```powershell
cd backend
npm test
```

---

## Troubleshooting

- **Port dipakai** — hentikan proses lama, atau jalankan `npm run dev -- --port 5174` untuk frontend.
- **`ECONNREFUSED` ke MySQL** — pastikan container/DB berjalan dan `DATABASE_URL` benar.
- **Konfigurasi `.env` tidak valid** — periksa `JWT_SECRET` (min. 32 karakter) dan `DATABASE_URL`.
- **`docker compose up` gagal** — bangun hanya `db backend`; service `web` belum punya Dockerfile.
- **Peta abu-abu** — tile OpenStreetMap memerlukan internet.
- **Login di frontend tidak memanggil backend** — memang belum terintegrasi; gunakan curl/Postman untuk menguji API.

---

## Atribusi & lisensi

Sumber data: **MAGMA Indonesia, PVMBG**. Untuk penggunaan nyata, patuhi ketentuan lisensi/atribusi data MAGMA/PVMBG serta kanal resmi BMKG/BPBD.

Laporan lisensi dependensi tersedia di `lisensi-open-source.csv` dan `lisensi-runtime.csv`. Proyek ini berstatus `UNLICENSED` (privat).
