export type KomponenAudit =
  | "Kelengkapan"
  | "Keakuratan"
  | "Ketepatan Waktu"
  | "Aspek Legal";

export type KasusType = string;

export type StatusBerkas = "Lengkap" | "Tidak Lengkap";

export type StatusKoding = "Sesuai" | "Tidak Sesuai" | "";

export type LevelRisiko = "Tinggi" | "Sedang" | "Rendah";

export type StatusTindakLanjut = "Belum" | "Proses" | "Selesai";

export type KategoriZonasi = "Hijau" | "Kuning" | "Merah" | "Tidak ada data";

export interface ParameterRef {
  id: string;
  nama_rs: string;
  unit: string;
  periode: string;
  batas_lengkap: number;
  total_persalinan: number;
  jumlah_sc: number;
  batas_kuning: number;
}

export interface AuditItemRef {
  id: string;
  kode: string;
  item: string;
  komponen: KomponenAudit;
  bobot: number;
  dampak: number;
  standar: string;
  risiko: string;
  urutan?: number;
}

export interface DiagnosisRef {
  id: string;
  nama: string;
  kode_icd10: string;
}

export interface DistrictRef {
  id: string;
  kode_wilayah: string;
  nama: string;
}

export interface RiskScaleRef {
  id: string;
  batas_tinggi: number;
  batas_sedang: number;
  likelihood_gt_50: number;
  likelihood_gt_30: number;
  likelihood_gt_20: number;
  likelihood_gt_10: number;
  likelihood_default: number;
}

export interface AuditRecord {
  id: string;
  kode_rm: string;
  tgl_pulang: string;
  kasus: KasusType;
  kecamatan: string;
  risiko_tinggi: boolean;
  items: Record<string, number>;
  skor: number;
  status: StatusBerkas;
  created_at?: string;
  updated_at?: string;
}

export interface CodingRecord {
  id: string;
  kode_rm: string;
  kasus: KasusType;
  diagnosis_resume: string;
  kode_tertulis: string;
  kode_benar: string;
  status: StatusKoding;
  created_at?: string;
  updated_at?: string;
}

export interface RiskRecord {
  id: string;
  kode: string;
  risiko: string;
  standar: string;
  pct_tidak_lengkap: number;
  likelihood: number;
  dampak: number;
  skor_risiko: number;
  level: LevelRisiko;
  mitigasi: string;
  pic: string;
  tenggat: string;
  status: StatusTindakLanjut;
  is_custom?: boolean;
}

export interface GeoRow {
  kode_wilayah: string;
  kecamatan: string;
  jml_kasus: number;
  jml_hipoglikemia?: number;
  jml_ikterus?: number;
  jml_asfiksia?: number;
  rata_skor: number;
  jml_tidak_lengkap: number;
  jml_risiko_tinggi: number;
  pct_tidak_lengkap: number;
  kategori: KategoriZonasi;
}

export interface ItemCompletenessRow {
  kode: string;
  item: string;
  komponen: KomponenAudit;
  bobot: number;
  jml_lengkap: number;
  jml_diaudit: number;
  pct_lengkap: number;
  keterangan: "Baik" | "Perlu Perbaikan";
}

export interface CaseComparisonRow {
  kasus: KasusType;
  jml_berkas: number;
  rata_skor: number;
  jml_lengkap: number;
  pct_lengkap: number;
}

export interface ComponentCompletenessRow {
  komponen: KomponenAudit;
  pct_lengkap: number;
  jumlah_item: number;
}

export interface StatsSummary {
  item_completeness: ItemCompletenessRow[];
  score_summary: {
    jml_berkas: number;
    rata_skor: number;
    skor_tertinggi: number;
    skor_terendah: number;
    simpangan_baku: number;
    jml_lengkap: number;
    jml_tidak_lengkap: number;
    pct_lengkap: number;
    pct_ketepatan_kode: number;
    angka_sc: number;
    pct_rm_kembali_48j: number;
  };
  case_comparison: CaseComparisonRow[];
  component_completeness: ComponentCompletenessRow[];
}

export interface MonthlyTrendPoint {
  bulan: string;
  rata_skor: number;
  jml_berkas: number;
}

export interface PdcaRecommendations {
  plan: string;
  do: string;
  check: string;
  act: string;
}

export interface DashboardSummary {
  params: ParameterRef;
  kpis: {
    jml_berkas: number;
    rata_skor: number;
    pct_lengkap: number;
    pct_ketepatan_kode: number;
    risiko_tinggi_count: number;
    item_terendah_kode: string;
    item_terendah_nama: string;
    item_terendah_pct: number;
    angka_sc: number;
  };
  monthly_trend: MonthlyTrendPoint[];
  geo_summary: {
    hijau: number;
    kuning: number;
    merah: number;
    kosong: number;
    total_risiko_tinggi: number;
  };
  pdca: PdcaRecommendations;
}

export interface SystemCounts {
  audits_count: number;
  audits_lengkap: number;
  audits_tidak_lengkap: number;
  rata_skor: number;
  pct_lengkap: number;
  codings_sesuai: number;
  codings_tidak_sesuai: number;
  codings_belum: number;
  pct_ketepatan_kode: number;
  risks_count: number;
  risks_tinggi: number;
  risks_sedang: number;
  risks_rendah: number;
  districts_count: number;
  diagnoses_count: number;
  audit_items_count: number;
  angka_sc: number;
  params: Omit<ParameterRef, "id">;
}

export interface SystemActionResult {
  message: string;
  counts: SystemCounts;
}
