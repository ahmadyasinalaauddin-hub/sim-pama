"""Router for Risiko & Akreditasi: dynamic risk register + custom risks."""

import uuid

from fastapi import APIRouter, HTTPException, status

from lib.db import db
from models.risk import CustomRiskCreateIn, RiskRecordOut, RiskUpdateIn
from seed import DEFAULT_RISK_SCALE

router = APIRouter(prefix="/risks", tags=["risks"])


def compute_likelihood(pct_tidak_lengkap: float, total_audits: int, scale: dict) -> int:
    """Compute likelihood 1..5 from % tidak lengkap and risk scale thresholds."""
    fallback = int(scale.get("likelihood_default", 1))
    if total_audits <= 0:
        return fallback
    if pct_tidak_lengkap > 50:
        return int(scale.get("likelihood_gt_50", 5))
    if pct_tidak_lengkap > 30:
        return int(scale.get("likelihood_gt_30", 4))
    if pct_tidak_lengkap > 20:
        return int(scale.get("likelihood_gt_20", 3))
    if pct_tidak_lengkap > 10:
        return int(scale.get("likelihood_gt_10", 2))
    return fallback


def compute_risk_level(skor_risiko: int, scale: dict) -> str:
    """Return Tinggi / Sedang / Rendah based on risk scale thresholds."""
    batas_tinggi = int(scale.get("batas_tinggi", 15))
    batas_sedang = int(scale.get("batas_sedang", 8))
    if skor_risiko >= batas_tinggi:
        return "Tinggi"
    if skor_risiko >= batas_sedang:
        return "Sedang"
    return "Rendah"


async def build_risk_register() -> list[RiskRecordOut]:
    """Build full risk register combining audit_items (dynamic) and custom risks."""
    scale_doc = await db.risk_scale.find_one({}, {"_id": 0}) or dict(DEFAULT_RISK_SCALE)
    audit_items = await db.audit_items.find({}, {"_id": 0}).sort([("urutan", 1), ("kode", 1)]).to_list(500)
    audits = await db.audits.find({}, {"_id": 0, "items": 1}).to_list(5000)
    risk_docs = await db.risks.find({}, {"_id": 0}).to_list(500)

    risk_by_kode = {doc["kode"]: doc for doc in risk_docs if "kode" in doc}
    total_audits = len(audits)

    records: list[RiskRecordOut] = []

    for item in audit_items:
        kode = item["kode"]
        dampak = int(item.get("dampak", 3))
        if total_audits > 0:
            lengkap_count = sum(1 for a in audits if int(a.get("items", {}).get(kode, 0)) == 1)
            pct_tidak = round(((total_audits - lengkap_count) / total_audits) * 100, 1)
        else:
            pct_tidak = 0.0

        likelihood = compute_likelihood(pct_tidak, total_audits, scale_doc)
        skor_risiko = likelihood * dampak
        level = compute_risk_level(skor_risiko, scale_doc)

        meta = risk_by_kode.get(kode, {})
        records.append(
            RiskRecordOut(
                id=str(meta.get("id") or f"risk-{kode.lower()}"),
                kode=kode,
                risiko=str(item.get("risiko", "")),
                standar=str(item.get("standar", "")),
                pct_tidak_lengkap=pct_tidak,
                likelihood=likelihood,
                dampak=dampak,
                skor_risiko=skor_risiko,
                level=level,  # type: ignore[arg-type]
                mitigasi=str(meta.get("mitigasi", "")),
                pic=str(meta.get("pic", "")),
                tenggat=str(meta.get("tenggat", "")),
                status=meta.get("status", "Belum"),
                is_custom=False,
            )
        )

    for doc in risk_docs:
        if not doc.get("is_custom"):
            continue
        likelihood = int(doc.get("likelihood", 3))
        dampak = int(doc.get("dampak", 3))
        skor_risiko = likelihood * dampak
        level = compute_risk_level(skor_risiko, scale_doc)
        records.append(
            RiskRecordOut(
                id=str(doc.get("id") or str(uuid.uuid4())),
                kode=str(doc["kode"]),
                risiko=str(doc.get("risiko", "")),
                standar=str(doc.get("standar", "")),
                pct_tidak_lengkap=float(doc.get("pct_tidak_lengkap", 0.0)),
                likelihood=likelihood,
                dampak=dampak,
                skor_risiko=skor_risiko,
                level=level,  # type: ignore[arg-type]
                mitigasi=str(doc.get("mitigasi", "")),
                pic=str(doc.get("pic", "")),
                tenggat=str(doc.get("tenggat", "")),
                status=doc.get("status", "Belum"),
                is_custom=True,
            )
        )

    return records


