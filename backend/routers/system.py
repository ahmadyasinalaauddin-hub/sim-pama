"""System router: seed reset, clear transactional data, and sidebar/hero counts."""

from fastapi import APIRouter
from pydantic import BaseModel

from lib.db import db
from seed import (
    DEFAULT_PARAMS,
    DEFAULT_RISK_SCALE,
    clear_all_data,
    reset_to_seed,
)

router = APIRouter(prefix="/system", tags=["system"])


class ParamsSummary(BaseModel):
    nama_rs: str
    unit: str
    periode: str
    batas_lengkap: float
    total_persalinan: int
    jumlah_sc: int
    batas_kuning: float


class SystemCountsResponse(BaseModel):
    audits_count: int
    audits_lengkap: int
    audits_tidak_lengkap: int
    rata_skor: float
    pct_lengkap: float
    codings_sesuai: int
    codings_tidak_sesuai: int
    codings_belum: int
    pct_ketepatan_kode: float
    risks_count: int
    risks_tinggi: int
    risks_sedang: int
    risks_rendah: int
    districts_count: int
    diagnoses_count: int
    audit_items_count: int
    angka_sc: float
    params: ParamsSummary


class SystemActionResponse(BaseModel):
    message: str
    counts: SystemCountsResponse


def _compute_likelihood(pct_tidak_lengkap: float, total_audits: int, scale: dict) -> int:
    if total_audits == 0:
        return int(scale.get("likelihood_default", 1))
    if pct_tidak_lengkap > 50:
        return int(scale.get("likelihood_gt_50", 5))
    if pct_tidak_lengkap > 30:
        return int(scale.get("likelihood_gt_30", 4))
    if pct_tidak_lengkap > 20:
        return int(scale.get("likelihood_gt_20", 3))
    if pct_tidak_lengkap > 10:
        return int(scale.get("likelihood_gt_10", 2))
    return int(scale.get("likelihood_default", 1))


