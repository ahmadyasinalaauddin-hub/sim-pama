"""Router for Audit Berkas RM: CRUD, inline toggle, bulk delete, import/export."""

import csv
from datetime import date, datetime, timezone
from io import BytesIO, StringIO
import re
import uuid

from fastapi import APIRouter, File, HTTPException, Query, UploadFile
from fastapi.responses import StreamingResponse
import openpyxl

from lib.db import db
from models.audit import (
    AuditCreateIn,
    AuditImportResult,
    AuditListOut,
    AuditOut,
    AuditUpdateIn,
    BulkDeleteIn,
    ImportRowError,
    ToggleItemIn,
)
from seed import DEFAULT_PARAMS

router = APIRouter(prefix="/audits", tags=["audits"])


async def _compute_score_and_status(items_map: dict[str, int]) -> tuple[float, str, dict[str, int]]:
    params_doc = await db.params.find_one({}, {"_id": 0}) or dict(DEFAULT_PARAMS)
    batas_lengkap = float(params_doc.get("batas_lengkap", 80.0))
    audit_items = await db.audit_items.find({}, {"_id": 0, "kode": 1, "bobot": 1}).to_list(500)

    clean_items: dict[str, int] = {}
    total_weight = 0
    earned = 0
    for item in audit_items:
        kode = item["kode"]
        bobot = int(item.get("bobot", 1))
        val = 1 if int(items_map.get(kode, 0)) == 1 else 0
        clean_items[kode] = val
        total_weight += bobot
        if val == 1:
            earned += bobot

    skor = round((earned / total_weight) * 100, 1) if total_weight > 0 else 0.0
    status = "Lengkap" if skor >= batas_lengkap else "Tidak Lengkap"
    return skor, status, clean_items


