# GEMA-TANGGUH — Frontend PWA

Frontend **GEMA-TANGGUH** untuk MAGMA API Hackathon 2026. Aplikasi ini menampilkan informasi kebencanaan geologi untuk studi kasus **Daerah Istimewa Yogyakarta (DIY) dan sekitarnya**, dengan data contoh (mock) yang siap diganti ke backend internal.

> **Penting:** GEMA-TANGGUH bukan kanal peringatan resmi PVMBG. Seluruh tampilan data kebencanaan menyertakan sumber **MAGMA Indonesia, PVMBG**, waktu rilis resmi, waktu sinkronisasi, dan disclaimer resmi. Level/status gunung api ditampilkan **apa adanya** dari respons API (Level I–IV); frontend tidak mengubah, menafsirkan, atau memperkirakan ulang.

---

## 1. Ringkasan fitur

- **Beranda** — status gunung api, VONA, gempa, tsunami, dan gerakan tanah; pencarian/filter; atribusi data.
- **Peta** — Leaflet + OpenStreetMap dengan layer terpisah: data resmi bencana, poligon KRB, aset evakuasi, jalur evakuasi, laporan warga, dan kelompok rentan (khusus `RELAWAN_ADMIN`).
- **Analisis Lokasi** — jarak ke bahaya, deteksi KRB, ringkasan, dan panduan mitigasi.
- **Laporan Warga** — unggah foto JPEG/PNG/WEBP maks. 2 MB, validasi formulir, antrean offline berbasis Dexie, sinkronisasi otomatis saat online.
- **Dasbor Komunitas** (`RELAWAN_ADMIN`) — daftar aset evakuasi, Destana Action Board (kelompok rentan), tambah aset/kelompok rentan, kerangka Web Push.
- **Login/Register** — peran `WARGA` dan `RELAWAN_ADMIN`; token sesi hanya di memori.
- **PWA** — manifest, ikon, service worker (Workbox), precache, cache tile OSM dan `/api`, banner offline, waktu data terakhir.
- **Aksesibilitas & mobile-first** — label formulir, fokus, status loading/error, warna level konsisten.

---

## 2. Wilayah studi kasus

Wilayah contoh: **DIY dan sekitarnya**.

- Gunung api: **Merapi, Sindoro, Merbabu, Sumbing, Lawu**.
- Bahaya pesisir: **tsunami pantai selatan** (Kulon Progo, Bantul, Gunungkidul).
- Gerakan tanah: **Kulon Progo dan Gunungkidul**.
- Konteks Destana: Sleman (Cangkringan, Ngaglik), Kulon Progo (Samigaluh, Kalibawang), Bantul, Gunungkidul.

Poligon KRB dan jalur evakuasi di aplikasi adalah **geometri contoh untuk demo**, bukan data resmi PVMBG/BNPB. Ganti dengan data resmi berlisensi sebelum produksi.

---

## 3. Menjalankan aplikasi

Prasyarat: **Node.js 20+** (diuji dengan Node 22.14) dan npm.

```bash
cd frontend
npm install
copy .env.example .env   # Windows
# cp .env.example .env   # Linux/macOS

npm run dev
```

Buka `http://localhost:5173`.

Perintah lain:

```bash
npm run build      # build produksi ke dist/
npm run preview    # pratinjau build produksi
npm run licenses   # buat lisensi-open-source.csv
```

Build produksi memerlukan **HTTPS** (atau localhost) agar service worker, geolokasi, dan Web Push bekerja.

---

## 4. Konfigurasi environment

Hanya tiga variabel publik yang dipakai. Semua nilai masuk bundle, jadi **jangan pernah menaruh kredensial**.

| Variabel | Nilai contoh | Keterangan |
|---|---|---|
| `VITE_USE_MOCK` | `true` | `true` = semua API memakai mock lokal. `false` = memanggil backend internal. |
| `VITE_API_BASE_URL` | `https://api.example.id` | Basis URL backend internal. Kosongkan bila satu origin. |
| `VITE_VAPID_PUBLIC_KEY` | `B...` | **Kunci publik** VAPID untuk Web Push. Kosong = fitur push otomatis nonaktif. |

`.env` sudah di-ignore oleh Git. Commit hanya `.env.example`.

### Beralih ke backend asli

1. Siapkan backend internal yang mem-proxy MAGMA di sisi server (App ID/Secret MAGMA **hanya** di server).
2. Isi `.env`:

```env
VITE_USE_MOCK=false
VITE_API_BASE_URL=https://api.internal.example.id
VITE_VAPID_PUBLIC_KEY=<kunci-publik-vapid>
```

3. Jalankan ulang `npm run dev` atau `npm run build`.
4. Pastikan CORS mengizinkan origin frontend, atau sajikan frontend dan API pada origin yang sama.

