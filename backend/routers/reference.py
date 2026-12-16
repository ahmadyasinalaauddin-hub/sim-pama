"""Reference data CRUD router for Parameters, Audit Items, Diagnoses, Districts, and Risk Scale."""

import uuid

from fastapi import APIRouter, HTTPException

from lib.db import db
from models.reference import (
    AuditItemCreate,
    AuditItemOut,
    AuditItemUpdate,
    DiagnosisCreate,
    DiagnosisOut,
    DiagnosisUpdate,
    DistrictCreate,
    DistrictOut,
    DistrictUpdate,
    ParameterOut,
    ParameterUpdate,
    RiskScaleOut,
    RiskScaleUpdate,
)
from seed import DEFAULT_PARAMS, DEFAULT_RISK_SCALE

router = APIRouter(prefix="/reference", tags=["reference"])


async def recalculate_all_audits() -> None:
    """Recompute skor and status on all audit records when params or audit_items change."""
    params_doc = await db.params.find_one({}, {"_id": 0}) or dict(DEFAULT_PARAMS)
    batas_lengkap = float(params_doc.get("batas_lengkap", 80.0))
    audit_items = await db.audit_items.find({}, {"_id": 0}).to_list(500)
    total_weight = sum(int(i.get("bobot", 1)) for i in audit_items)

    audits = await db.audits.find({}, {"_id": 0, "id": 1, "items": 1}).to_list(10000)
    for audit in audits:
        items_map = audit.get("items", {})
        if total_weight > 0:
            earned = sum(
                int(i.get("bobot", 1))
                for i in audit_items
                if int(items_map.get(i["kode"], 0)) == 1
            )
            skor = round((earned / total_weight) * 100, 1)
        else:
            skor = 0.0
        status = "Lengkap" if skor >= batas_lengkap else "Tidak Lengkap"
        await db.audits.update_one(
            {"id": audit["id"]},
            {"$set": {"skor": skor, "status": status}},
        )


async def recalculate_all_codings() -> None:
    """Recompute kode_benar and status on all coding records when diagnoses change."""
    diagnoses = await db.diagnoses.find({}, {"_id": 0}).to_list(500)
    diag_map = {d["nama"]: d["kode_icd10"].upper() for d in diagnoses}

    codings = await db.codings.find({}, {"_id": 0}).to_list(10000)
    for c in codings:
        diag_resume = c.get("diagnosis_resume", "")
        kode_tertulis = (c.get("kode_tertulis") or "").strip().upper()
        if not diag_resume:
            kode_benar = ""
            status = ""
        else:
            kode_benar = diag_map.get(diag_resume, "tidak ditemukan")
            if not kode_tertulis or kode_benar == "tidak ditemukan":
                status = "" if not kode_tertulis else "Tidak Sesuai"
            elif kode_tertulis == kode_benar:
                status = "Sesuai"
            else:
                status = "Tidak Sesuai"
        await db.codings.update_one(
            {"id": c["id"]},
            {"$set": {"kode_benar": kode_benar, "status": status}},
        )


@router.get("/params", response_model=ParameterOut)
async def get_params():
    doc = await db.params.find_one({}, {"_id": 0})
    if not doc:
        doc = dict(DEFAULT_PARAMS)
        await db.params.insert_one(dict(doc))
    return ParameterOut(**doc)


@router.put("/params", response_model=ParameterOut)
async def update_params(payload: ParameterUpdate):
    existing = await db.params.find_one({}, {"_id": 0})
    doc_id = existing["id"] if existing else "default-params"
    updated = {"id": doc_id, **payload.model_dump()}
    await db.params.replace_one({"id": doc_id}, updated, upsert=True)
    await recalculate_all_audits()
    return ParameterOut(**updated)


@router.get("/audit-items", response_model=list[AuditItemOut])
async def list_audit_items():
    docs = await db.audit_items.find({}, {"_id": 0}).sort("urutan", 1).to_list(500)
    return [AuditItemOut(**d) for d in docs]


