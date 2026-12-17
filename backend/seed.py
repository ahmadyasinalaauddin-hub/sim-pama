"""Idempotent seed & reset utilities for SIM-PAMA RS.

Can be executed directly as CLI:
    python seed.py
or imported by routers (e.g. routers/system.py) via reset_to_seed() and clear_all_data().
"""

import asyncio
from datetime import datetime, timezone
import uuid

from lib.db import db, ensure_indexes

DEFAULT_PARAMS = {
    "id": "default-params",
    "nama_rs": "RS [Isi Nama RS]",
    "unit": "Kamar Bersalin (VK)",
    "periode": "Triwulan III 2026 (data dummy)",
    "batas_lengkap": 80.0,
    "total_persalinan": 120,
    "jumlah_sc": 38,
    "batas_kuning": 70.0,
}

DEFAULT_AUDIT_ITEMS = [
    {
        "id": "item-i1",
        "kode": "I1",
        "item": "Identitas pasien lengkap",
        "komponen": "Kelengkapan",
        "bobot": 2,
        "dampak": 3,
        "standar": "MIRM – identifikasi & kelengkapan RM",
        "risiko": "Salah identifikasi pasien; data tidak dapat ditelusuri",
        "urutan": 1,
    },
    {
        "id": "item-i2",
        "kode": "I2",
        "item": "Asesmen awal ≤24 jam",
        "komponen": "Ketepatan Waktu",
        "bobot": 3,
        "dampak": 4,
        "standar": "AP – Asesmen Pasien",
        "risiko": "Keterlambatan deteksi risiko; asesmen tidak tepat waktu",
        "urutan": 2,
    },
    {
        "id": "item-i3",
        "kode": "I3",
        "item": "Informed consent tindakan",
        "komponen": "Aspek Legal",
        "bobot": 3,
        "dampak": 5,
        "standar": "HPK – Persetujuan tindakan",
        "risiko": "Tindakan tanpa persetujuan sah; risiko hukum",
        "urutan": 3,
    },
    {
        "id": "item-i4",
        "kode": "I4",
        "item": "Partograf terisi",
        "komponen": "Kelengkapan",
        "bobot": 3,
        "dampak": 4,
        "standar": "AP/PP – Asuhan pasien persalinan",
        "risiko": "Keterlambatan deteksi kemajuan persalinan abnormal",
        "urutan": 4,
    },
    {
        "id": "item-i5",
        "kode": "I5",
        "item": "Laporan operasi/persalinan",
        "komponen": "Kelengkapan",
        "bobot": 3,
        "dampak": 4,
        "standar": "PAB – Pelayanan anestesi & bedah",
        "risiko": "Tindakan tidak terdokumentasi; tidak dapat dipertanggungjawabkan",
        "urutan": 5,
    },
    {
        "id": "item-i6",
        "kode": "I6",
        "item": "Skor Apgar tercatat",
        "komponen": "Kelengkapan",
        "bobot": 3,
        "dampak": 4,
        "standar": "PP – Asuhan neonatus",
        "risiko": "Kondisi bayi lahir tidak terpantau; penilaian asfiksia tidak valid",
        "urutan": 6,
    },
    {
        "id": "item-i7",
        "kode": "I7",
        "item": "Catatan resusitasi neonatus",
        "komponen": "Kelengkapan",
        "bobot": 2,
        "dampak": 4,
        "standar": "PP – Asuhan neonatus",
        "risiko": "Tindakan resusitasi tidak terdokumentasi; mutu tidak dapat dievaluasi",
        "urutan": 7,
    },
    {
        "id": "item-i8",
        "kode": "I8",
        "item": "Catatan perkembangan harian (CPPT)",
        "komponen": "Kelengkapan",
        "bobot": 2,
        "dampak": 3,
        "standar": "PP – Integrasi & kesinambungan asuhan",
        "risiko": "Kesinambungan asuhan terganggu",
        "urutan": 8,
    },
    {
        "id": "item-i9",
        "kode": "I9",
        "item": "Diagnosis ditulis jelas & sesuai",
        "komponen": "Keakuratan",
        "bobot": 3,
        "dampak": 4,
        "standar": "MIRM – kodifikasi & kelengkapan RM",
        "risiko": "Kode ICD salah; klaim INA-CBG tidak sesuai",
        "urutan": 9,
    },
    {
        "id": "item-i10",
        "kode": "I10",
        "item": "Resume medis terisi",
        "komponen": "Kelengkapan",
        "bobot": 3,
        "dampak": 4,
        "standar": "MIRM – resume medis pasien pulang",
        "risiko": "Informasi pasien pulang tidak lengkap; kontinuitas pelayanan terganggu",
        "urutan": 10,
    },
    {
        "id": "item-i11",
        "kode": "I11",
        "item": "Tanda tangan & nama DPJP",
        "komponen": "Aspek Legal",
        "bobot": 2,
        "dampak": 4,
        "standar": "MIRM – autentikasi dokumen",
        "risiko": "Dokumen tidak sah secara hukum",
        "urutan": 11,
    },
    {
        "id": "item-i12",
        "kode": "I12",
        "item": "RM kembali ≤2x24 jam setelah pulang",
        "komponen": "Ketepatan Waktu",
        "bobot": 2,
        "dampak": 3,
        "standar": "PMKP – indikator mutu waktu pengembalian RM",
        "risiko": "Klaim tertunda; berkas tidak siap saat survei",
        "urutan": 12,
    },
]