Frontend tidak pernah memanggil MAGMA secara langsung dan tidak menyimpan App ID, Secret Key, atau Bearer token MAGMA.

---

## 5. Akun demo (mode mock)

| Peran | Email | Kata sandi |
|---|---|---|
| `WARGA` | `warga@demo.id` | `warga123` |
| `RELAWAN_ADMIN` | `relawan@demo.id` | `relawan123` |

Tombol **Isi otomatis** tersedia di halaman login. Akun hasil registrasi mock hanya hidup selama halaman belum dimuat ulang.

Catatan keamanan: token sesi disimpan **di memori React** dan diteruskan sebagai `Authorization: Bearer <token sesi>` ke backend internal. Memuat ulang halaman berarti logout. Tidak ada token di `localStorage`/`sessionStorage`.

---

## 6. Kontrak API yang ditunggu backend

Semua path relatif terhadap `VITE_API_BASE_URL`. Respons error disarankan memakai `{ "message": "..." }` dengan status HTTP yang sesuai.

### Autentikasi

| Fungsi | Endpoint |
|---|---|
| `login` | `POST /api/auth/login` |
| `register` | `POST /api/auth/register` |

Body login: `{ "email": "...", "password": "...", "role?": "warga" | "relawan" }`
(bila `role` dikirim dan berbeda dengan peran akun → `403`, mis. "Akun ini terdaftar sebagai warga, bukan relawan.")  
Body register: `{ "name": "...", "email": "...", "password": "...", "role?": "warga" | "relawan", "phone?": "...", "region?": "..." }`
(password minimal 8 karakter; `role` default `warga`)

Respons sukses (register `201`, login `200`):

```json
{
  "message": "Berhasil masuk.",
  "token": "<jwt-sesi-pengguna>",
  "tokenType": "Bearer",
  "expiresIn": 3600,
  "user": {
    "id": 1,
    "name": "...",
    "email": "...",
    "role": "warga",
    "isVerified": true,
    "phone": null,
    "region": null
  }
}
```

Relawan baru mendapat `isVerified: false` sampai diverifikasi relawan lain (bila `VOLUNTEER_REQUIRE_VERIFICATION=1`).
Error: `400` input tidak valid, `401` email/kata sandi salah, `403` peran yang dipilih saat login tidak cocok, `409` email sudah terdaftar — semuanya `{ "message": "..." }`.

### Bencana

| Fungsi | Endpoint |
|---|---|
| `getBencanaTerkini` | `GET /api/bencana/terkini` |
| `getAnalisisLokasi` | `GET /api/bencana/analisis-lokasi?lat=...&lng=...` |

Bentuk `/bencana/terkini`:

```json
{
  "source": "MAGMA Indonesia, PVMBG",
  "disclaimer": "Bukan merupakan kanal peringatan resmi PVMBG.",
  "releasedAt": "2026-12-09T06:00:00+07:00",
  "fetchedAt": "2026-12-09T06:01:12+07:00",
  "items": [
    {
      "id": "gunungApi",
      "tipe": "gunungApi",
      "label": "Gunung api",
      "deskripsi": "...",
      "data": [
        {
          "id": "merapi",
          "nama": "Gunung Merapi",
          "level": "III",
          "status": "SIAGA",
          "elevasiM": 2930,
          "koordinat": { "lat": -7.5407, "lng": 110.4461 },
          "wilayah": ["Sleman", "Magelang"],
          "aktivitas": "...",
          "rekomendasi": "...",
          "updatedAt": "2026-12-09T05:45:00+07:00"
        }
      ]
    }
  ]
}
```

`items[].tipe` yang dipakai UI: `gunungApi`, `vona`, `gempa`, `tsunami`, `gerakanTanah`. Nilai `level` dan `status` wajib dikirim persis seperti sumber resmi.

Bentuk `/analisis-lokasi`: metadata yang sama + `lokasi`, `ringkasan`, `krb`, `bahaya`, `bahayaAktif`, dan `panduan` (lihat `src/mocks/analisisLokasi.js`).

### Destana

| Fungsi | Endpoint |
|---|---|
| `getAsetEvakuasi` | `GET /api/destana/aset-evakuasi` |
| `createAsetEvakuasi` | `POST /api/destana/aset-evakuasi` |
| `getKelompokRentan` | `GET /api/destana/kelompok-rentan` |
| `createKelompokRentan` | `POST /api/destana/kelompok-rentan` |

Respons GET: metadata + `items`. Respons POST: `{ "message": "...", "data": { ... } }`. Endpoint POST **wajib** dilindungi peran `RELAWAN_ADMIN` di server.

### Laporan warga

| Fungsi | Endpoint |
|---|---|
| `getLaporanWarga` | `GET /api/laporan-warga` |
| `createLaporanWarga` | `POST /api/laporan-warga` |

