# PROMPT WEB — SIM-PAMA RS (v2)

> Cara pakai: paste seluruh teks di bawah garis ke AI pembuat web (Claude, Lovable, v0, Bolt, Cursor, dll.). Melampirkan `SIMPAMA_RS_Prototype_2.xlsx` itu bagus, tapi semua data penting sudah ada di dalam prompt, jadi tetap jalan kalau file gagal terbaca.

---

Kamu adalah product designer dan front-end engineer senior. Bangun **aplikasi web lengkap, fungsional, dan menarik secara visual** bernama **SIM-PAMA RS** (Sistem Informasi Monitoring Mutu & Kesiapan Akreditasi Maternal-Neonatal). Ini versi web dari prototipe Excel dengan 8 sheet (Menu, Master, Input Audit, Kodifikasi, Rekap Statistik, Risiko Akreditasi, Data Geo, Dashboard). Semua logika dan rumus Excel harus berjalan sama di web. Seluruh teks antarmuka berbahasa Indonesia.

Ini bukan sekadar tampilan: setiap tombol harus berfungsi, setiap angka dihitung dari data, dan hasilnya harus terasa seperti produk yang dibuat serius oleh tim, bukan template.

---

## 1. KONTEKS
- Pengguna: petugas rekam medis, koder, komite mutu/PMKP, kepala ruang VK, kamar operasi, dan perinatologi.
- Tujuan: mengaudit kelengkapan berkas rekam medis (RM) kasus maternal-neonatal (SC dan asfiksia), memvalidasi kode ICD-10, menghitung statistik, memetakan risiko ke standar akreditasi, memetakan asal pasien per kecamatan (zonasi, ekspor ke QGIS), dan menghasilkan rekomendasi tindak lanjut siklus PDCA.
- Alur: **INPUT** (audit + kodifikasi) → **PROSES** (rekap statistik + register risiko) → **OUTPUT** (dashboard + data peta QGIS).
- Data awal adalah data dummy. Nama RS, unit, dan periode bisa diubah pengguna.

## 2. TECH STACK & ATURAN TEKNIS
- React + Vite + TypeScript + Tailwind CSS. State pakai Zustand atau Context. Chart pakai Recharts (atau ECharts). Ikon pakai Lucide/Phosphor (BUKAN emoji). Peta: SVG skematik buatan sendiri, Leaflet hanya jika pengguna mengunggah GeoJSON.
- **Tanpa backend.** Data disimpan di `localStorage` (bungkus try/catch; jika gagal, tetap jalan di memori). Ada tombol "Reset ke data contoh" dan "Mulai dari kosong".
- Semua nilai turunan (skor, status, rekap, likelihood, level risiko, kategori peta, KPI, teks PDCA) dihitung **reaktif** dari data input. Jangan hardcode.
- Satu sumber data (single source of truth); perubahan di satu modul langsung tampil di modul lain.
- Responsif: desktop utama, nyaman di tablet dan HP (tabel lebar bisa di-scroll horizontal dengan kolom kode RM yang menempel/sticky).
- Hasil akhir bisa dijalankan dengan `npm install && npm run dev`, atau satu file HTML mandiri jika diminta.

## 3. STRUKTUR APLIKASI
Sidebar kiri (bisa diciutkan) + header atas (nama RS, unit, periode, tombol mode terang/gelap, tombol ekspor). Menu:
1. Beranda
2. Data Acuan
3. Audit Berkas RM
4. Kodifikasi ICD-10
5. Rekap & Statistik
6. Risiko & Akreditasi
7. Peta Zonasi
8. Dashboard

Di sidebar, tiap menu memiliki badge jenis kecil (ACUAN / INPUT / PROSES / OUTPUT) dan indikator jumlah (mis. "26 berkas", "12 risiko").
Tambahkan **Command palette (Ctrl/Cmd+K)** untuk pindah halaman dan aksi cepat ("Tambah berkas", "Ekspor CSV QGIS").

## 4. DATA ACUAN (semua bisa ditambah, diedit, dihapus; dengan konfirmasi dan batal)
**A. Parameter**
- Nama RS: "RS [Isi Nama RS]" · Unit diaudit: "Kamar Bersalin (VK) & Kamar Operasi" · Periode: "Triwulan III 2026 (data dummy)"
- Batas skor berkas "Lengkap" = 80 (%) · Total persalinan periode = 120 · Jumlah persalinan SC = 38 · Batas kategori Kuning pada peta (skor rata-rata) = 70