@router.post("/audit-items", response_model=AuditItemOut)
async def create_audit_item(payload: AuditItemCreate):
    kode = payload.kode.strip().upper()
    dup = await db.audit_items.find_one({"kode": kode}, {"_id": 0})
    if dup:
        raise HTTPException(status_code=400, detail=f"Kode item {kode} sudah ada.")

    count = await db.audit_items.count_documents({})
    doc = {
        "id": str(uuid.uuid4()),
        "kode": kode,
        "item": payload.item.strip(),
        "komponen": payload.komponen,
        "bobot": payload.bobot,
        "dampak": payload.dampak,
        "standar": payload.standar.strip(),
        "risiko": payload.risiko.strip(),
        "urutan": payload.urutan if payload.urutan is not None else count + 1,
    }
    await db.audit_items.insert_one(dict(doc))
    await db.risks.update_one(
        {"kode": kode},
        {
            "$setOnInsert": {
                "id": str(uuid.uuid4()),
                "kode": kode,
                "mitigasi": f"Lakukan pemantauan dan verifikasi item {kode} secara berkala",
                "pic": "Komite Mutu / PMKP",
                "tenggat": "2026-12-30",
                "status": "Belum",
                "is_custom": False,
            }
        },
        upsert=True,
    )
    await recalculate_all_audits()
    return AuditItemOut(**doc)


@router.put("/audit-items/{item_id}", response_model=AuditItemOut)
async def update_audit_item(item_id: str, payload: AuditItemUpdate):
    existing = await db.audit_items.find_one({"id": item_id}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="Item audit tidak ditemukan.")

    new_kode = payload.kode.strip().upper()
    if new_kode != existing["kode"]:
        dup = await db.audit_items.find_one({"kode": new_kode}, {"_id": 0})
        if dup:
            raise HTTPException(status_code=400, detail=f"Kode item {new_kode} sudah dipakai.")

    updated = {
        "id": item_id,
        "kode": new_kode,
        "item": payload.item.strip(),
        "komponen": payload.komponen,
        "bobot": payload.bobot,
        "dampak": payload.dampak,
        "standar": payload.standar.strip(),
        "risiko": payload.risiko.strip(),
        "urutan": payload.urutan if payload.urutan is not None else existing.get("urutan", 1),
    }
    await db.audit_items.replace_one({"id": item_id}, updated)
    await recalculate_all_audits()
    return AuditItemOut(**updated)


@router.delete("/audit-items/{item_id}")
async def delete_audit_item(item_id: str):
    existing = await db.audit_items.find_one({"id": item_id}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="Item audit tidak ditemukan.")
    await db.audit_items.delete_one({"id": item_id})
    await db.risks.delete_one({"kode": existing["kode"], "is_custom": {"$ne": True}})
    await recalculate_all_audits()
    return {"message": f"Item {existing['kode']} berhasil dihapus."}


@router.get("/diagnoses", response_model=list[DiagnosisOut])
async def list_diagnoses():
    docs = await db.diagnoses.find({}, {"_id": 0}).sort("nama", 1).to_list(500)
    return [DiagnosisOut(**d) for d in docs]


@router.post("/diagnoses", response_model=DiagnosisOut)
async def create_diagnosis(payload: DiagnosisCreate):
    nama = payload.nama.strip()
    dup = await db.diagnoses.find_one({"nama": nama}, {"_id": 0})
    if dup:
        raise HTTPException(status_code=400, detail=f"Diagnosis '{nama}' sudah terdaftar.")
    doc = {
        "id": str(uuid.uuid4()),
        "nama": nama,
        "kode_icd10": payload.kode_icd10.strip().upper(),
    }
    await db.diagnoses.insert_one(dict(doc))
    await recalculate_all_codings()
    return DiagnosisOut(**doc)