POST dikirim sebagai `multipart/form-data` dengan field: `jenisDampak`, `deskripsi`, `alamat`, `lat`, `lng`, `pelapor`, `foto` (opsional). Backend harus memvalidasi tipe/ukuran file, koordinat, dan status verifikasi.

### Notifikasi

| Fungsi | Endpoint |
|---|---|
| `subscribePush` | `POST /api/notifikasi/subscribe` |

Body: objek `PushSubscription` (`endpoint`, `keys.p256dh`, `keys.auth`). Backend menyimpan langganan dan mengirim notifikasi; private key VAPID tidak boleh ada di frontend.

---

## 7. Atribusi, integritas level, dan kebijakan refresh

- Setiap tampilan data bencana memakai komponen `AtribusiData` yang menampilkan:
  - sumber **MAGMA Indonesia, PVMBG**,
  - waktu rilis resmi (`releasedAt`),
  - waktu sinkronisasi (`fetchedAt`),
  - disclaimer **“Bukan merupakan kanal peringatan resmi PVMBG.”**
- Level gunung api **I–IV** dan status (`NORMAL`, `WASPADA`, `SIAGA`, `AWAS`) hanya dipetakan ke warna/ikon; tidak ada interpretasi atau reforecast.
- Tidak ada polling lebih cepat dari 60 detik. Data bencana disegarkan manual dan/atau interval **60 detik**; antrean laporan disinkronkan tiap **60 detik** saat online.
- Data laporan warga diberi label belum terverifikasi dan bukan data resmi.

---

## 8. PWA, offline, dan Web Push

- Manifest, ikon 192/512/maskable, dan service worker dihasilkan `vite-plugin-pwa` (Workbox, `autoUpdate`).
- Precache aset build; runtime cache:
  - tile OpenStreetMap: `CacheFirst`, 30 hari, maks. 2.000 entri;
  - `/api/*`: `NetworkFirst`, timeout 5 detik, cache 24 jam.
- Banner offline + timestamp data terakhir terlihat di UI.
- Laporan saat offline disimpan di **IndexedDB (Dexie)** beserta foto (`Blob`), lalu dikirim otomatis saat `online` atau lewat tombol **Kirim sekarang**.
- Web Push memakai **kunci publik VAPID** saja. Tanpa `VITE_VAPID_PUBLIC_KEY`, tombol notifikasi otomatis nonaktif dan tidak ada permintaan izin.
- Uji offline: buka DevTools → Network → Offline, kirim laporan, lalu Online-kan kembali. Cek Application → IndexedDB → `gema-tangguh`.

---

## 9. Keamanan dan batas tanggung jawab

- Frontend **hanya** memanggil `/api/...` pada backend internal atau mock lokal.
- Tidak ada App ID, Secret Key, atau Bearer token MAGMA di source, build, maupun environment frontend.
- Token sesi pengguna hanya di memori; reload = logout.
- `ProtectedRoute` adalah proteksi UX. **Server wajib** memverifikasi JWT dan peran pada setiap endpoint, terutama POST Destana dan verifikasi laporan.
- Backend perlu menambahkan rate limiting, validasi unggahan (MIME + magic bytes + ukuran), pemindaian malware, validasi koordinat/geospasial, CORS, dan audit log.
- Jangan mengaktifkan `VITE_USE_MOCK=false` tanpa backend yang siap; aplikasi akan menampilkan status error koneksi.

---

## 10. Struktur proyek

```text
frontend/
├─ public/
│  ├─ favicon.svg
│  └─ icons/                     # ikon PWA 192/512/maskable + apple-touch
├─ scripts/generate-icons.ps1    # pembuat ikon (PowerShell/System.Drawing)
├─ src/
│  ├─ components/                # Layout, Navbar, Footer, AtribusiData, PetaUtama, dll.
│  ├─ context/AuthContext.jsx    # token di memori + peran
│  ├─ hooks/                     # useBencana, useDestana, useLaporanWarga, geolokasi, online
│  ├─ lib/
│  │  ├─ api.js                  # satu-satunya lapisan API + switch mock/backend
│  │  ├─ db.js                   # Dexie: snapshot & antrean laporan
│  │  ├─ geo.js                  # jarak, arah, KRB, format, warna level
│  │  ├─ peta-leaflet.jsx        # pembungkus Leaflet lokal (MIT/BSD, tanpa react-leaflet)
│  │  └─ push.js                 # kerangka Web Push (kunci publik saja)
│  ├─ mocks/                     # data & API mock (bencana, analisis, destana, laporan, auth)
│  ├─ pages/                     # Beranda, Peta, Analisis, Laporan, Dasbor, Login, Register
│  ├─ App.jsx / routes.jsx
│  └─ main.jsx
├─ .env.example
├─ lisensi-open-source.csv       # laporan lisensi lengkap (dev + runtime)
├─ lisensi-runtime.csv           # laporan lisensi dependensi runtime
├─ vite.config.js                # PWA, cache, plugin .geojson
└─ package.json
```