**B. Item audit (12)**
| Kode | Item | Komponen | Bobot | Dampak | Standar Akreditasi Terkait | Risiko jika tidak terpenuhi |
|---|---|---|---|---|---|---|
| I1 | Identitas pasien lengkap | Kelengkapan | 2 | 3 | MIRM – identifikasi & kelengkapan RM | Salah identifikasi pasien; data tidak dapat ditelusuri |
| I2 | Asesmen awal ≤24 jam | Ketepatan Waktu | 3 | 4 | AP – Asesmen Pasien | Keterlambatan deteksi risiko; asesmen tidak tepat waktu |
| I3 | Informed consent tindakan | Aspek Legal | 3 | 5 | HPK – Persetujuan tindakan | Tindakan tanpa persetujuan sah; risiko hukum |
| I4 | Partograf terisi | Kelengkapan | 3 | 4 | AP/PP – Asuhan pasien persalinan | Keterlambatan deteksi kemajuan persalinan abnormal |
| I5 | Laporan operasi/persalinan | Kelengkapan | 3 | 4 | PAB – Pelayanan anestesi & bedah | Tindakan tidak terdokumentasi; tidak dapat dipertanggungjawabkan |
| I6 | Skor Apgar tercatat | Kelengkapan | 3 | 4 | PP – Asuhan neonatus | Kondisi bayi lahir tidak terpantau; penilaian asfiksia tidak valid |
| I7 | Catatan resusitasi neonatus | Kelengkapan | 2 | 4 | PP – Asuhan neonatus | Tindakan resusitasi tidak terdokumentasi; mutu tidak dapat dievaluasi |
| I8 | Catatan perkembangan harian (CPPT) | Kelengkapan | 2 | 3 | PP – Integrasi & kesinambungan asuhan | Kesinambungan asuhan terganggu |
| I9 | Diagnosis ditulis jelas & sesuai | Keakuratan | 3 | 4 | MIRM – kodifikasi & kelengkapan RM | Kode ICD salah; klaim INA-CBG tidak sesuai |
| I10 | Resume medis terisi | Kelengkapan | 3 | 4 | MIRM – resume medis pasien pulang | Informasi pasien pulang tidak lengkap; kontinuitas pelayanan terganggu |
| I11 | Tanda tangan & nama DPJP | Aspek Legal | 2 | 4 | MIRM – autentikasi dokumen | Dokumen tidak sah secara hukum |
| I12 | RM kembali ≤2x24 jam setelah pulang | Ketepatan Waktu | 2 | 3 | PMKP – indikator mutu waktu pengembalian RM | Klaim tertunda; berkas tidak siap saat survei |

Komponen valid: Kelengkapan, Keakuratan, Ketepatan Waktu, Aspek Legal. Jika item audit ditambah/dihapus/diubah bobotnya, form audit, rekap, dan register risiko ikut menyesuaikan otomatis.

**C. Diagnosis prioritas & kode ICD-10 acuan:** Perdarahan postpartum (atonia uteri) O72.1 · Preeklamsia berat O14.1 · Preeklamsia ringan–sedang O14.0 · Ketuban pecah dini O42.9 · Disproporsi sefalopelvik O33.9 · Bekas luka uterus (riwayat SC) O34.2 · Asfiksia lahir berat P21.0 · Asfiksia lahir ringan/sedang P21.1 · BBLR (1000–2499 g) P07.1 · Prematur (lainnya) P07.3. Beri catatan kecil: "Verifikasi dengan ICD-10 resmi sebelum dipakai".

**D. Kecamatan (kode = kunci join QGIS):** KEC01 Depok · KEC02 Mlati · KEC03 Ngaglik · KEC04 Gamping · KEC05 Godean · KEC06 Kalasan · KEC07 Berbah · KEC08 Sleman

**E. Skala risiko (bisa diedit):** Skor ≥ 15 = Tinggi; ≥ 8 = Sedang; selain itu Rendah. Likelihood: 5 jika % tidak lengkap > 50%; 4 jika > 30%; 3 jika > 20%; 2 jika > 10%; selain itu 1. Jika belum ada berkas diaudit, Likelihood = 1.

