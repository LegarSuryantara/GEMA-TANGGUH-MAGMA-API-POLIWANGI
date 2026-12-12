# GEMA-TANGGUH

Aplikasi web progresif (*Progressive Web App* / PWA) pendukung ketangguhan masyarakat desa (Destana) menghadapi bencana geologi berbasis data publik **MAGMA Indonesia (PVMBG)**: frontend React + Vite + Leaflet + Dexie (antrean luring) yang terintegrasi penuh dengan backend API Express 5 + Knex + MySQL 8.

> **Disclaimer Resmi:** **GEMA-TANGGUH bukan merupakan kanal peringatan resmi PVMBG.** Seluruh status dan tingkat aktivitas gunung api serta bahaya geologi ditampilkan **apa adanya** dari sumber resmi **MAGMA Indonesia, PVMBG** tanpa pengubahan, penafsiran ulang, ataupun prakiraan status. Laporan warga disajikan pada layer komunitas yang terpisah tegas dari data resmi PVMBG.

---

## 1. Masalah yang Diselesaikan & Fitur Utama

Saat krisis bencana geologi terjadi di tingkat desa (Destana), warga dan relawan menghadapi tiga kendala kritis: informasi resmi sering tercampur hoaks, koneksi seluler di lereng gunung kerap terputus saat melaporkan hambatan jalur evakuasi, serta evakuasi kelompok rentan (lansia, ibu hamil, penyandang disabilitas) belum terprioritaskan berdasarkan jarak ke zona bahaya.

**Fitur Utama GEMA-TANGGUH:**
- **Pemantauan 4 Kategori Bahaya Resmi MAGMA (`GET /api/magma/hazards`):** Gunung Api (status Level I–IV, rekomendasi VAR, & letusan VEN), Gempa Bumi, Kajian Gempa Berpotensi Tsunami, dan Gerakan Tanah — seluruhnya diambil melalui server backend ber-cache dengan penanda waktu terbit resmi, waktu sinkronisasi cache (`fetchedAt`), dan peringatan otomatis apabila data cache kedaluwarsa (`stale`) atau luring.
- **Peringatan Dini Kedekatan Bahaya via Web Push Gratis (VAPID):** Memeriksa koordinat warga ke endpoint publik MAGMA (`/api/public/geohazard/my-location`) untuk mendeteksi Zona KRB Gunung Api & Zona Tsunami resmi, dipadukan dengan filter jarak Haversine (Gempa 100 km, Tsunami 300 km, Gerakan Tanah 25 km). Koordinat dibulatkan 2 desimal (±1 km) demi pelindungan data pribadi.
- **Laporan Hambatan Lapangan + Antrean Luring Dexie (Offline-First):** Warga terautentikasi dapat melaporkan hambatan jalur evakuasi (*Jalan Longsor/Putus, Bau Belerang, Hujan Abu, Retakan Tanah*) beserta unggahan foto JPEG/PNG maks. 2 MB yang divalidasi ulang dengan `sharp`. Saat luring, laporan tersimpan di IndexedDB (`Dexie`) dengan `clientEventId` unik dan otomatis disinkronkan secara idempoten (`POST /api/reports/sync`) ketika kembali online.
- **Dasbor Relawan & Destana Action Board (RBAC Relawan Terverifikasi):**
  - **Skor Prioritas Evakuasi Dinamis (Haversine + Bobot Kerentanan & KRB):** Mengurutkan otomatis prioritas penjemputan `#1, #2, #3...` bagi warga kelompok rentan (data nama & alamat dienkripsi **AES-256-GCM** di basis data).
  - **Manajemen Okupansi Posko Transaksional:** Mengubah status penjemputan warga (`pending → in_progress → done`) secara otomatis memperbarui keterisian (`occupied/capacity`) titik kumpul evakuasi.
  - **Moderasi Laporan & Verifikasi Relawan Baru:** Hanya laporan yang telah diverifikasi relawan yang ditampilkan pada peta publik warga.

---

## 2. Teknologi yang Digunakan (100% Open Source)

- **Frontend PWA:** React 18, Vite 6, Tailwind CSS 3, Leaflet + OpenStreetMap (ODbL), Dexie (IndexedDB), `vite-plugin-pwa` (Workbox + W3C Web Push).
- **Backend API:** Node.js 20+, Express 5, Knex.js + `mysql2` (MySQL 8.4 / MariaDB 10.4+), Joi, `bcryptjs`, `jsonwebtoken` (HS256), `helmet`, `cors`, `express-rate-limit`, `multer` + `sharp`, `sanitize-html`, `web-push` (RFC 8292 VAPID).