DEFAULT_DIAGNOSES = [
    # Ikterus Neonatorum (ICD-10 2019: P55, P58, P59)
    {"id": "diag-01", "nama": "Ikterus neonatorum, tidak spesifik", "kode_icd10": "P59.9"},
    {"id": "diag-02", "nama": "Ikterus neonatorum pada bayi prematur", "kode_icd10": "P59.0"},
    {"id": "diag-03", "nama": "Sindrom empedu kental (inspissated bile)", "kode_icd10": "P59.1"},
    {"id": "diag-04", "nama": "Ikterus neonatorum akibat kerusakan hepatoseluler", "kode_icd10": "P59.2"},
    {"id": "diag-05", "nama": "Ikterus neonatorum akibat inhibitor ASI", "kode_icd10": "P59.3"},
    {"id": "diag-06", "nama": "Ikterus neonatorum akibat sebab tertentu lainnya", "kode_icd10": "P59.8"},
    {"id": "diag-07", "nama": "Ikterus neonatorum akibat memar (bruising)", "kode_icd10": "P58.0"},
    {"id": "diag-08", "nama": "Ikterus neonatorum akibat perdarahan", "kode_icd10": "P58.1"},
    {"id": "diag-09", "nama": "Ikterus neonatorum akibat infeksi", "kode_icd10": "P58.2"},
    {"id": "diag-10", "nama": "Ikterus neonatorum akibat polisitemia", "kode_icd10": "P58.3"},
    {"id": "diag-11", "nama": "Ikterus neonatorum akibat obat/toksin ibu", "kode_icd10": "P58.4"},
    {"id": "diag-12", "nama": "Ikterus neonatorum akibat hemolisis berlebihan, tidak spesifik", "kode_icd10": "P58.9"},
    {"id": "diag-13", "nama": "Inkompatibilitas Rh pada janin dan bayi baru lahir", "kode_icd10": "P55.0"},
    {"id": "diag-14", "nama": "Inkompatibilitas ABO pada janin dan bayi baru lahir", "kode_icd10": "P55.1"},
    # Hipoglikemia Neonatal (ICD-10 2019: P70)
    {"id": "diag-15", "nama": "Hipoglikemia neonatal lainnya (other neonatal hypoglycaemia)", "kode_icd10": "P70.4"},
    {"id": "diag-16", "nama": "Hipoglikemia neonatal iatrogenik", "kode_icd10": "P70.3"},
    {"id": "diag-17", "nama": "Sindrom bayi dari ibu diabetes gestasional", "kode_icd10": "P70.0"},
    {"id": "diag-18", "nama": "Sindrom bayi dari ibu diabetes melitus", "kode_icd10": "P70.1"},
    {"id": "diag-19", "nama": "Diabetes melitus neonatal", "kode_icd10": "P70.2"},
    {"id": "diag-20", "nama": "Gangguan metabolisme karbohidrat transien neonatal lainnya", "kode_icd10": "P70.8"},
    {"id": "diag-21", "nama": "Gangguan metabolisme karbohidrat transien neonatal, tidak spesifik", "kode_icd10": "P70.9"},
    # Asfiksia Neonatorum (ICD-10 2019: P21)
    {"id": "diag-22", "nama": "Asfiksia lahir berat (severe birth asphyxia)", "kode_icd10": "P21.0"},
    {"id": "diag-23", "nama": "Asfiksia lahir ringan dan sedang (mild/moderate)", "kode_icd10": "P21.1"},
    {"id": "diag-24", "nama": "Asfiksia lahir, tidak spesifik", "kode_icd10": "P21.9"},
    # Kondisi Maternal & Neonatal Terkait VK (ICD-10 2019: O14-O82, P07-P36)
    {"id": "diag-25", "nama": "Berat lahir sangat rendah (<1000 g)", "kode_icd10": "P07.0"},
    {"id": "diag-26", "nama": "BBLR (1000–2499 g)", "kode_icd10": "P07.1"},
    {"id": "diag-27", "nama": "Bayi preterm lainnya", "kode_icd10": "P07.3"},
    {"id": "diag-28", "nama": "Sindrom gawat napas pada bayi baru lahir (RDS)", "kode_icd10": "P22.0"},
    {"id": "diag-29", "nama": "Sepsis bakterial bayi baru lahir, tidak spesifik", "kode_icd10": "P36.9"},
    {"id": "diag-30", "nama": "Preeklamsia ringan–sedang", "kode_icd10": "O14.0"},
    {"id": "diag-31", "nama": "Preeklamsia berat", "kode_icd10": "O14.1"},
    {"id": "diag-32", "nama": "Ketuban pecah dini, tidak spesifik", "kode_icd10": "O42.9"},
    {"id": "diag-33", "nama": "Disproporsi sefalopelvik, tidak spesifik", "kode_icd10": "O33.9"},
    {"id": "diag-34", "nama": "Bekas luka uterus (riwayat SC)", "kode_icd10": "O34.2"},
    {"id": "diag-35", "nama": "Perdarahan postpartum (atonia uteri)", "kode_icd10": "O72.1"},
    {"id": "diag-36", "nama": "Persalinan dengan seksio sesarea elektif", "kode_icd10": "O82.0"},
    {"id": "diag-37", "nama": "Persalinan dengan seksio sesarea emergensi", "kode_icd10": "O82.1"},
]