@router.get("", response_model=AuditListOut)
async def list_audits(
    kasus: str | None = None,
    kecamatan: str | None = None,
    status: str | None = None,
    risiko_tinggi: str | None = None,
    date_from: str | None = None,
    date_to: str | None = None,
    q: str | None = None,
    sort_by: str = "kode_rm",
    sort_dir: str = "asc",
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=500),
):
    filt: dict = {}
    if kasus and kasus != "ALL":
        filt["kasus"] = kasus
    if kecamatan and kecamatan != "ALL":
        filt["kecamatan"] = kecamatan
    if status and status != "ALL":
        filt["status"] = status
    if risiko_tinggi == "true":
        filt["risiko_tinggi"] = True
    elif risiko_tinggi == "false":
        filt["risiko_tinggi"] = False
    if date_from or date_to:
        date_q: dict = {}
        if date_from:
            date_q["$gte"] = date_from
        if date_to:
            date_q["$lte"] = date_to
        filt["tgl_pulang"] = date_q
    if q and q.strip():
        regex = {"$regex": q.strip(), "$options": "i"}
        filt["$or"] = [{"kode_rm": regex}, {"kecamatan": regex}]

    allowed_sorts = {"kode_rm", "tgl_pulang", "kasus", "kecamatan", "skor", "status"}
    sort_field = sort_by if sort_by in allowed_sorts else "kode_rm"
    direction = -1 if sort_dir.lower() == "desc" else 1

    total = await db.audits.count_documents(filt)
    skip = (page - 1) * page_size
    docs = (
        await db.audits.find(filt, {"_id": 0})
        .sort(sort_field, direction)
        .skip(skip)
        .limit(page_size)
        .to_list(page_size)
    )
    return AuditListOut(
        items=[AuditOut(**d) for d in docs],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.post("", response_model=AuditOut, status_code=201)
async def create_audit(payload: AuditCreateIn):
    kode_rm = payload.kode_rm.strip().upper()
    if await db.audits.find_one({"kode_rm": kode_rm}):
        raise HTTPException(
            status_code=409,
            detail=f"Kode RM '{kode_rm}' sudah terdaftar.",
        )

    skor, status, clean_items = await _compute_score_and_status(payload.items)
    now = datetime.now(timezone.utc)
    doc = {
        "id": str(uuid.uuid4()),
        "kode_rm": kode_rm,
        "tgl_pulang": payload.tgl_pulang.strip(),
        "kasus": payload.kasus,
        "kecamatan": payload.kecamatan.strip(),
        "risiko_tinggi": payload.risiko_tinggi,
        "items": clean_items,
        "skor": skor,
        "status": status,
        "created_at": now,
        "updated_at": now,
    }
    await db.audits.insert_one(dict(doc))

    await db.codings.update_one(
        {"kode_rm": kode_rm},
        {
            "$setOnInsert": {
                "id": str(uuid.uuid4()),
                "kode_rm": kode_rm,
                "kasus": payload.kasus,
                "diagnosis_resume": "",
                "kode_tertulis": "",
                "kode_benar": "",
                "status": "",
                "created_at": now,
                "updated_at": now,
            }
        },
        upsert=True,
    )
    return AuditOut(**doc)


@router.put("/{audit_id}", response_model=AuditOut)
async def update_audit(audit_id: str, payload: AuditUpdateIn):
    existing = await db.audits.find_one({"id": audit_id}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="Berkas audit tidak ditemukan.")

    new_kode_rm = payload.kode_rm.strip().upper()
    old_kode_rm = existing["kode_rm"]
    if new_kode_rm != old_kode_rm and await db.audits.find_one({"kode_rm": new_kode_rm}):
        raise HTTPException(
            status_code=409,
            detail=f"Kode RM '{new_kode_rm}' sudah digunakan berkas lain.",
        )

    skor, status, clean_items = await _compute_score_and_status(payload.items)
    now = datetime.now(timezone.utc)
    updates = {
        "kode_rm": new_kode_rm,
        "tgl_pulang": payload.tgl_pulang.strip(),
        "kasus": payload.kasus,
        "kecamatan": payload.kecamatan.strip(),
        "risiko_tinggi": payload.risiko_tinggi,
        "items": clean_items,
        "skor": skor,
        "status": status,
        "updated_at": now,
    }
    await db.audits.update_one({"id": audit_id}, {"$set": updates})
    await db.codings.update_one(
        {"kode_rm": old_kode_rm},
        {"$set": {"kode_rm": new_kode_rm, "kasus": payload.kasus, "updated_at": now}},
    )
    updated = await db.audits.find_one({"id": audit_id}, {"_id": 0})
    return AuditOut(**updated)


@router.patch("/{audit_id}/toggle-item", response_model=AuditOut)
async def toggle_audit_item(audit_id: str, payload: ToggleItemIn):
    existing = await db.audits.find_one({"id": audit_id}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="Berkas audit tidak ditemukan.")

    items_map = dict(existing.get("items", {}))
    current = 1 if int(items_map.get(payload.kode, 0)) == 1 else 0
    new_val = payload.value if payload.value is not None else (0 if current == 1 else 1)
    items_map[payload.kode] = new_val

    skor, status, clean_items = await _compute_score_and_status(items_map)
    now = datetime.now(timezone.utc)
    await db.audits.update_one(
        {"id": audit_id},
        {"$set": {"items": clean_items, "skor": skor, "status": status, "updated_at": now}},
    )
    updated = await db.audits.find_one({"id": audit_id}, {"_id": 0})
    return AuditOut(**updated)


@router.delete("/all")
async def delete_all_audits():
    res_a = await db.audits.delete_many({})
    res_c = await db.codings.delete_many({})
    return {
        "message": f"Semua data audit ({res_a.deleted_count}) dan kodifikasi ({res_c.deleted_count}) dikosongkan."
    }


@router.post("/bulk-delete")
async def bulk_delete_audits(payload: BulkDeleteIn):
    if not payload.ids:
        return {"deleted": 0}
    docs = await db.audits.find({"id": {"$in": payload.ids}}, {"_id": 0, "kode_rm": 1}).to_list(5000)
    kode_rms = [d["kode_rm"] for d in docs]
    res = await db.audits.delete_many({"id": {"$in": payload.ids}})
    if kode_rms:
        await db.codings.delete_many({"kode_rm": {"$in": kode_rms}})
    return {"deleted": res.deleted_count}


@router.delete("/{audit_id}")
async def delete_audit(audit_id: str):
    existing = await db.audits.find_one({"id": audit_id}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="Berkas audit tidak ditemukan.")
    await db.audits.delete_one({"id": audit_id})
    await db.codings.delete_many({"kode_rm": existing["kode_rm"]})
    return {"message": f"Berkas {existing['kode_rm']} berhasil dihapus.", "kode_rm": existing["kode_rm"]}


@router.get("/template")
async def download_audit_template():
    audit_items = await db.audit_items.find({}, {"_id": 0, "kode": 1}).sort("urutan", 1).to_list(500)
    item_codes = [i["kode"] for i in audit_items]
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Template_Audit"
    ws.append(["Kode_RM", "Tgl_Pulang", "Kasus", "Kecamatan", "Risiko_Tinggi", *item_codes])
    ws.append(["P-0101", "2026-09-30", "SC", "Sleman", "Tidak", *[1 for _ in item_codes]])

    out = BytesIO()
    wb.save(out)
    out.seek(0)
    return StreamingResponse(
        out,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="template-audit-rm.xlsx"'},
    )


@router.get("/export")
async def export_audits(format: str = Query("xlsx")):
    audit_items = await db.audit_items.find({}, {"_id": 0, "kode": 1}).sort("urutan", 1).to_list(500)
    item_codes = [i["kode"] for i in audit_items]
    audits = await db.audits.find({}, {"_id": 0}).sort("kode_rm", 1).to_list(10000)
    headers = ["Kode_RM", "Tgl_Pulang", "Kasus", "Kecamatan", "Risiko_Tinggi", *item_codes, "Skor", "Status"]

    if format.lower() == "csv":
        buf = StringIO()
        writer = csv.writer(buf)
        writer.writerow(headers)
        for a in audits:
            im = a.get("items", {})
            writer.writerow([
                a.get("kode_rm"),
                a.get("tgl_pulang"),
                a.get("kasus"),
                a.get("kecamatan"),
                "Ya" if a.get("risiko_tinggi") else "Tidak",
                *[int(im.get(k, 0)) for k in item_codes],
                a.get("skor", 0),
                a.get("status", "Tidak Lengkap"),
            ])
        return StreamingResponse(
            BytesIO(buf.getvalue().encode("utf-8")),
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": 'attachment; filename="audit-berkas-rm.csv"'},
        )

    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Audit_RM"
    ws.append(headers)
    for a in audits:
        im = a.get("items", {})
        ws.append([
            a.get("kode_rm"),
            a.get("tgl_pulang"),
            a.get("kasus"),
            a.get("kecamatan"),
            "Ya" if a.get("risiko_tinggi") else "Tidak",
            *[int(im.get(k, 0)) for k in item_codes],
            a.get("skor", 0),
            a.get("status", "Tidak Lengkap"),
        ])
    out = BytesIO()
    wb.save(out)
    out.seek(0)
    return StreamingResponse(
        out,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="audit-berkas-rm.xlsx"'},
    )


@router.post("/import", response_model=AuditImportResult)
async def import_audits(file: UploadFile = File(...), dry_run: bool = Query(False)):
    raw = await file.read()
    filename = (file.filename or "").lower()
    rows: list[list] = []

    if filename.endswith(".csv"):
        text = raw.decode("utf-8-sig", errors="replace")
        rows = list(csv.reader(StringIO(text)))
    elif filename.endswith(".xlsx"):
        try:
            wb = openpyxl.load_workbook(BytesIO(raw), data_only=True)
            ws = wb.active
            rows = [list(r) for r in ws.iter_rows(values_only=True)]
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"File .xlsx tidak valid: {exc}") from exc
    else:
        raise HTTPException(status_code=400, detail="Format file harus .csv atau .xlsx")

    if len(rows) < 2:
        return AuditImportResult(imported=0, total_rows=0, errors=[])

    def _norm_header(h: object) -> str:
        return re.sub(r"[^a-z0-9]+", "_", str(h or "").strip().lower()).strip("_")

    headers = [_norm_header(h) for h in rows[0]]
    col_idx = {h: idx for idx, h in enumerate(headers) if h}
    audit_items = await db.audit_items.find({}, {"_id": 0, "kode": 1}).sort("urutan", 1).to_list(500)
    item_codes = [i["kode"] for i in audit_items]
    diagnoses = await db.diagnoses.find({}, {"_id": 0}).to_list(500)
    diag_map = {d["nama"]: d["kode_icd10"].strip().upper() for d in diagnoses}
    existing_rms = {
        d["kode_rm"]
        for d in await db.audits.find({}, {"_id": 0, "kode_rm": 1}).to_list(10000)
    }

    errors: list[ImportRowError] = []
    valid_docs: list[dict] = []
    coding_extras: dict[str, tuple[str, str]] = {}
    seen_rms: set[str] = set()
    now = datetime.now(timezone.utc)

    for r_num, row in enumerate(rows[1:], start=2):
        if not any(cell is not None and str(cell).strip() != "" for cell in row):
            continue

        def _get(*aliases: str) -> str:
            for alias in aliases:
                idx = col_idx.get(_norm_header(alias))
                if idx is not None and idx < len(row):
                    val = row[idx]
                    if isinstance(val, (datetime, date)):
                        return val.strftime("%Y-%m-%d")
                    return str(val if val is not None else "").strip()
            return ""

        kode_rm = _get("kode_rm", "kode_rm_anonim", "no_rm", "koderm").upper()
        tgl_pulang = _get("tgl_pulang", "tanggal_pulang", "tgl_keluar")[:10]
        kasus = _get("kasus", "jenis_kasus")
        kecamatan = _get("kecamatan", "kecamatan_asal", "wilayah")
        rt_raw = _get("risiko_tinggi", "rt").lower()
        risiko_tinggi = rt_raw in ("ya", "true", "1", "yes")
        diag_resume = _get("diagnosis_di_resume", "diagnosis_resume", "diagnosis")
        kode_tertulis = _get("kode_icd_10_tertulis", "kode_icd10_tertulis", "kode_tertulis").upper()

        if not kode_rm:
            errors.append(ImportRowError(row=r_num, kode_rm="-", message="Kode_RM kosong"))
            continue
        if kode_rm in existing_rms or kode_rm in seen_rms:
            errors.append(ImportRowError(row=r_num, kode_rm=kode_rm, message="Kode_RM duplikat"))
            continue
        if not kasus:
            errors.append(ImportRowError(row=r_num, kode_rm=kode_rm, message="Kasus wajib diisi"))
            continue
        if not tgl_pulang or not kecamatan:
            errors.append(ImportRowError(row=r_num, kode_rm=kode_rm, message="Tgl_Pulang dan Kecamatan wajib diisi"))
            continue

        items_map: dict[str, int] = {}
        for kode in item_codes:
            val_str = _get(kode)
            items_map[kode] = 1 if val_str in ("1", "1.0", "Ya", "ya", "true") else 0

        skor, status, clean_items = await _compute_score_and_status(items_map)
        seen_rms.add(kode_rm)
        if diag_resume or kode_tertulis:
            coding_extras[kode_rm] = (diag_resume, kode_tertulis)
        valid_docs.append(
            {
                "id": str(uuid.uuid4()),
                "kode_rm": kode_rm,
                "tgl_pulang": tgl_pulang,
                "kasus": kasus,
                "kecamatan": kecamatan,
                "risiko_tinggi": risiko_tinggi,
                "items": clean_items,
                "skor": skor,
                "status": status,
                "created_at": now,
                "updated_at": now,
            }
        )

    if not dry_run and valid_docs:
        await db.audits.insert_many(valid_docs)
        for d in valid_docs:
            diag_r, kode_t = coding_extras.get(d["kode_rm"], ("", ""))
            if diag_r:
                kode_b = diag_map.get(diag_r, "tidak ditemukan")
                if not kode_t:
                    c_status = ""
                elif kode_b == "tidak ditemukan":
                    c_status = "Tidak Sesuai"
                else:
                    c_status = "Sesuai" if kode_t == kode_b else "Tidak Sesuai"
            else:
                kode_b = ""
                c_status = ""
            await db.codings.update_one(
                {"kode_rm": d["kode_rm"]},
                {
                    "$setOnInsert": {
                        "id": str(uuid.uuid4()),
                        "kode_rm": d["kode_rm"],
                        "kasus": d["kasus"],
                        "diagnosis_resume": diag_r,
                        "kode_tertulis": kode_t,
                        "kode_benar": kode_b,
                        "status": c_status,
                        "created_at": now,
                        "updated_at": now,
                    }
                },
                upsert=True,
            )

    return AuditImportResult(
        imported=len(valid_docs) if not dry_run else len(valid_docs),
        total_rows=len(valid_docs) + len(errors),
        errors=errors,
    )
