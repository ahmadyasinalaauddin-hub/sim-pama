# Pembagian Tugas Tim (5 Orang Paralel) — SIM-PAMA RS

Dokumen ini menjadi panduan kerja paralel untuk **5 orang** dalam membangun **SIM-PAMA RS** (*Sistem Informasi Monitoring Mutu & Kesiapan Akreditasi Maternal-Neonatal*) dengan arsitektur **Full-stack (FastAPI + MongoDB + React 19 + TypeScript + Tailwind v4)** sesuai [PRD.md](./PRD.md), [design_guidelines.json](./design_guidelines.json), [README.md](./README.md), dan [TEMPLATE.md](./TEMPLATE.md).

---

## 1. Kesepakatan Kerja & Aturan Anti-Conflict (Push Langsung ke `main`)

Karena seluruh tim bekerja paralel dan melakukan push langsung ke branch `main`, aturan berikut **wajib** dipatuhi:

1. **Selalu tarik perubahan terbaru sebelum mulai dan sebelum push:**
   ```powershell
   git pull --rebase origin main
   # setelah selesai & lolos cek:
   git push origin main
   ```
2. **Kepemilikan file terpisah (Strict File Ownership):**
   - Setiap orang **hanya** membuat/mengubah file di router, model, halaman, dan komponen miliknya masing-masing.
   - **File bersama** (`backend/server.py`, `backend/lib/db.py`, `frontend/src/App.tsx`, `frontend/src/index.css`, `frontend/src/types/simpama.ts`, `frontend/src/lib/calculations.ts`) dikunci oleh **Yasin** pada **Fase 0 (Fondasi)** sebelum kerja paralel dimulai. Jika ada tambahan route/index setelah Fase 0, koordinasikan dulu di grup sebelum menyentuh file bersama.
3. **Wajib lolos cek lokal sebelum `git push`:**
   - Frontend: `cd frontend; npm run typecheck; npm run lint; npm run build`
   - Backend: `python -m py_compile backend/server.py ...` (atau `pytest` di `backend/`).

---

## 2. Fase 0 — Fondasi Bersama (Dikerjakan Pertama oleh Yasin, ±1–2 Jam)

Sebelum **Ibnu, Agan, Darien, dan Hanif** mulai coding paralel, **Yasin** menyiapkan kontrak & kerangka bersama berikut lalu push ke `main`:

- **Kontrak Tipe & Rumus Bersama:**
  - `frontend/src/types/simpama.ts` — seluruh interface TypeScript (Parameter, AuditItem, DiagnosisRef, DistrictRef, RiskScale, AuditRecord, CodingRecord, RiskRecord, GeoRow, DashboardSummary) sinkron dengan Pydantic model di backend.
  - `frontend/src/lib/calculations.ts` — fungsi murni perhitungan skor berkas (`Σ(nilai × bobot) / Σ(bobot) × 100`), status Lengkap/Tidak Lengkap, Likelihood, Skor & Level Risiko, Kategori Zonasi, Angka SC, dan teks PDCA.
- **Tema & Shell Aplikasi (`design_guidelines.json` + PRD §13):**
  - `frontend/src/index.css` — token warna *Klinik Modern yang Hangat* (`#FBF6EE`, `#0F5C63`, `#14808A`, `#E4572E`, `#E9B44C`, `#3E9B6B`, `#C0392B`, mode gelap `#0A2427`), font (`Fraunces`/`Lora`, `Instrument Sans`, `JetBrains Mono`), dan `tabular-nums`.
  - `frontend/src/components/layout/AppShell.tsx` — sidebar kiri collapsible (8 menu + badge `NAV/ACUAN/INPUT/PROSES/OUTPUT` + counter dinamis), header atas (monogram **SP**, pemilih RS/unit/periode, tombol mode terang/gelap, tombol ekspor/impor, shortcut `Ctrl/Cmd+K` Command Palette, dan tombol `? Tur`).
  - `frontend/src/App.tsx` — seluruh `<Route>` untuk 8 halaman sudah didaftarkan ke placeholder/halaman masing-masing agar tidak saling bentrok saat integrasi.
- **Database, Seed & Reset (`backend/`):**
  - `backend/lib/db.py` — definisi `INDEXES` awal untuk semua koleksi (`params`, `audit_items`, `diagnoses`, `districts`, `risk_scale`, `audits`, `codings`, `risks`).
  - `backend/seed.py` — script idempoten berisi **26 berkas seed (`P-0001`–`P-0026`)**, 12 item audit (`I1`–`I12`), 10 diagnosis ICD-10 acuan, 8 kecamatan Sleman (`KEC01`–`KEC08`), dan 12 data mitigasi awal (PRD §4, §8, §11).