DEFAULT_DISTRICTS = [
    {"id": "kec-01", "kode_wilayah": "KEC01", "nama": "Danurejan"},
    {"id": "kec-02", "kode_wilayah": "KEC02", "nama": "Gedongtengen"},
    {"id": "kec-03", "kode_wilayah": "KEC03", "nama": "Gondokusuman"},
    {"id": "kec-04", "kode_wilayah": "KEC04", "nama": "Gondomanan"},
    {"id": "kec-05", "kode_wilayah": "KEC05", "nama": "Jetis"},
    {"id": "kec-06", "kode_wilayah": "KEC06", "nama": "Kotagede"},
    {"id": "kec-07", "kode_wilayah": "KEC07", "nama": "Kraton"},
    {"id": "kec-08", "kode_wilayah": "KEC08", "nama": "Mantrijeron"},
    {"id": "kec-09", "kode_wilayah": "KEC09", "nama": "Mergangsan"},
    {"id": "kec-10", "kode_wilayah": "KEC10", "nama": "Ngampilan"},
    {"id": "kec-11", "kode_wilayah": "KEC11", "nama": "Pakualaman"},
    {"id": "kec-12", "kode_wilayah": "KEC12", "nama": "Tegalrejo"},
    {"id": "kec-13", "kode_wilayah": "KEC13", "nama": "Umbulharjo"},
    {"id": "kec-14", "kode_wilayah": "KEC14", "nama": "Wirobrajan"},
]

DEFAULT_RISK_SCALE = {
    "id": "default-risk-scale",
    "batas_tinggi": 15,
    "batas_sedang": 8,
    "likelihood_gt_50": 5,
    "likelihood_gt_30": 4,
    "likelihood_gt_20": 3,
    "likelihood_gt_10": 2,
    "likelihood_default": 1,
}