## 5. MODUL AUDIT BERKAS RM (input utama, CRUD lengkap)
Tabel: No (otomatis), Kode RM (anonim), Tgl Pulang, Kasus (SC/Asfiksia), Kecamatan Asal, Risiko Tinggi? (Ya/Tidak), 12 kolom item (1 = ada/lengkap, 0 = tidak ada), **Skor (%)**, **Status**.

Rumus:
- `Skor % = Σ(nilai_item × bobot_item) ÷ Σ(bobot) × 100`
- `Status = "Lengkap"` jika skor ≥ batas Lengkap (80), selain itu `"Tidak Lengkap"`.

**Wajib ada:**
- Tombol **"+ Tambah Berkas"** → drawer form dari kanan: kode RM, tanggal pulang, kasus (segmented control), kecamatan (dropdown), risiko tinggi (toggle), dan 12 checklist item dikelompokkan per komponen, tiap item menampilkan bobot dan tooltip standar akreditasi. Tersedia tombol "Centang semua" dan "Kosongkan". **Skor, status, dan progress bar berwarna tampil live** saat checklist berubah, termasuk daftar "Item yang belum terpenuhi".
- Validasi: kode RM wajib dan unik, tanggal wajib, kasus dan kecamatan wajib. Pesan error jelas di bawah field. Tombol Simpan nonaktif sampai valid.
- Tombol **Batal** (konfirmasi jika ada perubahan belum disimpan), **Reset form**, **Simpan**, dan **Simpan & tambah lagi**. Esc = batal, Ctrl+Enter = simpan.
- **Edit** per baris (form yang sama, terisi data lama), **Duplikat**, **Hapus** per baris (dialog konfirmasi + toast **"Batalkan"** selama 6 detik).
- **Edit cepat inline**: klik sel item untuk toggle 1/0, skor dan status langsung berubah dengan animasi.
- **Hapus massal**: checkbox per baris, pilih semua, bar aksi melayang "N dipilih · Hapus · Ekspor". Tombol "Kosongkan semua data" dengan konfirmasi ganda (ketik HAPUS).
- Pencarian, filter (kasus, kecamatan, status, risiko tinggi, rentang tanggal), urut kolom, paginasi atau virtual scroll, tidak dibatasi 50 baris.
- **Impor CSV/XLSX** (unduh template, pratinjau, validasi baris bermasalah dengan laporan error per baris) dan **Ekspor CSV/XLSX**.
- Sel 1 = hijau lembut, sel 0 = merah lembut; badge status berwarna; baris risiko tinggi diberi penanda kecil.

## 6. MODUL KODIFIKASI ICD-10
Tabel: No, Kode RM, Kasus (otomatis dari Audit), Diagnosis di Resume (dropdown dari Data Acuan C), Kode ICD-10 Tertulis (input, otomatis huruf besar), Kode ICD-10 Benar (lookup otomatis; jika tidak ditemukan tampil "tidak ditemukan"), **Status**: "Sesuai" jika tertulis = benar, "Tidak Sesuai" jika beda, kosong jika salah satu belum diisi.
- Tiap berkas di Audit otomatis muncul di sini (relasi via Kode RM). Hapus berkas di Audit → baris kodifikasi ikut terhapus (dengan peringatan).
- Tambah/edit/hapus/batal/undo sama seperti Audit. Input kode punya autosuggest dari kode acuan.
- Kartu ringkasan: jumlah Sesuai, Tidak Sesuai, belum diisi, dan **% ketepatan kode** = Sesuai ÷ (Sesuai + Tidak Sesuai) sebagai gauge/donut.
- Baris "Tidak Sesuai" di-highlight dengan perbandingan "tertulis → seharusnya" (mis. `O42.0 → O42.9`).