> Setelah Fase 0 di-push oleh Yasin, semua anggota melakukan `git pull --rebase origin main` dan langsung bekerja paralel di **Fase 1**.

---

## 3. Pembagian Tugas Paralel (5 Orang)

### Yasin — Fondasi, Shell Layout, Seed & Halaman Beranda (Integrator)
**Fokus:** Kerangka aplikasi, konsistensi desain, manajemen data contoh/kosong, dan halaman Beranda.

- **Backend:**
  - `backend/seed.py` (CLI + fungsi reusable `reset_to_seed()` & `clear_all_data()`).
  - `backend/routers/system.py` — `POST /api/system/reset-seed` ("Muat data contoh"), `POST /api/system/clear` ("Mulai dari kosong"), `GET /api/system/counts` (jumlah badge counter untuk sidebar).
  - Menjaga integrasi `backend/server.py` & `backend/lib/db.py`.
- **Frontend:**
  - `frontend/src/index.css` & `frontend/index.html` (tema *Klinik Modern yang Hangat* + dark mode).
  - `frontend/src/components/layout/AppShell.tsx` (Sidebar, Header, Monogram **SP**, Command Palette `Ctrl/Cmd+K`, Onboarding Tour 4 langkah *"Mulai di sini"*).
  - `frontend/src/pages/Home.tsx` — Hero ringkasan kondisi periode ini (`26 berkas diaudit · 5 lengkap · 7 kode perlu dikoreksi`), diagram alur bernomor **Input → Proses → Output**, dan 7 kartu navigasi bergaya *map folder*.
  - `frontend/src/types/simpama.ts` & `frontend/src/lib/calculations.ts`.

---

### Ibnu — Modul Data Acuan & Ekspor/Impor Workbook `.xlsx`
**Fokus:** Pengelolaan seluruh data master (yang memengaruhi kalkulasi semua modul lain) + utilitas ekspor/impor multi-sheet.

- **Backend:**
  - `backend/models/reference.py`
  - `backend/routers/reference.py`:
    - `GET/PUT /api/reference/params` (Nama RS, Unit, Periode, Batas Lengkap=80, Total persalinan=120, Jumlah SC=38, Batas Kuning=70).
    - `GET/POST/PUT/DELETE /api/reference/audit-items` (12 item `I1`–`I12`, komponen valid, bobot, dampak, standar, risiko).
    - `GET/POST/PUT/DELETE /api/reference/diagnoses` (10 diagnosis prioritas & kode ICD-10).
    - `GET/POST/PUT/DELETE /api/reference/districts` (8 kecamatan `KEC01`–`KEC08`).
    - `GET/PUT /api/reference/risk-scale` (ambang Tinggi ≥15, Sedang ≥8, aturan Likelihood).
  - `backend/routers/workbook.py` — `GET /api/workbook/export` (ekspor semua data ke 1 file `.xlsx` multi-sheet via `openpyxl`) & `POST /api/workbook/import` (impor kembali `.xlsx`).
- **Frontend:**
  - `frontend/src/pages/DataAcuan.tsx` & `frontend/src/components/reference/*`:
    - 5 tab/bagian: Parameter, Item Audit, Diagnosis & ICD-10 (dengan catatan *"Verifikasi dengan ICD-10 resmi sebelum dipakai"*), Kecamatan, Skala Risiko.
    - CRUD lengkap dengan dialog konfirmasi hapus, tombol Batal, dan invalidasi query TanStack Query agar modul Audit/Rekap/Risiko langsung ter-update.
    - Tombol ekspor/impor workbook `.xlsx` yang bisa dipicu dari header.

---

### Agan — Modul Audit Berkas RM (Input Utama)
**Fokus:** Tabel audit padat dan drawer input interaktif dengan kalkulasi live & undo.

- **Backend:**
  - `backend/models/audit.py`
  - `backend/routers/audit.py`:
    - `GET /api/audits` (filter kasus, kecamatan, status, risiko tinggi, rentang tanggal, pencarian, sorting, paginasi).
    - `POST /api/audits` (validasi Kode RM wajib & unik, sinkron membuat/memperbarui baris terkait di koleksi `codings`).
    - `PUT /api/audits/{id}` & `PATCH /api/audits/{id}/toggle-item` (edit cepat inline `1/0`).
    - `DELETE /api/audits/{id}` & `POST /api/audits/bulk-delete` & `DELETE /api/audits/all` (ikut menghapus baris `codings` terkait).
    - `GET /api/audits/template`, `POST /api/audits/import`, `GET /api/audits/export` (CSV/XLSX dengan validasi per baris).