DEFAULT_RISKS = [
    {
        "id": "risk-i1",
        "kode": "I1",
        "mitigasi": "Verifikasi identitas saat pendaftaran; stiker label seragam",
        "pic": "Petugas Pendaftaran",
        "tenggat": "2026-11-30",
        "status": "Proses",
        "is_custom": False,
    },
    {
        "id": "risk-i2",
        "kode": "I2",
        "mitigasi": "Checklist asesmen awal di VK; pengingat 24 jam",
        "pic": "Kepala Ruang VK",
        "tenggat": "2026-12-15",
        "status": "Belum",
        "is_custom": False,
    },
    {
        "id": "risk-i3",
        "kode": "I3",
        "mitigasi": "Konseling informed consent sebelum SC; audit mingguan",
        "pic": "Komite Medik",
        "tenggat": "2026-12-30",
        "status": "Selesai",
        "is_custom": False,
    },
    {
        "id": "risk-i4",
        "kode": "I4",
        "mitigasi": "Pelatihan pengisian partograf bidan; partograf wajib di map pasien",
        "pic": "Bidan Koordinator",
        "tenggat": "2027-01-14",
        "status": "Proses",
        "is_custom": False,
    },
    {
        "id": "risk-i5",
        "kode": "I5",
        "mitigasi": "Template laporan operasi wajib diisi sebelum pasien keluar OK",
        "pic": "Kepala Kamar Operasi",
        "tenggat": "2026-11-30",
        "status": "Belum",
        "is_custom": False,
    },
    {
        "id": "risk-i6",
        "kode": "I6",
        "mitigasi": "Form Apgar di ruang bayi; verifikasi bidan senior",
        "pic": "Kepala Perinatologi",
        "tenggat": "2026-12-15",
        "status": "Proses",
        "is_custom": False,
    },
    {
        "id": "risk-i7",
        "kode": "I7",
        "mitigasi": "Lembar resusitasi neonatus standar; simulasi tahunan",
        "pic": "Kepala Perinatologi",
        "tenggat": "2026-12-30",
        "status": "Belum",
        "is_custom": False,
    },
    {
        "id": "risk-i8",
        "kode": "I8",
        "mitigasi": "Format CPPT terintegrasi; supervisi harian",
        "pic": "Kepala Ruang Nifas",
        "tenggat": "2027-01-14",
        "status": "Selesai",
        "is_custom": False,
    },
    {
        "id": "risk-i9",
        "kode": "I9",
        "mitigasi": "Koder memvalidasi diagnosis dengan DPJP; sosialisasi ICD-10",
        "pic": "Koder / Komite RM",
        "tenggat": "2026-11-30",
        "status": "Proses",
        "is_custom": False,
    },
    {
        "id": "risk-i10",
        "kode": "I10",
        "mitigasi": "Resume wajib sebelum pasien pulang (checklist pulang)",
        "pic": "DPJP / Kepala Instalasi",
        "tenggat": "2026-12-15",
        "status": "Belum",
        "is_custom": False,
    },
    {
        "id": "risk-i11",
        "kode": "I11",
        "mitigasi": "Tanda tangan elektronik/stempel DPJP; cek saat verifikasi",
        "pic": "Komite RM",
        "tenggat": "2026-12-30",
        "status": "Belum",
        "is_custom": False,
    },
    {
        "id": "risk-i12",
        "kode": "I12",
        "mitigasi": "Monitoring harian pengembalian RM; reminder ke ruangan",
        "pic": "Unit Rekam Medis",
        "tenggat": "2027-01-14",
        "status": "Proses",
        "is_custom": False,
    },
]

