"""Router for Kodifikasi ICD-10."""

from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException

from lib.db import db
from models.coding import CodingOut, CodingUpdateIn

router = APIRouter(prefix="/coding", tags=["coding"])


def _evaluate_coding(
    diagnosis_resume: str,
    kode_tertulis: str,
    diag_map: dict[str, str],
) -> tuple[str, str]:
    diag = diagnosis_resume.strip()
    written = kode_tertulis.strip().upper()
    if not diag:
        return "", ""
    kode_benar = diag_map.get(diag, "tidak ditemukan")
    if not written:
        return kode_benar, ""
    if kode_benar == "tidak ditemukan":
        return kode_benar, "Tidak Sesuai"
    return kode_benar, ("Sesuai" if written == kode_benar else "Tidak Sesuai")


@router.get("", response_model=list[CodingOut])
async def list_codings():
    diagnoses = await db.diagnoses.find({}, {"_id": 0}).to_list(500)
    diag_map = {d["nama"]: d["kode_icd10"].strip().upper() for d in diagnoses}

    docs = await db.codings.find({}, {"_id": 0}).sort("kode_rm", 1).to_list(10000)
    results: list[CodingOut] = []
    for d in docs:
        diag = str(d.get("diagnosis_resume", ""))
        written = str(d.get("kode_tertulis", "")).strip().upper()
        kode_benar, status = _evaluate_coding(diag, written, diag_map)
        results.append(
            CodingOut(
                id=str(d["id"]),
                kode_rm=str(d["kode_rm"]),
                kasus=d["kasus"],
                diagnosis_resume=diag,
                kode_tertulis=written,
                kode_benar=kode_benar,
                status=status,  # type: ignore[arg-type]
            )
        )
    return results


@router.put("/{coding_id}", response_model=CodingOut)
async def update_coding(coding_id: str, payload: CodingUpdateIn):
    existing = await db.codings.find_one({"id": coding_id}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="Data kodifikasi tidak ditemukan.")

    diagnoses = await db.diagnoses.find({}, {"_id": 0}).to_list(500)
    diag_map = {d["nama"]: d["kode_icd10"].strip().upper() for d in diagnoses}

    diag = payload.diagnosis_resume.strip()
    written = payload.kode_tertulis.strip().upper()
    kode_benar, status = _evaluate_coding(diag, written, diag_map)
    now = datetime.now(timezone.utc)

    await db.codings.update_one(
        {"id": coding_id},
        {
            "$set": {
                "diagnosis_resume": diag,
                "kode_tertulis": written,
                "kode_benar": kode_benar,
                "status": status,
                "updated_at": now,
            }
        },
    )
    updated = await db.codings.find_one({"id": coding_id}, {"_id": 0})
    return CodingOut(**updated)