## 7. REKAP & STATISTIK (otomatis, tanpa input)
- **A. Kelengkapan per item**: Kode, Item, Komponen, Bobot, Jml Lengkap, Jml Berkas Diaudit, % Lengkap, Keterangan ("Baik" jika ≥ batas, "Perlu Perbaikan" jika di bawah). Tabel dengan bar inline + bar chart horizontal dengan garis target.
- **B. Ringkasan skor**: jumlah berkas diaudit, rata-rata, tertinggi, terendah, simpangan baku (sampel), jumlah Lengkap, jumlah Tidak Lengkap, % berkas lengkap, % ketepatan kode ICD-10, **Angka SC** = SC ÷ total persalinan, % RM kembali ≤2x24 jam (= % lengkap item I12).
- **C. Perbandingan per kasus** (SC vs Asfiksia): jml berkas, rata-rata skor, berkas lengkap, % lengkap. Grafik berdampingan.
- **D. Kelengkapan per komponen** (rata-rata % lengkap item per komponen): radar atau bar.
- Ekspor tabel ke CSV, dan cetak/PDF.

## 8. RISIKO & AKREDITASI
Register risiko, 1 baris per item audit. Kolom: Kode, Risiko jika tidak terpenuhi, Standar Akreditasi, % Tidak Lengkap (= 1 − % lengkap), Likelihood (otomatis), Dampak (dari Data Acuan), **Skor = Likelihood × Dampak**, **Level** (Tinggi/Sedang/Rendah), Rencana Mitigasi, PIC, Tenggat, Status Tindak Lanjut (Belum / Proses / Selesai).
- Kolom Rencana Mitigasi, PIC, Tenggat, Status bisa diedit inline (tombol Simpan/Batal per baris); status berupa dropdown berwarna.
- **Matriks risiko 5×5** (Likelihood × Dampak) berwarna hijau–kuning–merah, tiap sel menampilkan kode risiko yang jatuh di situ (chip kecil; hover = detail). Tiga kartu jumlah Tinggi / Sedang / Rendah.
- Filter level, PIC, status. Penanda tenggat terlewat (merah) atau ≤14 hari (kuning), dihitung dari tanggal hari ini.
- Tambah risiko manual (baris kustom di luar 12 item) dan hapus baris kustom.
- Data mitigasi awal (kode · mitigasi · PIC · tenggat · status):
  - I1 · Verifikasi identitas saat pendaftaran; stiker label seragam · Petugas Pendaftaran · 2026-11-30 · Proses
  - I2 · Checklist asesmen awal di VK; pengingat 24 jam · Kepala Ruang VK · 2026-12-15 · Belum
  - I3 · Konseling informed consent sebelum SC; audit mingguan · Komite Medik · 2026-12-30 · Selesai
  - I4 · Pelatihan pengisian partograf bidan; partograf wajib di map pasien · Bidan Koordinator · 2027-01-14 · Proses
  - I5 · Template laporan operasi wajib diisi sebelum pasien keluar OK · Kepala Kamar Operasi · 2026-11-30 · Belum
  - I6 · Form Apgar di ruang bayi; verifikasi bidan senior · Kepala Perinatologi · 2026-12-15 · Proses
  - I7 · Lembar resusitasi neonatus standar; simulasi tahunan · Kepala Perinatologi · 2026-12-30 · Belum
  - I8 · Format CPPT terintegrasi; supervisi harian · Kepala Ruang Nifas · 2027-01-14 · Selesai
  - I9 · Koder memvalidasi diagnosis dengan DPJP; sosialisasi ICD-10 · Koder / Komite RM · 2026-11-30 · Proses
  - I10 · Resume wajib sebelum pasien pulang (checklist pulang) · DPJP / Kepala Instalasi · 2026-12-15 · Belum
  - I11 · Tanda tangan elektronik/stempel DPJP; cek saat verifikasi · Komite RM · 2026-12-30 · Belum
  - I12 · Monitoring harian pengembalian RM; reminder ke ruangan · Unit Rekam Medis · 2027-01-14 · Proses
- Catatan di halaman: pemetaan standar memakai istilah umum SNARS (MIRM, AP, PP, HPK, PAB, PMKP), sesuaikan dengan standar yang berlaku di RS.

