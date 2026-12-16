import type {
  AuditItemRef,
  KategoriZonasi,
  LevelRisiko,
  PdcaRecommendations,
  RiskScaleRef,
  StatusBerkas,
} from "@/types/simpama";

export interface AuditScoreCalculation {
  skor: number;
  totalBobot: number;
  bobotTerpenuhi: number;
  belumTerpenuhi: AuditItemRef[];
}

/**
 * Hitung skor kelengkapan berkas RM:
 * Skor % = Sigma(nilai_item * bobot_item) / Sigma(bobot) * 100
 */
export function calculateAuditScore(
  itemsMap: Record<string, number>,
  auditItems: AuditItemRef[],
): AuditScoreCalculation {
  let totalBobot = 0;
  let bobotTerpenuhi = 0;
  const belumTerpenuhi: AuditItemRef[] = [];

  for (const item of auditItems) {
    totalBobot += item.bobot;
    const val = itemsMap[item.kode] === 1 ? 1 : 0;
    if (val === 1) {
      bobotTerpenuhi += item.bobot;
    } else {
      belumTerpenuhi.push(item);
    }
  }

  const rawSkor = totalBobot > 0 ? (bobotTerpenuhi / totalBobot) * 100 : 0;
  const skor = Math.round(rawSkor * 10) / 10;

  return {
    skor,
    totalBobot,
    bobotTerpenuhi,
    belumTerpenuhi,
  };
}

export function getAuditStatus(
  skor: number,
  batasLengkap = 80,
): StatusBerkas {
  return skor >= batasLengkap ? "Lengkap" : "Tidak Lengkap";
}

export function calculateLikelihood(
  pctTidakLengkap: number,
  totalAudits: number,
  scale?: Partial<RiskScaleRef>,
): number {
  const fallback = scale?.likelihood_default ?? 1;
  if (totalAudits <= 0) return fallback;
  if (pctTidakLengkap > 50) return scale?.likelihood_gt_50 ?? 5;
  if (pctTidakLengkap > 30) return scale?.likelihood_gt_30 ?? 4;
  if (pctTidakLengkap > 20) return scale?.likelihood_gt_20 ?? 3;
  if (pctTidakLengkap > 10) return scale?.likelihood_gt_10 ?? 2;
  return fallback;
}

export function getRiskLevel(
  skorRisiko: number,
  scale?: Partial<RiskScaleRef>,
): LevelRisiko {
  const batasTinggi = scale?.batas_tinggi ?? 15;
  const batasSedang = scale?.batas_sedang ?? 8;
  if (skorRisiko >= batasTinggi) return "Tinggi";
  if (skorRisiko >= batasSedang) return "Sedang";
  return "Rendah";
}

export function getZonasiCategory(
  rataSkor: number,
  jmlKasus: number,
  batasLengkap = 80,
  batasKuning = 70,
): KategoriZonasi {
  if (jmlKasus <= 0) return "Tidak ada data";
  if (rataSkor >= batasLengkap) return "Hijau";
  if (rataSkor >= batasKuning) return "Kuning";
  return "Merah";
}

export function calculateAngkaSC(
  jumlahSC: number,
  totalPersalinan: number,
): number {
  if (totalPersalinan <= 0) return 0;
  return Math.round((jumlahSC / totalPersalinan) * 1000) / 10;
}

export function buildPdcaTexts(input: {
  itemTerendahNama: string;
  itemTerendahPct: number;
  batasLengkap: number;
  rataSkor: number;
  pctLengkap: number;
  pctKetepatanKode: number;
}): PdcaRecommendations {
  const item = input.itemTerendahNama || "item kelengkapan RM";
  const itemPct = formatDecimal(input.itemTerendahPct);
  const batas = formatDecimal(input.batasLengkap);
  const rata = formatDecimal(input.rataSkor);
  const lengkap = formatDecimal(input.pctLengkap);
  const kode = formatDecimal(input.pctKetepatanKode);

  return {
    plan: `Prioritaskan perbaikan item terendah: ${item} (${itemPct}% lengkap). Target skor rata-rata >= ${batas}%.`,
    do: "Jalankan rencana mitigasi pada register risiko: sosialisasi, checklist, dan supervisi oleh PIC masing-masing unit.",
    check: `Audit ulang bulan berikutnya. Saat ini rata-rata skor ${rata}%, berkas lengkap ${lengkap}%, ketepatan kode ${kode}%.`,
    act: "Standarisasi praktik yang berhasil ke unit lain; eskalasi risiko level Tinggi ke Komite Mutu & Keselamatan Pasien.",
  };
}

export function formatDecimal(val: number, digits = 1): string {
  return val.toLocaleString("id-ID", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function formatPercent(val: number, digits = 1): string {
  return `${formatDecimal(val, digits)}%`;
}