@router.get("", response_model=list[RiskRecordOut])
async def list_risks():
    return await build_risk_register()


@router.put("/{kode}", response_model=RiskRecordOut)
async def update_risk(kode: str, payload: RiskUpdateIn):
    existing = await db.risks.find_one({"kode": kode}, {"_id": 0})
    is_custom = bool(existing and existing.get("is_custom"))

    if not existing:
        audit_item = await db.audit_items.find_one({"kode": kode}, {"_id": 0})
        if not audit_item:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Risiko dengan kode '{kode}' tidak ditemukan.",
            )

    updates: dict = {}
    for field in ("mitigasi", "pic", "tenggat", "status"):
        val = getattr(payload, field)
        if val is not None:
            updates[field] = val

    if is_custom:
        for field in ("risiko", "standar", "dampak", "likelihood"):
            val = getattr(payload, field)
            if val is not None:
                updates[field] = val

    if existing:
        if updates:
            await db.risks.update_one({"kode": kode}, {"$set": updates})
    else:
        doc = {
            "id": str(uuid.uuid4()),
            "kode": kode,
            "mitigasi": updates.get("mitigasi", ""),
            "pic": updates.get("pic", ""),
            "tenggat": updates.get("tenggat", ""),
            "status": updates.get("status", "Belum"),
            "is_custom": False,
        }
        await db.risks.insert_one(doc)

    records = await build_risk_register()
    for rec in records:
        if rec.kode == kode:
            return rec
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Risiko tidak ditemukan setelah update.")


@router.post("", response_model=RiskRecordOut, status_code=status.HTTP_201_CREATED)
async def create_custom_risk(payload: CustomRiskCreateIn):
    kode_clean = payload.kode.strip().upper()
    if await db.risks.find_one({"kode": kode_clean}) or await db.audit_items.find_one({"kode": kode_clean}):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Kode risiko '{kode_clean}' sudah digunakan.",
        )

    doc = {
        "id": str(uuid.uuid4()),
        "kode": kode_clean,
        "risiko": payload.risiko.strip(),
        "standar": payload.standar.strip(),
        "likelihood": payload.likelihood,
        "dampak": payload.dampak,
        "pct_tidak_lengkap": 0.0,
        "mitigasi": payload.mitigasi.strip(),
        "pic": payload.pic.strip(),
        "tenggat": payload.tenggat.strip(),
        "status": payload.status,
        "is_custom": True,
    }
    await db.risks.insert_one(doc)

    records = await build_risk_register()
    for rec in records:
        if rec.kode == kode_clean:
            return rec
    raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Gagal membuat risiko kustom.")


@router.delete("/{kode}")
async def delete_custom_risk(kode: str):
    existing = await db.risks.find_one({"kode": kode}, {"_id": 0})
    if not existing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Risiko dengan kode '{kode}' tidak ditemukan.",
        )
    if not existing.get("is_custom"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Risiko standar dari 12 item audit tidak dapat dihapus.",
        )
    await db.risks.delete_one({"kode": kode})
    return {"message": f"Risiko kustom {kode} berhasil dihapus.", "kode": kode}