## 9. PETA ZONASI (GEO)
Tabel per kecamatan (otomatis dari Audit): KODE_WILAYAH, KECAMATAN, JML_KASUS, RATA_SKOR, JML_TIDAK_LENGKAP, JML_RISIKO_TINGGI, PCT_TIDAK_LENGKAP, KATEGORI, plus baris TOTAL.
- KATEGORI: **Hijau** jika RATA_SKOR ≥ batas Lengkap (80); **Kuning** jika ≥ batas Kuning (70); **Merah** jika di bawahnya; "Tidak ada data" jika JML_KASUS = 0.
- Visual: **peta skematik 8 kecamatan** (tile-map hex/blok atau poligon SVG sederhana yang mirip susunan wilayah, bukan peta dunia generik), diwarnai sesuai kategori, label nama + skor, tooltip detail saat hover/klik, legenda. Tersedia pilihan pewarnaan berdasarkan RATA_SKOR atau JML_RISIKO_TINGGI. Opsional: unggah GeoJSON batas kecamatan untuk choropleth Leaflet.
- Tombol **"Ekspor CSV untuk QGIS"** (header persis seperti kolom di atas, UTF-8) dan panel langkah QGIS:
  1. Siapkan layer batas kecamatan (BPS / Ina-Geoportal) dengan atribut kode/nama yang cocok.
  2. Simpan CSV, lalu Layer > Add Layer > Add Delimited Text Layer (tanpa geometri).
  3. Klik dua kali layer kecamatan > Joins > tambahkan CSV (join field = KODE_WILAYAH atau KECAMATAN).
  4. Symbology > Graduated, kolom RATA_SKOR atau JML_RISIKO_TINGGI, gradasi hijau–merah.
  5. Tambahkan titik lokasi RS, lalu Project > New Print Layout (judul, legenda, skala, arah utara).

## 10. DASHBOARD
- Header: nama RS · unit · periode.
- **6 kartu KPI**: Berkas diaudit · Rata-rata skor (%) · % Berkas lengkap · % Ketepatan kode ICD-10 · Risiko level Tinggi · Item dengan kelengkapan terendah (nama + %). Angka menghitung naik saat load; ada mini-sparkline atau bar target; warna berubah sesuai ambang.
- **3–4 grafik**: (1) % kelengkapan per item (bar horizontal, urut terendah, garis target); (2) Lengkap vs Tidak Lengkap per kasus; (3) distribusi level risiko atau matriks mini; (4) tren rata-rata skor per bulan dari tanggal pulang.
- **Ringkasan Peta Zonasi**: jumlah kecamatan Merah/Kuning/Hijau, total kasus risiko tinggi, mini-peta.
- **Rekomendasi PDCA** (teks otomatis):
  - PLAN: "Prioritaskan perbaikan item terendah: {item} ({x}% lengkap). Target skor rata-rata ≥ {batas}%."
  - DO: "Jalankan rencana mitigasi pada register risiko: sosialisasi, checklist, dan supervisi oleh PIC masing-masing unit."
  - CHECK: "Audit ulang bulan berikutnya. Saat ini rata-rata skor {x}, berkas lengkap {y}%, ketepatan kode {z}%."
  - ACT: "Standarisasi praktik yang berhasil ke unit lain; eskalasi risiko level Tinggi ke Komite Mutu & Keselamatan Pasien."
  Tampilkan sebagai empat langkah siklus dengan warna berbeda.
- Tombol Cetak / Unduh PDF.

