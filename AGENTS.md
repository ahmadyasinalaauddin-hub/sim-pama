# AGENTS.md — Panduan Awal Agen (Agy) untuk Tim SIM-PAMA RS

Selamat datang di repositori **SIM-PAMA RS** (*Sistem Informasi Monitoring Mutu & Kesiapan Akreditasi Maternal-Neonatal*).
Repositori ini dikerjakan secara **paralel oleh 5 orang** (**Yasin, Ibnu, Agan, Darien, Hanif**) dengan arsitektur **Full-stack** (**FastAPI + MongoDB** di `backend/`, **React 19 + TypeScript + Tailwind v4** di `frontend/`).

---

## 1. Dokumen yang Wajib Kamu Baca Pertama Kali

Sebelum menulis atau mengubah kode apa pun, **baca dokumen berikut sesuai urutan**:

1. **[pembagian-tugas.md](./pembagian-tugas.md)**
   - Peta pembagian tugas untuk **Yasin, Ibnu, Agan, Darien, dan Hanif**.
   - Baca bagian pemilik modulmu, file yang menjadi tanggung jawabmu, aturan anti-conflict, dan jadwal Fase 0 vs Fase 1.
2. **[PRD.md](./PRD.md)**
   - Spesifikasi produk lengkap: konteks klinis, struktur 8 modul, rumus perhitungan, 12 item audit (`I1`–`I12`), 10 diagnosis ICD-10, 8 kecamatan Sleman (`KEC01`–`KEC08`), 26 berkas data contoh (`P-0001`–`P-0026`), dan **angka uji kebenaran (§11)**.
3. **[design_guidelines.json](./design_guidelines.json)**
   - Panduan visual *"Klinik Modern yang Hangat"*: token warna light/dark, tipografi, gaya kartu/tabel/badge, dan konvensi `data-testid`.
   - *Catatan:* jika ada perbedaan contoh data antara `design_guidelines.json` dan `PRD.md`, **ikuti data & rumus dari `PRD.md`**, sedangkan **warna, tipografi, dan gaya UI ikuti `design_guidelines.json` + PRD §13**.
4. **[TEMPLATE.md](./TEMPLATE.md)** dan **[README.md](./README.md)**
   - Aturan teknis stack `farm-ts` (lihat ringkasan di Bagian 4 di bawah).

---

## 2. Langkah Awal Sebelum Mulai Bekerja

1. **Identifikasi pemilik sesi:** Pastikan kamu tahu sedang membantu siapa (**Yasin**, **Ibnu**, **Agan**, **Darien**, atau **Hanif**). Jika belum disebutkan oleh pengguna, tanyakan singkat terlebih dahulu.
2. **Sinkronkan repo:** Jalankan `git pull --rebase origin main` sebelum mulai bekerja.
3. **Cek prasyarat Fase 0:**
   - **Yasin** mengerjakan **Fase 0** terlebih dahulu (kontrak tipe `frontend/src/types/simpama.ts`, helper `frontend/src/lib/calculations.ts`, tema `frontend/src/index.css`, `AppShell`, `App.tsx`, `backend/lib/db.py`, dan `backend/seed.py`) lalu push ke `main`.
   - **Ibnu, Agan, Darien, Hanif** baru memulai **Fase 1** setelah Fase 0 sudah ada di `main`.

---

## 3. Ringkasan Kepemilikan Tugas (Strict File Ownership)

> **Aturan Keras (Direct Push ke `main`):** Hanya ubah file yang menjadi milik modulmu. Jangan mengubah file milik anggota lain atau file bersama di luar Fase 0 tanpa koordinasi.

| Anggota | Peran & Modul | Area File Utama |
|---|---|---|
| **Yasin** | **Fondasi (Fase 0), Shell Layout, Seed & Beranda** | `backend/seed.py`, `backend/routers/system.py`, `backend/server.py`, `backend/lib/db.py`, `frontend/src/index.css`, `frontend/src/App.tsx`, `frontend/src/types/simpama.ts`, `frontend/src/lib/calculations.ts`, `frontend/src/components/layout/AppShell.tsx`, `frontend/src/pages/Home.tsx` |
| **Ibnu** | **Data Acuan & Ekspor/Impor `.xlsx`** | `backend/models/reference.py`, `backend/routers/reference.py`, `backend/routers/workbook.py`, `frontend/src/pages/DataAcuan.tsx`, `frontend/src/components/reference/*` |
| **Agan** | **Audit Berkas RM (Input Utama)** | `backend/models/audit.py`, `backend/routers/audit.py`, `frontend/src/pages/AuditRm.tsx`, `frontend/src/components/audit/*` |
| **Darien** | **Kodifikasi ICD-10 & Rekap Statistik** | `backend/models/coding.py`, `backend/routers/coding.py`, `backend/routers/stats.py`, `frontend/src/pages/Kodifikasi.tsx`, `frontend/src/pages/RekapStatistik.tsx`, `frontend/src/components/coding/*`, `frontend/src/components/stats/*` |
| **Hanif** | **Risiko & Akreditasi, Peta Zonasi & Dashboard** | `backend/models/risk.py`, `backend/routers/risk.py`, `backend/routers/geo.py`, `backend/routers/dashboard.py`, `frontend/src/pages/RisikoAkreditasi.tsx`, `frontend/src/pages/PetaZonasi.tsx`, `frontend/src/pages/Dashboard.tsx`, `frontend/src/components/risk/*`, `frontend/src/components/geo/*`, `frontend/src/components/dashboard/*` |