Inventaris lengkap seluruh 533 paket dependensi tersedia pada [lisensi-open-source.csv](./lisensi-open-source.csv) dan komponen utama pada [lisensi-runtime.csv](./lisensi-runtime.csv) (diperbarui melalui `npm run licenses`), serta diringkas pada tabel berikut (**0 komponen proprietary**):

| Komponen & Versi | Lingkup | Lisensi | Sumber / Repositori |
|---|---|---|---|
| `react@18.3.1` | Frontend Runtime | `MIT` | https://github.com/facebook/react |
| `react-dom@18.3.1` | Frontend Runtime | `MIT` | https://github.com/facebook/react |
| `leaflet@1.9.4` | Frontend Runtime | `BSD-2-Clause` | https://github.com/Leaflet/Leaflet |
| `dexie@4.4.7` | Frontend Runtime | `Apache-2.0` | https://github.com/dexie/Dexie.js |
| `lucide-react@0.468.0` | Frontend Runtime | `ISC` | https://github.com/lucide-icons/lucide |
| `zod@4.6.7` | Frontend Runtime | `MIT` | https://github.com/colinhacks/zod |
| `vite@6.4.6` | Frontend Build | `MIT` | https://github.com/vitejs/vite |
| `@vitejs/plugin-react@4.7.0` | Frontend Build | `MIT` | https://github.com/vitejs/vite-plugin-react |
| `vite-plugin-pwa@0.21.2` | Frontend Build (PWA) | `MIT` | https://github.com/vite-pwa/vite-plugin-pwa |
| `tailwindcss@3.4.19` | Frontend Build | `MIT` | https://github.com/tailwindlabs/tailwindcss |
| `postcss@8.5.34` | Frontend Build | `MIT` | https://github.com/postcss/postcss |
| `autoprefixer@10.7.1` | Frontend Build | `MIT` | https://github.com/postcss/autoprefixer |
| `express@5.3.0` | Backend Runtime | `MIT` | https://github.com/expressjs/express |
| `knex@3.3.0` | Backend Runtime | `MIT` | https://github.com/knex/knex |
| `mysql2@3.26.6` | Backend Runtime | `MIT` | https://github.com/sidorares/node-mysql2 |
| `bcryptjs@3.0.3` | Backend Runtime | `BSD-3-Clause` | https://github.com/dcodeIO/bcrypt.js |
| `jsonwebtoken@9.0.3` | Backend Runtime | `MIT` | https://github.com/auth0/node-jsonwebtoken |
| `joi@18.3.2` | Backend Runtime | `BSD-3-Clause` | https://github.com/hapijs/joi |
| `helmet@8.3.1` | Backend Runtime | `MIT` | https://github.com/helmetjs/helmet |
| `cors@2.8.6` | Backend Runtime | `MIT` | https://github.com/expressjs/cors |
| `compression@1.8.2` | Backend Runtime | `MIT` | https://github.com/expressjs/compression |
| `express-rate-limit@8.7.6` | Backend Runtime | `MIT` | https://github.com/express-rate-limit/express-rate-limit |
| `multer@2.5.0` | Backend Runtime | `MIT` | https://github.com/expressjs/multer |
| `sharp@0.35.6` | Backend Runtime | `Apache-2.0` | https://github.com/lovell/sharp |
| `sanitize-html@2.18.2` | Backend Runtime | `MIT` | https://github.com/apostrophecms/apostrophe |
| `web-push@3.6.7` | Backend Runtime | `MPL-2.0` | https://github.com/web-push-libs/web-push |
| `fast-xml-parser@5.12.1` | Backend Runtime | `MIT` | https://github.com/NaturalIntelligence/fast-xml-parser |
| `morgan@1.12.1` | Backend Runtime | `MIT` | https://github.com/expressjs/morgan |
| `dotenv@17.4.2` | Backend Runtime | `BSD-2-Clause` | https://github.com/motdotla/dotenv |
| `mysql@8.4 / mariadb@10.4` | Basis Data | `GPL-2.0` | https://www.mysql.com |
| `openstreetmap-tiles@ODbL` | Layanan Peta | `ODbL-1.0` | https://www.openstreetmap.org/copyright |
| `w3c-web-push-vapid@RFC8292` | Standar Web Push | `W3C / IETF Open Standard` | https://datatracker.ietf.org/doc/html/rfc8292 |