# 26 seed rows from PRD §11:
# (kode_rm, tgl_pulang, kasus, kecamatan, risiko_tinggi, bits_i1_to_i12, diagnosis_resume, kode_tertulis)
RAW_SEED_ROWS = [
    ("P-0001", "2026-07-04", "SC", "Gamping", False, "111111111010", "Perdarahan postpartum (atonia uteri)", "O72.1"),
    ("P-0002", "2026-07-07", "Asfiksia", "Sleman", True, "111011111100", "BBLR (1000–2499 g)", "P07.0"),
    ("P-0003", "2026-07-10", "Asfiksia", "Gamping", True, "101101101111", "Asfiksia lahir ringan/sedang", "P21.1"),
    ("P-0004", "2026-07-14", "SC", "Gamping", False, "101101100110", "Disproporsi sefalopelvik", "O33.9"),
    ("P-0005", "2026-07-18", "Asfiksia", "Kalasan", False, "111101010111", "Asfiksia lahir berat", "P21.0"),
    ("P-0006", "2026-07-21", "SC", "Sleman", False, "111011111111", "Preeklamsia berat", "O14.1"),
    ("P-0007", "2026-07-24", "SC", "Depok", False, "011111101011", "Ketuban pecah dini", "O42.9"),
    ("P-0008", "2026-07-28", "SC", "Gamping", False, "011001000110", "Ketuban pecah dini", "O42.0"),
    ("P-0009", "2026-07-31", "SC", "Godean", False, "111111000110", "Disproporsi sefalopelvik", "O33.9"),
    ("P-0010", "2026-08-04", "SC", "Depok", False, "111011011011", "Preeklamsia ringan–sedang", "O14.0"),
    ("P-0011", "2026-08-09", "SC", "Berbah", True, "101101011100", "Ketuban pecah dini", "O42.9"),
    ("P-0012", "2026-08-11", "SC", "Depok", True, "110110011001", "Disproporsi sefalopelvik", "O33.9"),
    ("P-0013", "2026-08-15", "SC", "Sleman", False, "111011011110", "Ketuban pecah dini", "O42.9"),
    ("P-0014", "2026-08-17", "SC", "Mlati", False, "111011011110", "Preeklamsia ringan–sedang", "O14.0"),
    ("P-0015", "2026-08-21", "SC", "Depok", False, "111010101111", "Ketuban pecah dini", "O42.0"),
    ("P-0016", "2026-08-26", "Asfiksia", "Mlati", True, "110111101101", "Asfiksia lahir berat", "P21.0"),
    ("P-0017", "2026-08-29", "Asfiksia", "Kalasan", False, "011100111111", "Asfiksia lahir berat", "P21.0"),
    ("P-0018", "2026-08-31", "SC", "Sleman", False, "111010011101", "Bekas luka uterus (riwayat SC)", "O34.2"),
    ("P-0019", "2026-09-04", "SC", "Depok", False, "101110110111", "Preeklamsia berat", "O14.9"),
    ("P-0020", "2026-09-09", "Asfiksia", "Mlati", True, "111111101011", "Asfiksia lahir ringan/sedang", "P21.1"),
    ("P-0021", "2026-09-13", "Asfiksia", "Ngaglik", False, "101111000111", "Asfiksia lahir berat", "P21.9"),
    ("P-0022", "2026-09-14", "Asfiksia", "Sleman", False, "011111111101", "Asfiksia lahir ringan/sedang", "P21.1"),
    ("P-0023", "2026-09-19", "Asfiksia", "Gamping", True, "101101111110", "BBLR (1000–2499 g)", "P07.0"),
    ("P-0024", "2026-09-22", "Asfiksia", "Depok", False, "111110111101", "Asfiksia lahir ringan/sedang", "P21.1"),
    ("P-0025", "2026-09-27", "Asfiksia", "Godean", False, "111001101111", "Asfiksia lahir berat", "P21.0"),
    ("P-0026", "2026-08-15", "SC", "Kalasan", True, "101011100011", "Asfiksia lahir berat", "R21.9"),
]