---

## 11. Hasil verifikasi

Diuji pada 9 Desember 2026 dengan Chrome headless melalui Chrome DevTools Protocol.

| Pemeriksaan | Hasil |
|---|---|
| `npm run build` | ✅ sukses; precache 16 entri; JS ±659 kB (gzip ±192 kB), CSS ±62 kB |
| Uji E2E UI (login, register, role guard, dasbor, buat aset, peta, layer, popup, analisis, validasi foto, antrean offline, auto-sync, PWA) | ✅ **50/50 pemeriksaan lulus**, tanpa error runtime |
| `npm audit` | ⚠️ 11 kerentanan (8 moderate, 3 high) — rincian di bawah |
| Lisensi runtime | ✅ 13 paket: MIT, ISC, BSD-2-Clause, Apache-2.0; tanpa lisensi non-permisif |
| Pindai kredensial | ✅ tidak ada App ID/Secret/Bearer MAGMA di `src`, `public`, `dist`, atau `.env.example` |
| Service worker & manifest | ✅ terdaftar dan valid di dev; `dist/sw.js` + `dist/manifest.webmanifest` dihasilkan |

### Catatan `npm audit`

Kerentanan yang tersisa berasal dari tooling build/dev atau memerlukan upgrade mayor:

- **react-router 6.x (high)** — open redirect/ReDoS/SSR hydration. Aplikasi memakai rute statis internal dan tidak memakai SSR; perbaikan memerlukan `react-router-dom` v7 (breaking).
- **zod < 4.6.6 (high)** — potensi konsumsi memori pada koleksi besar. Formulir membatasi panjang input; perbaikan memerlukan Zod v4 (breaking).
- **vite/esbuild (moderate/high)** — isu dev server; perbaikan memerlukan Vite v8 (breaking).
- **glob/minimatch via workbox-build & license-checker (moderate)** — hanya tooling build/laporan lisensi; belum ada fix.

Untuk hackathon, versi saat ini dipertahankan agar fitur stabil. Sebelum produksi, jadwalkan upgrade terkontrol (React Router 7, Zod 4, Vite terbaru) dan ulangi uji E2E.

### Lisensi

- Dependensi **runtime** seluruhnya permisif (MIT/ISC/BSD/Apache-2.0).
- Pohon penuh (termasuk dev/build) berisi 457 paket. Selain lisensi permisif, terdapat **BlueOak-1.0.0**, **CC0-1.0**, dan data **CC-BY-3.0/4.0** (mis. `caniuse-lite`, `spdx-exceptions`). Lisensi tersebut bukan copyleft; atribusi data tetap dicantumkan pada laporan.
- Proyek ini sendiri berstatus `UNLICENSED` (private) sampai lisensi final ditentukan.

---

## 12. Keterbatasan & pekerjaan lanjutan

- Semua data masih mock; perubahan (aset, kelompok rentan, laporan, registrasi) hanya di memori/IndexedDB dan hilang saat reload.
- Geometri KRB/jalur evakuasi adalah contoh, bukan data resmi.
- Belum ada unggah foto ke server, kompresi gambar, atau verifikasi laporan oleh admin di UI.
- Web Push baru kerangka: perlu backend penyimpanan langganan + pengiriman dengan private key VAPID.
- Bundle masih satu chunk besar; pertimbangkan `React.lazy`/manual chunk untuk produksi.
- Audit dependensi perlu ditindaklanjuti sebelum rilis publik.

---

## 13. Troubleshooting

- **Port 5173 dipakai** — hentikan proses lama atau jalankan `npm run dev -- --port 5174`. (Di lingkungan PowerShell tertentu, argumen Vite bisa salah ditafsirkan; paling aman hentikan proses lama.)
- **Peta abu-abu** — tile OSM memerlukan internet. Saat offline, tile yang sudah di-cache tetap tampil.
- **Geolokasi gagal** — browser hanya mengizinkan geolokasi pada `localhost` atau HTTPS, dan setelah izin diberikan.
- **Service worker tidak aktif** — jalankan build/preview di `localhost`/HTTPS; di dev, PWA berjalan dengan `devOptions` tetapi perilaku cache produksi berbeda.
- **Login hilang setelah refresh** — disengaja; token hanya di memori.

---

## 14. Lisensi data & atribusi

Sumber data yang ditampilkan aplikasi: **MAGMA Indonesia, PVMBG**. Data contoh pada repo ini adalah mock untuk hackathon dan **bukan** status resmi terkini. Untuk penggunaan nyata, patuhi ketentuan lisensi/atribusi data MAGMA/PVMBG serta kanal resmi BMKG/BPBD.

**GEMA-TANGGUH bukan kanal peringatan resmi PVMBG.**