Laporan pemindaian kerentanan dependensi tersedia pada [npm-audit-report.txt](./npm-audit-report.txt), koleksi pengujian Postman pada [GEMA-TANGGUH.postman_collection.json](./GEMA-TANGGUH.postman_collection.json), dan laporan skenario uji E2E pada [LAPORAN_UJI_E2E.md](./LAPORAN_UJI_E2E.md).

---

## 3. Petunjuk Instalasi & Menjalankan Lokal

### Prasyarat
- Node.js 20+ dan npm
- MySQL 8.x atau MariaDB 10.4+ (lokal seperti XAMPP, atau container Docker)

### Langkah 1 — Siapkan Database MySQL
Buat database kosong bernama `gema_tangguh` (atau jalankan via Docker):
```powershell
docker run -d --name gema-db -p 3306:3306 `
  -e MYSQL_DATABASE=gema_tangguh `
  -e MYSQL_USER=gema `
  -e MYSQL_PASSWORD=gema12345 `
  -e MYSQL_RANDOM_ROOT_PASSWORD=yes `
  mysql:8.4
```

### Langkah 2 — Konfigurasi & Jalankan Backend (`http://localhost:8084`)
```powershell
cd backend
copy .env.example .env
npm install
npm run vapid          # salin VAPID_PUBLIC_KEY & VAPID_PRIVATE_KEY ke backend/.env
npm run migrate        # menjalankan 10 migrasi tabel
npm run seed           # mengisi akun demo + data awal posko & kelompok rentan
npm run dev
```

Isi minimal `backend/.env`:
```env
APP_PORT=8084
APP_CORS_ORIGINS=http://localhost:5173
JWT_SECRET=<minimal 32 karakter acak>
DATABASE_URL=mysql://root@127.0.0.1:3306/gema_tangguh
MAGMA_MODE=fixture
MAGMA_BASE_URL=https://vsi.esdm.go.id/data
APP_DATA_KEY=<64 karakter hex: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))">
```
> **Mengaktifkan Data MAGMA Asli (`MAGMA_MODE=live`):** Ubah `MAGMA_MODE=live` di `backend/.env`, lalu isi `MAGMA_APP_ID` dan `MAGMA_SECRET_KEY` resmi dari panitia (jangan pernah menaruhnya di frontend atau meng-commit `.env`). Token Manager backend secara otomatis mematuhi batas login maksimal **1x/jam** dengan menyimpan token terenkripsi dan cooldown di database.

### Langkah 3 — Konfigurasi & Jalankan Frontend (`http://localhost:5173`)
Buka terminal kedua di root repositori:
```powershell
copy .env.example .env
# Pastikan VITE_USE_MOCK=false, VITE_API_BASE_URL=http://localhost:8084,
# dan VITE_VAPID_PUBLIC_KEY sama dengan VAPID_PUBLIC_KEY di backend/.env
npm install
npm run dev
```

---

## 4. Akun Demo

Tersedia setelah menjalankan `npm run seed` di folder `backend` (hanya untuk keperluan demonstrasi):

| Peran | Email | Kata Sandi | Hak Akses |
|---|---|---|---|
| `warga` | `warga@demo.id` | `warga123` | Pantau bahaya MAGMA, langganan Web Push, kirim laporan lapangan & antrean luring |
| `relawan` (terverifikasi) | `relawan@demo.id` | `relawan123` | Akses penuh Dasbor Relawan, kelompok rentan, kelola posko, & verifikasi laporan/relawan |

---

## 5. Daftar Endpoint REST API Backend

