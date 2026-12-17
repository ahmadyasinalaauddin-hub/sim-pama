"""Router for Dashboard Mutu & PDCA."""

from fastapi import APIRouter
from pydantic import BaseModel

from lib.db import db
from routers.geo import build_geo_summary
from routers.risk import build_risk_register
from seed import DEFAULT_PARAMS

router = APIRouter(prefix="/dashboard", tags=["dashboard"])

MONTH_NAMES_ID = {
    "01": "Jan",
    "02": "Feb",
    "03": "Mar",
    "04": "Apr",
    "05": "Mei",
    "06": "Jun",
    "07": "Jul",
    "08": "Agu",
    "09": "Sep",
    "10": "Okt",
    "11": "Nov",
    "12": "Des",
}


class DashboardKpis(BaseModel):
    jml_berkas: int
    rata_skor: float
    pct_lengkap: float
    pct_ketepatan_kode: float
    risiko_tinggi_count: int
    item_terendah_kode: str
    item_terendah_nama: str
    item_terendah_pct: float
    angka_sc: float


class MonthlyTrendPoint(BaseModel):
    bulan: str
    rata_skor: float
    jml_berkas: int


class GeoSummaryCounts(BaseModel):
    hijau: int
    kuning: int
    merah: int
    kosong: int
    total_risiko_tinggi: int


class PdcaRecommendations(BaseModel):
    plan: str
    do: str
    check: str
    act: str


class DashboardItemBar(BaseModel):
    kode: str
    item: str
    pct_lengkap: float


class DashboardCaseBar(BaseModel):
    kasus: str
    lengkap: int
    tidak_lengkap: int


class DashboardRiskDist(BaseModel):
    level: str
    jumlah: int


class DashboardSummaryResponse(BaseModel):
    params: dict
    kpis: DashboardKpis
    monthly_trend: list[MonthlyTrendPoint]
    geo_summary: GeoSummaryCounts
    pdca: PdcaRecommendations
    item_completeness: list[DashboardItemBar]
    case_comparison: list[DashboardCaseBar]
    risk_distribution: list[DashboardRiskDist]


def _fmt_id(val: float) -> str:
    return f"{val:.1f}".replace(".", ",")