- **Frontend:**
  - `frontend/src/pages/AuditRm.tsx` & `frontend/src/components/audit/*`:
    - Tabel dengan kolom Kode RM sticky, toggle inline sel `1` (hijau lembut) / `0` (merah lembut), badge status, penanda risiko tinggi, paginasi.
    - Drawer form kanan (`+ Tambah Berkas`): segmented control Kasus, dropdown Kecamatan, toggle Risiko Tinggi, 12 checklist dikelompokkan per komponen + bobot + tooltip standar, tombol *"Centang semua"* & *"Kosongkan"*, progress bar & skor live, daftar item belum terpenuhi.
    - Shortcut `Esc` (batal dengan konfirmasi jika dirty) & `Ctrl+Enter` (simpan), tombol *Simpan & tambah lagi*, Duplikat, Hapus + toast **Batalkan (Undo)** 6 detik.
    - Bulk action bar melayang (`N dipilih · Hapus · Ekspor`) + tombol *"Kosongkan semua data"* (konfirmasi ketik `HAPUS`) + modal Impor CSV/XLSX dengan pratinjau error per baris.

---

### Darien — Modul Kodifikasi ICD-10 & Modul Rekap Statistik
**Fokus:** Validasi kodifikasi RM ↔ ICD-10 serta seluruh analitik statistik otomatis (tanpa input).

- **Backend:**
  - `backend/models/coding.py`
  - `backend/routers/coding.py`:
    - `GET /api/coding` (daftar kodifikasi yang berelasi dengan Audit via `kode_rm`, hitung otomatis `kode_benar` dari `diagnoses` dan `status`: `Sesuai` / `Tidak Sesuai` / kosong).
    - `PUT /api/coding/{id}` (update diagnosis resume / kode tertulis uppercase, dukung undo).
  - `backend/routers/stats.py`:
    - `GET /api/stats/summary` — mengembalikan 4 blok data sesuai PRD §7:
      - **A. Kelengkapan per item** (`I1`–`I12`, % lengkap, keterangan `Baik` / `Perlu Perbaikan`).
      - **B. Ringkasan skor** (jumlah berkas, rata-rata, min, max, simpangan baku sampel, jml & % Lengkap, % ketepatan ICD-10, **Angka SC**, % RM kembali ≤2×24 jam = % lengkap `I12`).
      - **C. Perbandingan per kasus** (SC vs Asfiksia).
      - **D. Kelengkapan per komponen** (Kelengkapan, Keakuratan, Ketepatan Waktu, Aspek Legal).
- **Frontend:**
  - `frontend/src/pages/Kodifikasi.tsx` & `frontend/src/components/coding/*`:
    - Kartu ringkasan (Sesuai, Tidak Sesuai, Belum diisi) + donut/gauge Recharts `% ketepatan kode`.
    - Tabel dengan autosuggest kode acuan, input otomatis huruf besar, highlight baris *Tidak Sesuai* (`tertulis → seharusnya`, mis. `O42.0 → O42.9`), edit/batal/undo.
  - `frontend/src/pages/RekapStatistik.tsx` & `frontend/src/components/stats/*`:
    - 4 seksi A–D, bar inline di tabel, bar chart horizontal Recharts dengan garis target, grafik perbandingan SC vs Asfiksia, grafik radar/bar per komponen, ekspor CSV, dan cetak/PDF (`window.print()` dengan CSS `@media print`).

---

### Hanif — Modul Risiko & Akreditasi, Peta Zonasi (Geo) & Dashboard PDCA
**Fokus:** Visualisasi *signature* aplikasi (Matriks 5×5, Peta SVG 8 Kecamatan, dan Dashboard PDCA).

- **Backend:**
  - `backend/models/risk.py`
  - `backend/routers/risk.py`:
    - `GET /api/risks` (gabungkan 12 item audit dengan data mitigasi/PIC/tenggat/status; hitung `% Tidak Lengkap`, `Likelihood`, `Skor = Likelihood × Dampak`, `Level` secara dinamis + baris risiko kustom).
    - `PUT /api/risks/{code}`, `POST /api/risks` (tambah risiko kustom), `DELETE /api/risks/{code}` (hapus kustom).
  - `backend/routers/geo.py`:
    - `GET /api/geo/districts` (agregasi per 8 kecamatan: `KODE_WILAYAH`, `KECAMATAN`, `JML_KASUS`, `RATA_SKOR`, `JML_TIDAK_LENGKAP`, `JML_RISIKO_TINGGI`, `PCT_TIDAK_LENGKAP`, `KATEGORI`, plus baris `TOTAL`).
    - `GET /api/geo/export-csv` (header persis format QGIS, UTF-8).
  - `backend/routers/dashboard.py`:
    - `GET /api/dashboard/summary` (6 KPI, tren rata-rata skor per bulan dari `tgl_pulang`, ringkasan peta zonasi, dan 4 teks rekomendasi PDCA dinamis PRD §10).