## 11. DATA CONTOH (seed, 26 berkas)
Format: `KodeRM | TglPulang | Kasus | Kecamatan | RisikoTinggi | I1..I12 (12 digit 1/0) | Diagnosis di resume | Kode tertulis`
```
P-0001|2026-07-04|SC|Gamping|Tidak|111111111010|Perdarahan postpartum (atonia uteri)|O72.1
P-0002|2026-07-07|Asfiksia|Sleman|Ya|111011111100|BBLR (1000–2499 g)|P07.0
P-0003|2026-07-10|Asfiksia|Gamping|Ya|101101101111|Asfiksia lahir ringan/sedang|P21.1
P-0004|2026-07-14|SC|Gamping|Tidak|101101100110|Disproporsi sefalopelvik|O33.9
P-0005|2026-07-18|Asfiksia|Kalasan|Tidak|111101010111|Asfiksia lahir berat|P21.0
P-0006|2026-07-21|SC|Sleman|Tidak|111011111111|Preeklamsia berat|O14.1
P-0007|2026-07-24|SC|Depok|Tidak|011111101011|Ketuban pecah dini|O42.9
P-0008|2026-07-28|SC|Gamping|Tidak|011001000110|Ketuban pecah dini|O42.0
P-0009|2026-07-31|SC|Godean|Tidak|111111000110|Disproporsi sefalopelvik|O33.9
P-0010|2026-08-04|SC|Depok|Tidak|111011011011|Preeklamsia ringan–sedang|O14.0
P-0011|2026-08-09|SC|Berbah|Ya|101101011100|Ketuban pecah dini|O42.9
P-0012|2026-08-11|SC|Depok|Ya|110110011001|Disproporsi sefalopelvik|O33.9
P-0013|2026-08-15|SC|Sleman|Tidak|111011011110|Ketuban pecah dini|O42.9
P-0014|2026-08-17|SC|Mlati|Tidak|111011011110|Preeklamsia ringan–sedang|O14.0
P-0015|2026-08-21|SC|Depok|Tidak|111010101111|Ketuban pecah dini|O42.0
P-0016|2026-08-26|Asfiksia|Mlati|Ya|110111101101|Asfiksia lahir berat|P21.0
P-0017|2026-08-29|Asfiksia|Kalasan|Tidak|011100111111|Asfiksia lahir berat|P21.0
P-0018|2026-08-31|SC|Sleman|Tidak|111010011101|Bekas luka uterus (riwayat SC)|O34.2
P-0019|2026-09-04|SC|Depok|Tidak|101110110111|Preeklamsia berat|O14.9
P-0020|2026-09-09|Asfiksia|Mlati|Ya|111111101011|Asfiksia lahir ringan/sedang|P21.1
P-0021|2026-09-13|Asfiksia|Ngaglik|Tidak|101111000111|Asfiksia lahir berat|P21.9
P-0022|2026-09-14|Asfiksia|Sleman|Tidak|011111111101|Asfiksia lahir ringan/sedang|P21.1
P-0023|2026-09-19|Asfiksia|Gamping|Ya|101101111110|BBLR (1000–2499 g)|P07.0
P-0024|2026-09-22|Asfiksia|Depok|Tidak|111110111101|Asfiksia lahir ringan/sedang|P21.1
P-0025|2026-09-27|Asfiksia|Godean|Tidak|111001101111|Asfiksia lahir berat|P21.0
P-0026|2026-08-15|SC|Kalasan|Ya|101011100011|Asfiksia lahir berat|R21.9
```
**Angka acuan untuk uji kebenaran** (hasil harus persis sama dengan Excel): 26 berkas diaudit · rata-rata skor ≈ **72,7%** · berkas Lengkap = **5** (P-0001, P-0006, P-0020, P-0022, P-0024) → **19,2%** lengkap · kode ICD Sesuai = **19** dari 26 → **73,1%** · tidak sesuai: P-0002, P-0008, P-0015, P-0019, P-0021, P-0023, P-0026 · Angka SC = 38 ÷ 120 = **31,7%** · skor tertinggi 90,3 (P-0006), terendah 45,2 (P-0008).

Sediakan tombol "Muat data contoh" dan "Mulai dari kosong".

## 12. KUALITAS INTERAKSI
- Tidak ada tombol mati, placeholder, atau "Lorem ipsum".
- Setiap tambah/ubah/hapus memberi umpan balik: toast sukses/error, konfirmasi untuk aksi destruktif, dan Undo.
- Empty state yang informatif (ilustrasi SVG sederhana + tombol aksi) saat data kosong; skeleton halus saat memuat.
- Keyboard-friendly (Tab, Enter, Esc, Ctrl+K), label form jelas, fokus terlihat, kontras WCAG AA.
- Ekspor semua data ke satu file `.xlsx` bersusunan sheet seperti aslinya, dan impor kembali.
- Tur singkat "Mulai di sini" 4 langkah untuk pengguna pertama kali (bisa dilewati, tidak muncul lagi setelahnya).

## 13. ARAH DESAIN — MENARIK, BERWARNA, TIDAK TERLIHAT SEPERTI HASIL AI
**Konsep visual:** "klinik modern yang hangat". Perpaduan ketelitian dokumen medis (grid rapi, angka tegas, garis tipis) dengan kehangatan layanan ibu dan bayi (warna lembut, bentuk membulat sedikit). Bukan dashboard SaaS biru-ungu generik.