async def _build_counts() -> SystemCountsResponse:
    params_doc = await db.params.find_one({}, {"_id": 0}) or dict(DEFAULT_PARAMS)
    scale_doc = await db.risk_scale.find_one({}, {"_id": 0}) or dict(DEFAULT_RISK_SCALE)

    audits = await db.audits.find({}, {"_id": 0, "skor": 1, "status": 1, "items": 1}).to_list(5000)
    codings = await db.codings.find({}, {"_id": 0, "status": 1}).to_list(5000)
    audit_items = await db.audit_items.find({}, {"_id": 0, "kode": 1, "dampak": 1}).to_list(500)
    risks = await db.risks.find({}, {"_id": 0, "kode": 1, "dampak": 1, "likelihood": 1, "is_custom": 1}).to_list(500)

    districts_count = await db.districts.count_documents({})
    diagnoses_count = await db.diagnoses.count_documents({})

    audits_count = len(audits)
    audits_lengkap = sum(1 for a in audits if a.get("status") == "Lengkap")
    audits_tidak_lengkap = audits_count - audits_lengkap
    rata_skor = round(sum(float(a.get("skor", 0)) for a in audits) / audits_count, 1) if audits_count else 0.0
    pct_lengkap = round((audits_lengkap / audits_count) * 100, 1) if audits_count else 0.0

    codings_sesuai = sum(1 for c in codings if c.get("status") == "Sesuai")
    codings_tidak_sesuai = sum(1 for c in codings if c.get("status") == "Tidak Sesuai")
    codings_belum = max(0, len(codings) - codings_sesuai - codings_tidak_sesuai)
    rated_codings = codings_sesuai + codings_tidak_sesuai
    pct_ketepatan_kode = round((codings_sesuai / rated_codings) * 100, 1) if rated_codings else 0.0

    batas_tinggi = int(scale_doc.get("batas_tinggi", 15))
    batas_sedang = int(scale_doc.get("batas_sedang", 8))

    item_dampak_map = {item["kode"]: int(item.get("dampak", 3)) for item in audit_items}
    risks_tinggi = 0
    risks_sedang = 0
    risks_rendah = 0

    for item in audit_items:
        kode = item["kode"]
        dampak = int(item.get("dampak", 3))
        if audits_count > 0:
            lengkap_count = sum(1 for a in audits if int(a.get("items", {}).get(kode, 0)) == 1)
            pct_tidak = ((audits_count - lengkap_count) / audits_count) * 100
        else:
            pct_tidak = 0.0
        likelihood = _compute_likelihood(pct_tidak, audits_count, scale_doc)
        skor_risiko = likelihood * dampak
        if skor_risiko >= batas_tinggi:
            risks_tinggi += 1
        elif skor_risiko >= batas_sedang:
            risks_sedang += 1
        else:
            risks_rendah += 1

    # Also account for custom risks if any
    custom_risks = [r for r in risks if r.get("is_custom")]
    for r in custom_risks:
        dampak = int(r.get("dampak", 3))
        likelihood = int(r.get("likelihood", 1))
        skor_risiko = likelihood * dampak
        if skor_risiko >= batas_tinggi:
            risks_tinggi += 1
        elif skor_risiko >= batas_sedang:
            risks_sedang += 1
        else:
            risks_rendah += 1

    total_persalinan = int(params_doc.get("total_persalinan", 0))
    jumlah_sc = int(params_doc.get("jumlah_sc", 0))
    angka_sc = round((jumlah_sc / total_persalinan) * 100, 1) if total_persalinan > 0 else 0.0

    return SystemCountsResponse(
        audits_count=audits_count,
        audits_lengkap=audits_lengkap,
        audits_tidak_lengkap=audits_tidak_lengkap,
        rata_skor=rata_skor,
        pct_lengkap=pct_lengkap,
        codings_sesuai=codings_sesuai,
        codings_tidak_sesuai=codings_tidak_sesuai,
        codings_belum=codings_belum,
        pct_ketepatan_kode=pct_ketepatan_kode,
        risks_count=len(audit_items) + len(custom_risks),
        risks_tinggi=risks_tinggi,
        risks_sedang=risks_sedang,
        risks_rendah=risks_rendah,
        districts_count=districts_count,
        diagnoses_count=diagnoses_count,
        audit_items_count=len(audit_items),
        angka_sc=angka_sc,
        params=ParamsSummary(
            nama_rs=str(params_doc.get("nama_rs", DEFAULT_PARAMS["nama_rs"])),
            unit=str(params_doc.get("unit", DEFAULT_PARAMS["unit"])),
            periode=str(params_doc.get("periode", DEFAULT_PARAMS["periode"])),
            batas_lengkap=float(params_doc.get("batas_lengkap", DEFAULT_PARAMS["batas_lengkap"])),
            total_persalinan=total_persalinan,
            jumlah_sc=jumlah_sc,
            batas_kuning=float(params_doc.get("batas_kuning", DEFAULT_PARAMS["batas_kuning"])),
        ),
    )


@router.get("/counts", response_model=SystemCountsResponse)
async def get_system_counts():
    """Return live aggregate counts for sidebar badges and Beranda hero."""
    return await _build_counts()


@router.post("/reset-seed", response_model=SystemActionResponse)
async def reset_seed_endpoint():
    """Reset database to canonical 26-record PRD seed dataset."""
    await reset_to_seed()
    counts = await _build_counts()
    return SystemActionResponse(
        message="Data contoh (26 berkas) berhasil dimuat ulang.",
        counts=counts,
    )


@router.post("/clear", response_model=SystemActionResponse)
async def clear_data_endpoint():
    """Clear transactional audit & coding records while keeping master reference data."""
    await clear_all_data()
    counts = await _build_counts()
    return SystemActionResponse(
        message="Seluruh data audit dan kodifikasi telah dikosongkan.",
        counts=counts,
    )