| Method | Endpoint | Akses | Keterangan |
|---|---|---|---|
| `GET` | `/api/health` | Publik | Pemeriksaan status server |
| `POST` | `/api/auth/register` | Publik (Rate-limited) | Registrasi pengguna (`warga` / `relawan`) |
| `POST` | `/api/auth/login` | Publik (Rate-limited) | Login pengguna, mengembalikan JWT `HS256` |
| `GET` | `/api/auth/me` | Login (`verifyToken`) | Profil sesi pengguna aktif |
| `GET` | `/api/auth/volunteers/pending` | Relawan Terverifikasi | Daftar pendaftar relawan yang menunggu persetujuan |
| `PATCH` | `/api/auth/volunteers/:id/verify` | Relawan Terverifikasi | Menyetujui akun relawan baru |
| `GET` | `/api/magma/hazards` | Publik | 4 kategori bahaya dari `magma_cache` beserta atribusi & status `stale` |
| `GET` | `/api/notifications/public-key` | Publik | Kunci publik VAPID Web Push |
| `POST` | `/api/notifications/subscribe` | Login (`verifyToken`) | Simpan langganan Web Push & cek zona resmi MAGMA `my-location` |
| `DELETE` | `/api/notifications/subscribe` | Login (`verifyToken`) | Hapus langganan Web Push |
| `GET` | `/api/shelters` | Publik | Daftar titik kumpul / posko evakuasi beserta kapasitas |
| `POST` / `PATCH` | `/api/shelters` / `/:id` | Relawan Terverifikasi | Tambah / perbarui kapasitas & status posko evakuasi |
| `GET` | `/api/dasbor/summary` | Relawan Terverifikasi | Ringkasan KPI Dasbor Relawan (warga rentan, posko, moderasi laporan) |
| `GET` / `POST` | `/api/residents` | Relawan Terverifikasi | Daftar terurut skor prioritas Haversine & tambah warga kelompok rentan |
| `PATCH` | `/api/residents/:id/status` | Relawan Terverifikasi | Transisi status jemput warga & update okupansi posko secara transaksional |
| `GET` | `/api/reports` | Publik / Relawan | Laporan lapangan terverifikasi (atau seluruh laporan bagi relawan) |
| `POST` | `/api/reports` | Login (`verifyToken`) | Kirim laporan lapangan + unggah foto JPEG/PNG <= 2 MB (divalidasi `sharp`) |
| `POST` | `/api/reports/sync` | Login (`verifyToken`) | Sinkronisasi batch antrean luring secara idempoten (`clientEventId`) |
| `PATCH` | `/api/reports/:id/verify` | Relawan Terverifikasi | Verifikasi laporan warga agar tampil di peta publik |

---

## 6. Deployment Produksi HTTPS & Pengujian

- **Docker Compose Satu Perintah (Mode Server / Posko):**
  ```powershell
  docker compose --env-file backend/.env up -d --build
  ```
  Membuka aplikasi di `http://localhost:8080` (Nginx meneruskan `/api/*` ke container `backend`).
- **Cloud HTTPS (Render / Railway + Aiven MySQL):**
  Gunakan blueprint [render.yaml](./render.yaml). Aktifkan `DATABASE_SSL=1` untuk koneksi terenkripsi ke Aiven MySQL, atur `APP_CORS_ORIGINS` ke URL HTTPS frontend, dan isi variabel rahasia (`MAGMA_APP_ID`, `MAGMA_SECRET_KEY`, `JWT_SECRET`, `APP_DATA_KEY`, `VAPID_*`) melalui dashboard environment penyedia cloud.
- **Menjalankan Rangkaian Tes & Audit Keamanan:**
  ```powershell
  cd backend
  npm test                     # 250+ pengujian unit & integrasi (RBAC, enkripsi, MAGMA, upload, sync)
  npm audit                    # audit keamanan dependensi backend
  cd ..
  npm audit --omit=dev         # audit keamanan dependensi runtime frontend
  npm run build                # verifikasi bundle produksi PWA
  ```

---

## 7. Deklarasi Penggunaan Asisten Kecerdasan Artifisial & Atribusi

- **Atribusi Data Resmi:** Seluruh data kebencanaan geologi bersumber dari **MAGMA Indonesia, PVMBG** (`https://magma.esdm.go.id`) — Pusat Vulkanologi dan Mitigasi Bencana Geologi, Badan Geologi, Kementerian ESDM. Peta dasar menggunakan **OpenStreetMap** (`© OpenStreetMap contributors`, lisensi ODbL).
- **Deklarasi Asisten AI (Sesuai Ketentuan Teknis Bab 9):** Dalam pengembangan aplikasi ini, tim memanfaatkan asisten kecerdasan artifisial (**Google Antigravity / Gemini** dan **Claude**) sebagai alat bantu penyusunan struktur kode boilerplate, penulisan pengujian otomatis (`node:test`), peninjauan keamanan validasi input/berkas, serta perapian dokumentasi teknis. Seluruh arsitektur sistem, logika bisnis, kepatuhan aturan atribusi PVMBG, dan pengujian akhir diverifikasi serta dipertanggungjawabkan sepenuhnya oleh anggota tim.