- **Frontend:**
  - `frontend/src/pages/RisikoAkreditasi.tsx` & `frontend/src/components/risk/*`:
    - Register risiko (edit inline Mitigasi, PIC, Tenggat, Status + Simpan/Batal per baris), **Matriks Risiko 5×5** interaktif (klik/hover chip kode risiko), 3 kartu jumlah Tinggi/Sedang/Rendah, filter, penanda tenggat terlewat (merah) / ≤14 hari (kuning), catatan SNARS.
  - `frontend/src/pages/PetaZonasi.tsx` & `frontend/src/components/geo/*`:
    - Tabel 8 kecamatan + baris TOTAL, **peta skematik SVG 8 kecamatan** (tile-map hex/poligon interaktif, tooltip detail, pilihan warna `RATA_SKOR` atau `JML_RISIKO_TINGGI`), opsional unggah GeoJSON (pasang `leaflet` jika diaktifkan), tombol *"Ekspor CSV untuk QGIS"*, dan panel 5 langkah QGIS.
  - `frontend/src/pages/Dashboard.tsx` & `frontend/src/components/dashboard/*`:
    - Header info RS/unit/periode, **6 kartu KPI** (count-up animation, pita warna kiri, sparkline/target), 3–4 grafik Recharts, ringkasan peta mini, **4 langkah siklus PDCA** otomatis dengan warna berbeda, dan tombol Cetak / Unduh PDF.

---

## 4. Konvensi Teknis Wajib (`README.md` & `TEMPLATE.md`)

1. **Backend:**
   - Semua endpoint wajib di bawah `APIRouter(prefix="/api")` dan di-mount via `server.py`.
   - ID dokumen memakai string `uuid4`, **bukan** `ObjectId` MongoDB.
   - `datetime` dari `motor` bersifat *naive*: normalkan dengan `.replace(tzinfo=timezone.utc)` saat dibaca.
   - Semua handler wajib `async def` + `await` pada pemanggilan `motor`.
2. **Frontend:**
   - Selalu panggil path relatif lewat `apiGet` / `apiPost` / `apiPut` / `apiPatch` / `apiDelete` di `src/lib/api.ts` dan bungkus dengan TanStack Query (`useQuery` / `useMutation`).
   - Komponen `src/components/ui/*` memakai `@base-ui/react`: gunakan prop `render={<El />}` (bukan `asChild`), `Select` menerima `(value: string)`, dan state aktif memakai `data-selected` / `data-checked`.
   - Tidak menggunakan emoji sebagai ikon (gunakan `lucide-react`).
   - Semua tombol, tab, sel tabel penting, dan badge status wajib memiliki `data-testid` sesuai `design_guidelines.json`.
   - Terapkan aturan *non-blocking fetch* (`TEMPLATE.md` §4): jika backend belum merespons, shell dan halaman tetap tampil (tampilkan skeleton/empty state hanya di area data).

---

## 5. Checklist Uji Kebenaran Akhir (PRD §11 & §14)

Sebelum dinyatakan selesai, seluruh tim melakukan uji integrasi bersama pada `main` menggunakan 26 berkas data contoh:

| Metrik Uji | Nilai Acuan (Harus Sama Persis) |
|---|---|
| Jumlah berkas diaudit | **26 berkas** (`P-0001`–`P-0026`) |
| Rata-rata skor | **≈ 72,7%** |
| Berkas Lengkap (≥ 80%) | **5 berkas** (`P-0001`, `P-0006`, `P-0020`, `P-0022`, `P-0024`) → **19,2%** |
| Skor tertinggi & terendah | Tertinggi **90,3** (`P-0006`) · Terendah **45,2** (`P-0008`) |
| Kode ICD-10 Sesuai | **19 dari 26** → **73,1%** |
| Kode ICD-10 Tidak Sesuai (7) | `P-0002`, `P-0008`, `P-0015`, `P-0019`, `P-0021`, `P-0023`, `P-0026` |
| Angka SC | `38 ÷ 120` = **31,7%** |

**Uji Alur & Kualitas:**
- [ ] Mengubah 1 checklist di **Audit Berkas RM** langsung memperbarui **Kodifikasi**, **Rekap & Statistik**, **Risiko & Akreditasi**, **Peta Zonasi**, dan **Dashboard**.
- [ ] Tambah / Edit / Duplikat / Hapus / Batal / Undo berfungsi di modul input.
- [ ] Responsif di desktop, tablet, dan mobile; mode terang & gelap nyaman dibaca; bebas error di console browser.
- [ ] `npm run typecheck`, `npm run lint`, dan `npm run build` lolos tanpa error.
