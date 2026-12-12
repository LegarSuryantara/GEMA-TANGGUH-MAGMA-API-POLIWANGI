# Laporan Uji End-to-End (E2E) — GEMA-TANGGUH

Dokumen ini mencatat hasil verifikasi skenario *End-to-End* aplikasi **GEMA-TANGGUH** sesuai ruang lingkup QA **MAGMA API Hackathon 2026**.

> **Catatan Status Lingkungan Uji:** Pengujian alur backend & frontend saat ini **telah diverifikasi penuh pada lingkungan lokal (`localhost` + database MySQL uji)** pada **12 Desember 2026**. Verifikasi di domain **HTTPS produksi** belum dijalankan karena aplikasi belum di-deploy ke server publik.

---

## 1. Ringkasan Hasil Uji Otomatis Terbaru

| Cakupan Pengujian | Perintah Uji | Hasil Aktual |
|---|---|---|
| **Backend API & Integration Tests** | `npm --prefix backend test` | **279 lulus, 0 gagal** |
| **Frontend Unit & Compliance Tests** | `npm test` | **21 lulus, 0 gagal** |
| **Build Produksi PWA** | `npm run build` | **Sukses** (`93` modul, `dist/sw.js` & manifest terbentuk) |
| **Audit Kerentanan Dependensi** | `npm audit` | **0 kerentanan** (backend & frontend runtime), `0 high/critical` |

---

## 2. Skenario Uji Alur Demo Hackathon (Lokal Terverifikasi vs. Target HTTPS)

| No | Langkah Skenario | Hasil Uji Lokal (Aktual) | Target / Status HTTPS Produksi |
|---|---|---|---|
| **1** | **Pantau Data Resmi MAGMA (`GET /api/magma/hazards`)** | **Lulus (`HTTP 200`)** — Mengembalikan sumber `MAGMA Indonesia, PVMBG`, disclaimer resmi, 4 kategori bahaya (`gunung`, `gempa`, `tsunami`, `longsor`), serta `fetchedAt` & cache cooldown login 1x/jam. | *Menunggu uji setelah deploy HTTPS* |
| **2** | **Penegakan RBAC & Autentikasi (`401 / 403`)** | **Lulus** — Akses `GET /api/residents` tanpa token ditolak `401`; akses dengan token peran `warga` ditolak `403`. | *Menunggu uji setelah deploy HTTPS* |
| **3** | **Validasi Berkas & Mode Luring (`Dexie` + `POST /api/reports/sync`)** | **Lulus (`HTTP 200` idempoten & `400` file ilegal)** — Penolakan file non-JPEG/PNG atau > `2 MB` teruji (`400`), dan pengiriman ulang `clientEventId` yang sama pada `/api/reports/sync` ter-deduplikasi tanpa membuat baris ganda. | *Menunggu uji antrean luring PWA langsung di browser HTTPS* |
| **4** | **Moderasi Laporan Warga (`PATCH /api/reports/:id/verify` → `GET /api/reports`)** | **Lulus** — Setelah diverifikasi relawan (`verified: true`), laporan muncul pada layer komunitas publik (`layer: "community"`) terpisah dari data resmi PVMBG. | *Menunggu uji setelah deploy HTTPS* |
| **5** | **Jemput Warga Rentan (`PATCH /api/residents/:id/status`) → Okupansi Posko** | **Lulus** — Transisi status warga prioritas `#1` ke `done` otomatis menaikkan nilai `occupied` posko tujuan (`0 → 1`) secara transaksional. | *Menunggu uji setelah deploy HTTPS* |

---

## 3. Lampiran Terkait
- Koleksi Postman & Test Script: [GEMA-TANGGUH.postman_collection.json](./GEMA-TANGGUH.postman_collection.json)
- Laporan Audit Dependensi: [npm-audit-report.txt](./npm-audit-report.txt)
- Inventarisasi Lisensi Komponen: [lisensi-runtime.csv](./lisensi-runtime.csv) & [lisensi-open-source.csv](./lisensi-open-source.csv)