def _build_seed_audits_and_codings():
    """Build 26 audit and coding documents matching PRD §11."""
    item_weights = {item["kode"]: item["bobot"] for item in DEFAULT_AUDIT_ITEMS}
    total_weight = sum(item_weights.values())
    batas_lengkap = DEFAULT_PARAMS["batas_lengkap"]
    diag_map = {d["nama"]: d["kode_icd10"] for d in DEFAULT_DIAGNOSES}
    now = datetime.now(timezone.utc)

    audits = []
    codings = []
    for kode_rm, tgl_pulang, kasus, kecamatan, risiko_tinggi, bits, diag_resume, kode_tertulis in RAW_SEED_ROWS:
        items_dict = {f"I{idx + 1}": int(bits[idx]) for idx in range(12)}
        earned = sum(items_dict[k] * w for k, w in item_weights.items())
        skor = round((earned / total_weight) * 100, 1)
        status = "Lengkap" if skor >= batas_lengkap else "Tidak Lengkap"

        audits.append(
            {
                "id": str(uuid.uuid4()),
                "kode_rm": kode_rm,
                "tgl_pulang": tgl_pulang,
                "kasus": kasus,
                "kecamatan": kecamatan,
                "risiko_tinggi": risiko_tinggi,
                "items": items_dict,
                "skor": skor,
                "status": status,
                "created_at": now,
                "updated_at": now,
            }
        )

        kode_benar = diag_map.get(diag_resume, "tidak ditemukan")
        if not diag_resume or not kode_tertulis:
            coding_status = ""
        elif kode_tertulis.upper() == kode_benar.upper():
            coding_status = "Sesuai"
        else:
            coding_status = "Tidak Sesuai"

        codings.append(
            {
                "id": str(uuid.uuid4()),
                "kode_rm": kode_rm,
                "kasus": kasus,
                "diagnosis_resume": diag_resume,
                "kode_tertulis": kode_tertulis.upper(),
                "kode_benar": kode_benar,
                "status": coding_status,
                "created_at": now,
                "updated_at": now,
            }
        )

    return audits, codings


async def reset_to_seed() -> dict:
    """Reset all collections to canonical PRD seed data idempotently."""
    collections = [
        "params",
        "audit_items",
        "diagnoses",
        "districts",
        "risk_scale",
        "audits",
        "codings",
        "risks",
    ]
    for col in collections:
        await db[col].delete_many({})

    await db.params.insert_one(dict(DEFAULT_PARAMS))
    await db.audit_items.insert_many([dict(x) for x in DEFAULT_AUDIT_ITEMS])
    await db.diagnoses.insert_many([dict(x) for x in DEFAULT_DIAGNOSES])
    await db.districts.insert_many([dict(x) for x in DEFAULT_DISTRICTS])
    await db.risk_scale.insert_one(dict(DEFAULT_RISK_SCALE))
    await db.risks.insert_many([dict(x) for x in DEFAULT_RISKS])

    audits, codings = _build_seed_audits_and_codings()
    await db.audits.insert_many(audits)
    await db.codings.insert_many(codings)

    await ensure_indexes()
    return {
        "audits": len(audits),
        "codings": len(codings),
        "audit_items": len(DEFAULT_AUDIT_ITEMS),
        "diagnoses": len(DEFAULT_DIAGNOSES),
        "districts": len(DEFAULT_DISTRICTS),
        "risks": len(DEFAULT_RISKS),
    }


async def clear_all_data() -> dict:
    """Clear transactional audit & coding data while preserving master reference tables."""
    await db.audits.delete_many({})
    await db.codings.delete_many({})
    await db.risks.delete_many({"is_custom": True})

    # Ensure master reference tables exist if DB was previously empty
    if await db.params.count_documents({}) == 0:
        await db.params.insert_one(dict(DEFAULT_PARAMS))
    if await db.audit_items.count_documents({}) == 0:
        await db.audit_items.insert_many([dict(x) for x in DEFAULT_AUDIT_ITEMS])
    if await db.diagnoses.count_documents({}) == 0:
        await db.diagnoses.insert_many([dict(x) for x in DEFAULT_DIAGNOSES])
    if await db.districts.count_documents({}) == 0:
        await db.districts.insert_many([dict(x) for x in DEFAULT_DISTRICTS])
    if await db.risk_scale.count_documents({}) == 0:
        await db.risk_scale.insert_one(dict(DEFAULT_RISK_SCALE))
    if await db.risks.count_documents({}) == 0:
        await db.risks.insert_many([dict(x) for x in DEFAULT_RISKS])

    await ensure_indexes()
    return {"audits": 0, "codings": 0}


async def _main() -> None:
    result = await reset_to_seed()
    print(f"SIM-PAMA RS seed completed: {result}")


if __name__ == "__main__":
    asyncio.run(_main())