@router.put("/diagnoses/{diag_id}", response_model=DiagnosisOut)
async def update_diagnosis(diag_id: str, payload: DiagnosisUpdate):
    existing = await db.diagnoses.find_one({"id": diag_id}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="Diagnosis tidak ditemukan.")
    nama = payload.nama.strip()
    if nama != existing["nama"]:
        dup = await db.diagnoses.find_one({"nama": nama}, {"_id": 0})
        if dup:
            raise HTTPException(status_code=400, detail=f"Diagnosis '{nama}' sudah terdaftar.")
    updated = {
        "id": diag_id,
        "nama": nama,
        "kode_icd10": payload.kode_icd10.strip().upper(),
    }
    await db.diagnoses.replace_one({"id": diag_id}, updated)
    await recalculate_all_codings()
    return DiagnosisOut(**updated)


@router.delete("/diagnoses/{diag_id}")
async def delete_diagnosis(diag_id: str):
    existing = await db.diagnoses.find_one({"id": diag_id}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="Diagnosis tidak ditemukan.")
    await db.diagnoses.delete_one({"id": diag_id})
    await recalculate_all_codings()
    return {"message": f"Diagnosis '{existing['nama']}' berhasil dihapus."}


@router.get("/districts", response_model=list[DistrictOut])
async def list_districts():
    docs = await db.districts.find({}, {"_id": 0}).sort("kode_wilayah", 1).to_list(500)
    return [DistrictOut(**d) for d in docs]


@router.post("/districts", response_model=DistrictOut)
async def create_district(payload: DistrictCreate):
    kode = payload.kode_wilayah.strip().upper()
    nama = payload.nama.strip()
    if await db.districts.find_one({"kode_wilayah": kode}, {"_id": 0}):
        raise HTTPException(status_code=400, detail=f"Kode wilayah {kode} sudah ada.")
    if await db.districts.find_one({"nama": nama}, {"_id": 0}):
        raise HTTPException(status_code=400, detail=f"Kecamatan '{nama}' sudah ada.")
    doc = {"id": str(uuid.uuid4()), "kode_wilayah": kode, "nama": nama}
    await db.districts.insert_one(dict(doc))
    return DistrictOut(**doc)


@router.put("/districts/{district_id}", response_model=DistrictOut)
async def update_district(district_id: str, payload: DistrictUpdate):
    existing = await db.districts.find_one({"id": district_id}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="Kecamatan tidak ditemukan.")
    kode = payload.kode_wilayah.strip().upper()
    nama = payload.nama.strip()
    if kode != existing["kode_wilayah"] and await db.districts.find_one({"kode_wilayah": kode}, {"_id": 0}):
        raise HTTPException(status_code=400, detail=f"Kode wilayah {kode} sudah dipakai.")
    if nama != existing["nama"] and await db.districts.find_one({"nama": nama}, {"_id": 0}):
        raise HTTPException(status_code=400, detail=f"Kecamatan '{nama}' sudah dipakai.")
    updated = {"id": district_id, "kode_wilayah": kode, "nama": nama}
    await db.districts.replace_one({"id": district_id}, updated)
    return DistrictOut(**updated)


@router.delete("/districts/{district_id}")
async def delete_district(district_id: str):
    existing = await db.districts.find_one({"id": district_id}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="Kecamatan tidak ditemukan.")
    await db.districts.delete_one({"id": district_id})
    return {"message": f"Kecamatan '{existing['nama']}' berhasil dihapus."}


@router.get("/risk-scale", response_model=RiskScaleOut)
async def get_risk_scale():
    doc = await db.risk_scale.find_one({}, {"_id": 0})
    if not doc:
        doc = dict(DEFAULT_RISK_SCALE)
        await db.risk_scale.insert_one(dict(doc))
    return RiskScaleOut(**doc)


@router.put("/risk-scale", response_model=RiskScaleOut)
async def update_risk_scale(payload: RiskScaleUpdate):
    existing = await db.risk_scale.find_one({}, {"_id": 0})
    doc_id = existing["id"] if existing else "default-risk-scale"
    updated = {"id": doc_id, **payload.model_dump()}
    await db.risk_scale.replace_one({"id": doc_id}, updated, upsert=True)
    return RiskScaleOut(**updated)