@router.get("/summary", response_model=DashboardSummaryResponse)
async def get_dashboard_summary():
    params = await db.params.find_one({}, {"_id": 0}) or dict(DEFAULT_PARAMS)
    audit_items = await db.audit_items.find({}, {"_id": 0}).sort([("urutan", 1), ("kode", 1)]).to_list(500)
    audits = await db.audits.find({}, {"_id": 0}).to_list(5000)
    codings = await db.codings.find({}, {"_id": 0, "status": 1}).to_list(5000)

    jml_berkas = len(audits)
    rata_skor = (
        round(sum(float(a.get("skor", 0)) for a in audits) / jml_berkas, 1)
        if jml_berkas > 0
        else 0.0
    )
    jml_lengkap = sum(1 for a in audits if a.get("status") == "Lengkap")
    pct_lengkap = round((jml_lengkap / jml_berkas) * 100, 1) if jml_berkas > 0 else 0.0

    codings_sesuai = sum(1 for c in codings if c.get("status") == "Sesuai")
    codings_tidak = sum(1 for c in codings if c.get("status") == "Tidak Sesuai")
    rated = codings_sesuai + codings_tidak
    pct_ketepatan_kode = round((codings_sesuai / rated) * 100, 1) if rated > 0 else 0.0

    total_persalinan = int(params.get("total_persalinan", 0))
    jumlah_sc = int(params.get("jumlah_sc", 0))
    angka_sc = round((jumlah_sc / total_persalinan) * 100, 1) if total_persalinan > 0 else 0.0
    batas_lengkap = float(params.get("batas_lengkap", 80.0))

    # Item completeness
    item_bars: list[DashboardItemBar] = []
    for item in audit_items:
        kode = item["kode"]
        if jml_berkas > 0:
            ok_count = sum(1 for a in audits if int(a.get("items", {}).get(kode, 0)) == 1)
            pct = round((ok_count / jml_berkas) * 100, 1)
        else:
            pct = 0.0
        item_bars.append(
            DashboardItemBar(kode=kode, item=str(item.get("item", kode)), pct_lengkap=pct)
        )

    sorted_items = sorted(item_bars, key=lambda x: (x.pct_lengkap, x.kode))
    if sorted_items:
        lowest = sorted_items[0]
        item_terendah_kode = lowest.kode
        item_terendah_nama = lowest.item
        item_terendah_pct = lowest.pct_lengkap
    else:
        item_terendah_kode = "-"
        item_terendah_nama = "Belum ada item audit"
        item_terendah_pct = 0.0

    # Case comparison (dynamic across all kasus values, e.g. SC, Asfiksia, Ikterus)
    kasus_list = list(dict.fromkeys(str(a.get("kasus", "")).strip() for a in audits if a.get("kasus")))
    if not kasus_list:
        kasus_list = ["Hipoglikemia neonatal", "Ikterus neonatorum", "Asfiksia"]
    case_comparison: list[DashboardCaseBar] = []
    for kasus_name in kasus_list:
        subset = [a for a in audits if a.get("kasus") == kasus_name]
        lkp = sum(1 for a in subset if a.get("status") == "Lengkap")
        tdk = len(subset) - lkp
        case_comparison.append(
            DashboardCaseBar(kasus=kasus_name, lengkap=lkp, tidak_lengkap=tdk)
        )

    # Monthly trend from tgl_pulang (YYYY-MM-DD)
    by_month: dict[str, list[float]] = {}
    for a in audits:
        tgl = str(a.get("tgl_pulang", ""))
        if len(tgl) >= 7 and tgl[4] == "-":
            ym = tgl[:7]
            by_month.setdefault(ym, []).append(float(a.get("skor", 0)))

    monthly_trend: list[MonthlyTrendPoint] = []
    for ym in sorted(by_month.keys()):
        scores = by_month[ym]
        year, month = ym.split("-")
        label = f"{MONTH_NAMES_ID.get(month, month)} {year}"
        monthly_trend.append(
            MonthlyTrendPoint(
                bulan=label,
                rata_skor=round(sum(scores) / len(scores), 1),
                jml_berkas=len(scores),
            )
        )

    # Risks summary
    risks = await build_risk_register()
    tinggi = sum(1 for r in risks if r.level == "Tinggi")
    sedang = sum(1 for r in risks if r.level == "Sedang")
    rendah = sum(1 for r in risks if r.level == "Rendah")
    risk_distribution = [
        DashboardRiskDist(level="Tinggi", jumlah=tinggi),
        DashboardRiskDist(level="Sedang", jumlah=sedang),
        DashboardRiskDist(level="Rendah", jumlah=rendah),
    ]

    # Geo summary
    geo = await build_geo_summary()
    hijau = sum(1 for r in geo.rows if r.kategori == "Hijau")
    kuning = sum(1 for r in geo.rows if r.kategori == "Kuning")
    merah = sum(1 for r in geo.rows if r.kategori == "Merah")
    kosong = sum(1 for r in geo.rows if r.kategori == "Tidak ada data")

    pdca = PdcaRecommendations(
        plan=(
            f"Prioritaskan perbaikan item terendah: {item_terendah_nama} "
            f"({_fmt_id(item_terendah_pct)}% lengkap). "
            f"Target skor rata-rata ≥ {_fmt_id(batas_lengkap)}%."
        ),
        do=(
            "Jalankan rencana mitigasi pada register risiko: sosialisasi, "
            "checklist, dan supervisi oleh PIC masing-masing unit."
        ),
        check=(
            f"Audit ulang bulan berikutnya. Saat ini rata-rata skor {_fmt_id(rata_skor)}%, "
            f"berkas lengkap {_fmt_id(pct_lengkap)}%, ketepatan kode {_fmt_id(pct_ketepatan_kode)}%."
        ),
        act=(
            "Standarisasi praktik yang berhasil ke unit lain; eskalasi risiko "
            "level Tinggi ke Komite Mutu & Keselamatan Pasien."
        ),
    )

    return DashboardSummaryResponse(
        params=params,
        kpis=DashboardKpis(
            jml_berkas=jml_berkas,
            rata_skor=rata_skor,
            pct_lengkap=pct_lengkap,
            pct_ketepatan_kode=pct_ketepatan_kode,
            risiko_tinggi_count=tinggi,
            item_terendah_kode=item_terendah_kode,
            item_terendah_nama=item_terendah_nama,
            item_terendah_pct=item_terendah_pct,
            angka_sc=angka_sc,
        ),
        monthly_trend=monthly_trend,
        geo_summary=GeoSummaryCounts(
            hijau=hijau,
            kuning=kuning,
            merah=merah,
            kosong=kosong,
            total_risiko_tinggi=geo.total.jml_risiko_tinggi,
        ),
        pdca=pdca,
        item_completeness=sorted_items,
        case_comparison=case_comparison,
        risk_distribution=risk_distribution,
    )