---

## 4. Aturan Teknis Wajib (Jangan Dilanggar)

### Backend (`backend/`)
- Semua endpoint **wajib** dipasang pada `APIRouter(prefix="/api")` dan di-include di `backend/server.py` (jangan pasang langsung di `app`).
- Gunakan `from lib.db import client, db` (jangan membuat `AsyncIOMotorClient` baru) dan daftarkan index baru di `INDEXES` pada `backend/lib/db.py`.
- ID dokumen menggunakan string `uuid4`, **bukan** `ObjectId` MongoDB.
- Semua handler wajib `async def` dengan `await` pada pemanggilan `motor`.
- `datetime` dari `motor` bersifat *naive*: normalkan dengan `.replace(tzinfo=timezone.utc)` saat membaca dari MongoDB.

### Frontend (`frontend/`)
- Gunakan `apiGet` / `apiPost` / `apiPut` / `apiPatch` / `apiDelete` dari `src/lib/api.ts` (path relatif, mis. `/audits` → `/api/audits`) bersama TanStack Query (`useQuery` / `useMutation`).
- Komponen `src/components/ui/*` menggunakan **`@base-ui/react`**:
  - **Tidak ada `asChild`** — gunakan `render={<MyEl />}` (contoh: `<DialogClose render={<Button />} />`).
  - Untuk tombol bergaya link, gunakan `<Link className={buttonVariants({ variant, size })}>`.
  - `Select` `onValueChange` bertipe `(value: string) => void`, dan `SelectValue` membutuhkan render-prop jika ingin menampilkan label.
  - State aktif menggunakan `data-selected` / `data-checked` (bukan `data-state="active"`).
- TypeScript `strict: true`, `verbatimModuleSyntax: true` (wajib `import type { ... }`), `erasableSyntaxOnly: true` (dilarang `enum`).
- Gunakan ikon dari `lucide-react` (**dilarang** memakai emoji sebagai ikon).
- Jangan memblokir seluruh halaman jika fetch gagal: render shell & layout statis tetap tampil, tampilkan empty/error state hanya di area data.

---

## 5. Verifikasi Wajib Sebelum `git push origin main`

Setiap kali selesai mengerjakan tugas dan sebelum melakukan push, **wajib** jalankan:

```powershell
# 1. Cek frontend
cd frontend
npm run typecheck
npm run lint
npm run build
cd ..

# 2. Cek sintaks backend (jika mengubah file backend)
python -m py_compile backend/server.py

# 3. Tarik update terbaru lalu push ke main
git pull --rebase origin main
git push origin main
```

---

## 6. Aturan Git Aman (Agen Wajib Memandu & Menjaga)

Karena anggota tim belum tentu terbiasa dengan Git dan semuanya push langsung ke `main`, **kamu (agen) wajib membantu mengecek dan menjalankan perintah Git dengan aman**:

### A. Sebelum Mulai Kerja (Sync dari `main`)
1. Cek kondisi working tree dengan `git status`.
2. Jika working tree bersih, langsung tarik update terbaru:
   ```powershell
   git pull --rebase origin main
   ```
3. Jika ada perubahan lokal yang belum di-commit saat mau `pull`:
   ```powershell
   git stash push -u -m "wip-sebelum-pull"
   git pull --rebase origin main
   git stash pop
   ```

### B. Saat Selesai Kerja (Commit & Push ke `main`)
1. **Cek file yang berubah** dengan `git status` — pastikan **hanya file milik modulmu** yang berubah (jangan sampai tidak sengaja mengubah file anggota lain).
2. **Stage & Commit**:
   ```powershell
   git add <daftar-file-milikmu>
   git commit -m "feat(<nama-modul>): deskripsi singkat"
   ```
3. **Pull Rebase lagi sebelum Push** (karena teman lain mungkin baru saja push ke `main`):
   ```powershell
   git pull --rebase origin main
   ```
   - Jika muncul **conflict** saat `pull --rebase`:
     - Cek file yang conflict dengan `git status`.
     - Perbaiki bagian `<<<<<<<` / `=======` / `>>>>>>>` secara hati-hati, lalu jalankan `git add <file>` dan `git rebase --continue`.
     - Jika ragu dan ingin membatalkan rebase agar aman, jalankan `git rebase --abort` lalu koordinasi di grup.
   - Jika `stash pop` menimbulkan conflict, selesaikan dulu baru lanjutkan; jangan langsung `git stash drop` sebelum yakin perubahannya sudah masuk.
4. **Push ke `main`**:
   ```powershell
   git push origin main
   ```

### C. Larangan Keras Git (Jangan Pernah Dilakukan!)
- **DILARANG** `git push --force` atau `git push -f` ke `main` (bisa menghapus kerjaan teman satu tim).
- **DILARANG** `git reset --hard` sebelum memastikan tidak ada kode penting yang belum di-commit/stash.
- **DILARANG** mem-push file `.env`, `node_modules/`, `dist/`, atau `.venv/` (pastikan `.gitignore` tetap dipakai).
- Jangan menumpuk pekerjaan berhari-hari tanpa push — commit dan push secara bertahap tiap satu fitur kecil selesai dan lolos cek.

