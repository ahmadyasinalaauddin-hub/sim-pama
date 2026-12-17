"""Router for Rekap & Statistik (automatic analytics from Audits & Codings)."""

import statistics

from fastapi import APIRouter
from pydantic import BaseModel

from lib.db import db
from seed import DEFAULT_PARAMS

router = APIRouter(prefix="/stats", tags=["stats"])

KOMPONEN_LIST = ["Kelengkapan", "Keakuratan", "Ketepatan Waktu", "Aspek Legal"]


class ItemCompletenessOut(BaseModel):
    kode: str
    item: str
    komponen: str
    bobot: int
    jml_lengkap: int
    jml_diaudit: int
    pct_lengkap: float
    keterangan: str


class ScoreSummaryOut(BaseModel):
    jml_berkas: int
    rata_skor: float
    skor_tertinggi: float
    skor_terendah: float
    simpangan_baku: float
    jml_lengkap: int
    jml_tidak_lengkap: int
    pct_lengkap: float
    pct_ketepatan_kode: float
    angka_sc: float
    pct_rm_kembali_48j: float


class CaseComparisonOut(BaseModel):
    kasus: str
    jml_berkas: int
    rata_skor: float
    jml_lengkap: int
    pct_lengkap: float


class ComponentCompletenessOut(BaseModel):
    komponen: str
    pct_lengkap: float
    jumlah_item: int


class StatsSummaryOut(BaseModel):
    item_completeness: list[ItemCompletenessOut]
    score_summary: ScoreSummaryOut
    case_comparison: list[CaseComparisonOut]
    component_completeness: list[ComponentCompletenessOut]


@router.get("/summary", response_model=StatsSummaryOut)
async def get_stats_summary():
    params = await db.params.find_one({}, {"_id": 0}) or dict(DEFAULT_PARAMS)
    batas_lengkap = float(params.get("batas_lengkap", 80.0))
    total_persalinan = int(params.get("total_persalinan", 0))
    jumlah_sc = int(params.get("jumlah_sc", 0))
    angka_sc = round((jumlah_sc / total_persalinan) * 100, 1) if total_persalinan > 0 else 0.0

    audit_items = await db.audit_items.find({}, {"_id": 0}).sort("urutan", 1).to_list(500)
    audits = await db.audits.find({}, {"_id": 0}).to_list(10000)
    codings = await db.codings.find({}, {"_id": 0, "status": 1}).to_list(10000)

    n = len(audits)
    scores = [float(a.get("skor", 0)) for a in audits]
    rata_skor = round(sum(scores) / n, 1) if n > 0 else 0.0
    skor_tertinggi = round(max(scores), 1) if n > 0 else 0.0
    skor_terendah = round(min(scores), 1) if n > 0 else 0.0
    simpangan_baku = round(statistics.stdev(scores), 2) if n >= 2 else 0.0

    jml_lengkap = sum(1 for a in audits if a.get("status") == "Lengkap")
    jml_tidak_lengkap = n - jml_lengkap
    pct_lengkap = round((jml_lengkap / n) * 100, 1) if n > 0 else 0.0

    sesuai = sum(1 for c in codings if c.get("status") == "Sesuai")
    tidak_sesuai = sum(1 for c in codings if c.get("status") == "Tidak Sesuai")
    rated = sesuai + tidak_sesuai
    pct_ketepatan_kode = round((sesuai / rated) * 100, 1) if rated > 0 else 0.0

    item_completeness: list[ItemCompletenessOut] = []
    pct_by_komp: dict[str, list[float]] = {k: [] for k in KOMPONEN_LIST}
    pct_i12 = 0.0

    for item in audit_items:
        kode = item["kode"]
        komp = str(item.get("komponen", "Kelengkapan"))
        ok = sum(1 for a in audits if int(a.get("items", {}).get(kode, 0)) == 1)
        pct = round((ok / n) * 100, 1) if n > 0 else 0.0
        ket = "Baik" if pct >= batas_lengkap else "Perlu Perbaikan"
        item_completeness.append(
            ItemCompletenessOut(
                kode=kode,
                item=str(item.get("item", kode)),
                komponen=komp,
                bobot=int(item.get("bobot", 1)),
                jml_lengkap=ok,
                jml_diaudit=n,
                pct_lengkap=pct,
                keterangan=ket,
            )
        )
        pct_by_komp.setdefault(komp, []).append(pct)
        if kode == "I12":
            pct_i12 = pct

    kasus_list = list(dict.fromkeys(str(a.get("kasus", "")).strip() for a in audits if a.get("kasus")))
    if not kasus_list:
        kasus_list = ["Hipoglikemia neonatal", "Ikterus neonatorum", "Asfiksia"]
    case_comparison: list[CaseComparisonOut] = []
    for kasus in kasus_list:
        sub = [a for a in audits if a.get("kasus") == kasus]
        cnt = len(sub)
        avg = round(sum(float(a.get("skor", 0)) for a in sub) / cnt, 1) if cnt > 0 else 0.0
        lkp = sum(1 for a in sub if a.get("status") == "Lengkap")
        pct_c = round((lkp / cnt) * 100, 1) if cnt > 0 else 0.0
        case_comparison.append(
            CaseComparisonOut(
                kasus=kasus,
                jml_berkas=cnt,
                rata_skor=avg,
                jml_lengkap=lkp,
                pct_lengkap=pct_c,
            )
        )

    component_completeness: list[ComponentCompletenessOut] = []
    for komp in KOMPONEN_LIST:
        vals = pct_by_komp.get(komp, [])
        avg_k = round(sum(vals) / len(vals), 1) if vals else 0.0
        component_completeness.append(
            ComponentCompletenessOut(
                komponen=komp,
                pct_lengkap=avg_k,
                jumlah_item=len(vals),
            )
        )

    return StatsSummaryOut(
        item_completeness=item_completeness,
        score_summary=ScoreSummaryOut(
            jml_berkas=n,
            rata_skor=rata_skor,
            skor_tertinggi=skor_tertinggi,
            skor_terendah=skor_terendah,
            simpangan_baku=simpangan_baku,
            jml_lengkap=jml_lengkap,
            jml_tidak_lengkap=jml_tidak_lengkap,
            pct_lengkap=pct_lengkap,
            pct_ketepatan_kode=pct_ketepatan_kode,
            angka_sc=angka_sc,
            pct_rm_kembali_48j=pct_i12,
        ),
        case_comparison=case_comparison,
        component_completeness=component_completeness,
    )