**Palet (berwarna, terkoordinasi, dipakai konsisten sebagai token CSS):**
- Teal tua `#0F5C63` (sidebar, judul), teal `#14808A`, teal muda `#D6EEEF`
- Coral `#E4572E` (aksi utama, sorotan), rose `#F6C9C0` (aksen ibu-bayi), mustard `#E9B44C` (peringatan), hijau daun `#3E9B6B` (baik), merah bata `#C0392B` (tinggi/tidak lengkap)
- Latar krem `#FBF6EE`, kartu `#FFFFFF`, teks `#1F2A2E`, garis `#E6DDD0`
- Semantik konsisten di seluruh app: Hijau = Lengkap/Baik/Rendah/Sesuai, Kuning = Sedang/Perlu perhatian, Merah = Tidak Lengkap/Tinggi/Tidak Sesuai.
- Mode gelap yang tetap berwarna (teal gelap + krem hangat untuk teks), bukan sekadar hitam-putih. Hormati `prefers-color-scheme`.

**Tipografi:** judul berkarakter (*Fraunces*, *Bricolage Grotesque*, atau *DM Serif Display*) + isi bersih (*Instrument Sans*, *Figtree*, atau *Source Sans 3*), angka pakai `tabular-nums`. Jangan Inter/Roboto/Arial saja. Skala tipografi jelas: satu judul besar per halaman, label kecil kapital berspasi untuk kategori.

**Elemen khas (supaya punya identitas):**
- Logo monogram "SP" sederhana buatan sendiri, dengan bentuk abstrak ibu-bayi atau tanda plus yang dilembutkan.
- Pola tipis latar (garis grid halus atau titik) di header halaman, bukan gradien.
- Kartu KPI dengan pita warna di sisi kiri, angka besar, dan label kecil; ukuran kartu bervariasi (satu kartu "hero" lebih besar).
- Beranda: hero dengan judul hangat, ringkasan kondisi periode ini ("26 berkas diaudit · 5 lengkap · 7 kode perlu dikoreksi"), dan kartu navigasi 7 modul bergaya "map folder" dengan badge jenis; diagram alur Input → Proses → Output sebagai garis bersambung bernomor.
- Tabel padat dan rapi seperti aplikasi kerja sungguhan: header menempel, zebra sangat tipis, baris hover jelas, angka rata kanan.
- Badge status berbentuk pil dengan titik warna kecil. Matriks risiko dan peta zonasi sebagai "visual tanda tangan" aplikasi, dibuat dengan perhatian ekstra.

**Hindari tanda-tanda "buatan AI":**
- Tanpa gradien ungu-biru, glassmorphism, blur berlebihan, glow neon, atau kartu seragam dengan radius 24px dan bayangan tebal.
- Tanpa emoji sebagai ikon, tanpa kalimat marketing generik ("Revolusi…", "Powered by AI", "Seamless", "Unlock insights"), tanpa statistik palsu yang terlalu bulat.
- Tanpa layout simetris monoton: variasikan ukuran, grid asimetris, hierarki jelas (satu elemen dominan per layar), whitespace disengaja.
- Radius kecil–sedang (6–10px), border 1px hangat atau bayangan sangat tipis, ikon garis konsisten.
- Copywriting singkat, spesifik, natural, seperti dibuat tim RS: "Tambah berkas audit", "Berkas belum lengkap", "7 kode perlu dikoreksi".
- Animasi fungsional saja (transisi 150–250ms, angka KPI menghitung naik, drawer geser, toast masuk halus); hormati `prefers-reduced-motion`.

## 14. HASIL YANG DIHARAPKAN
1. Aplikasi lengkap semua modul di atas, struktur folder rapi, dan petunjuk menjalankan.
2. Setelah selesai, **uji sendiri**: (a) angka acuan di bagian 11 cocok persis, (b) tambah/edit/hapus/batal/undo berfungsi di tiap modul, (c) ubah satu checklist di Audit lalu pastikan Kodifikasi, Rekap, Risiko, Geo, dan Dashboard ikut berubah, (d) tampilan baik di desktop dan HP, terang dan gelap, (e) tidak ada error di console.
3. Jika ada hal ambigu, ambil asumsi paling masuk akal dan tulis di akhir; jangan berhenti untuk bertanya.