"""Multi-sheet Excel (.xlsx) export & import router for SIM-PAMA RS."""

from datetime import datetime, timezone
from io import BytesIO
import uuid

from fastapi import APIRouter, File, HTTPException, UploadFile
from fastapi.responses import StreamingResponse
import openpyxl
from openpyxl.styles import Font, PatternFill

from lib.db import db, ensure_indexes
from seed import DEFAULT_PARAMS, DEFAULT_RISK_SCALE

router = APIRouter(prefix="/workbook", tags=["workbook"])

HEADER_FILL = PatternFill(start_color="0F5C63", end_color="0F5C63", fill_type="solid")
HEADER_FONT = Font(color="FFFFFF", bold=True)


def _style_header(ws, headers: list[str]) -> None:
    ws.append(headers)
    for col_idx in range(1, len(headers) + 1):
        cell = ws.cell(row=1, column=col_idx)
        cell.fill = HEADER_FILL
        cell.font = HEADER_FONT


@router.get("/export")
async def export_workbook():
    """Export all SIM-PAMA RS reference and transactional collections into a single multi-sheet .xlsx."""
    wb = openpyxl.Workbook()
    # Remove default sheet
    wb.remove(wb.active)

    params_doc = await db.params.find_one({}, {"_id": 0}) or dict(DEFAULT_PARAMS)
    scale_doc = await db.risk_scale.find_one({}, {"_id": 0}) or dict(DEFAULT_RISK_SCALE)
    audit_items = await db.audit_items.find({}, {"_id": 0}).sort("urutan", 1).to_list(500)
    diagnoses = await db.diagnoses.find({}, {"_id": 0}).sort("nama", 1).to_list(500)
    districts = await db.districts.find({}, {"_id": 0}).sort("kode_wilayah", 1).to_list(500)
    audits = await db.audits.find({}, {"_id": 0}).sort("kode_rm", 1).to_list(10000)
    codings = await db.codings.find({}, {"_id": 0}).sort("kode_rm", 1).to_list(10000)
    risks = await db.risks.find({}, {"_id": 0}).to_list(500)

    # Sheet 1: Parameter
    ws_params = wb.create_sheet("Parameter")
    _style_header(ws_params, ["Kunci", "Nilai"])
    for key in [
        "nama_rs",
        "unit",
        "periode",
        "batas_lengkap",
        "total_persalinan",
        "jumlah_sc",
        "batas_kuning",
    ]:
        ws_params.append([key, params_doc.get(key)])
    for key in [
        "batas_tinggi",
        "batas_sedang",
        "likelihood_gt_50",
        "likelihood_gt_30",
        "likelihood_gt_20",
        "likelihood_gt_10",
        "likelihood_default",
    ]:
        ws_params.append([key, scale_doc.get(key)])

    # Sheet 2: Item_Audit
    ws_items = wb.create_sheet("Item_Audit")
    _style_header(
        ws_items,
        ["Kode", "Item", "Komponen", "Bobot", "Dampak", "Standar", "Risiko", "Urutan"],
    )
    for item in audit_items:
        ws_items.append(
            [
                item.get("kode"),
                item.get("item"),
                item.get("komponen"),
                item.get("bobot"),
                item.get("dampak"),
                item.get("standar"),
                item.get("risiko"),
                item.get("urutan", 1),
            ]
        )

    # Sheet 3: Diagnosis_ICD10
    ws_diag = wb.create_sheet("Diagnosis_ICD10")
    _style_header(ws_diag, ["Diagnosis", "Kode_ICD10"])
    for d in diagnoses:
        ws_diag.append([d.get("nama"), d.get("kode_icd10")])

    # Sheet 4: Kecamatan
    ws_dist = wb.create_sheet("Kecamatan")
    _style_header(ws_dist, ["KODE_WILAYAH", "KECAMATAN"])
    for d in districts:
        ws_dist.append([d.get("kode_wilayah"), d.get("nama")])

    # Sheet 5: Input_Audit
    ws_audit = wb.create_sheet("Input_Audit")
    item_codes = [i["kode"] for i in audit_items]
    _style_header(
        ws_audit,
        ["Kode_RM", "Tgl_Pulang", "Kasus", "Kecamatan", "Risiko_Tinggi", *item_codes, "Skor", "Status"],
    )
    for a in audits:
        items_map = a.get("items", {})
        ws_audit.append(
            [
                a.get("kode_rm"),
                a.get("tgl_pulang"),
                a.get("kasus"),
                a.get("kecamatan"),
                "Ya" if a.get("risiko_tinggi") else "Tidak",
                *[int(items_map.get(k, 0)) for k in item_codes],
                a.get("skor", 0),
                a.get("status", "Tidak Lengkap"),
            ]
        )

    # Sheet 6: Kodifikasi
    ws_coding = wb.create_sheet("Kodifikasi")
    _style_header(
        ws_coding,
        ["Kode_RM", "Kasus", "Diagnosis_Resume", "Kode_Tertulis", "Kode_Benar", "Status"],
    )
    for c in codings:
        ws_coding.append(
            [
                c.get("kode_rm"),
                c.get("kasus"),
                c.get("diagnosis_resume"),
                c.get("kode_tertulis"),
                c.get("kode_benar"),
                c.get("status"),
            ]
        )

    # Sheet 7: Risiko_Akreditasi
    ws_risk = wb.create_sheet("Risiko_Akreditasi")
    _style_header(
        ws_risk,
        ["Kode", "Mitigasi", "PIC", "Tenggat", "Status", "Is_Custom", "Risiko", "Standar", "Dampak", "Likelihood"],
    )
    for r in risks:
        ws_risk.append(
            [
                r.get("kode"),
                r.get("mitigasi"),
                r.get("pic"),
                r.get("tenggat"),
                r.get("status"),
                "Ya" if r.get("is_custom") else "Tidak",
                r.get("risiko", ""),
                r.get("standar", ""),
                r.get("dampak", ""),
                r.get("likelihood", ""),
            ]
        )

    buf = BytesIO()
    wb.save(buf)
    buf.seek(0)
    filename = f"SIMPAMA_RS_Export_{datetime.now(timezone.utc).strftime('%Y%m%d')}.xlsx"
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post("/import")
async def import_workbook(file: UploadFile = File(...)):
    """Import multi-sheet .xlsx workbook back into MongoDB collections."""
    if not file.filename or not file.filename.lower().endswith(".xlsx"):
        raise HTTPException(status_code=400, detail="File harus berformat .xlsx")

    content = await file.read()
    try:
        wb = openpyxl.load_workbook(BytesIO(content), data_only=True)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Gagal membaca file .xlsx: {exc}") from exc

    summary: dict[str, int] = {}
    now = datetime.now(timezone.utc)

    # 1. Parameter
    if "Parameter" in wb.sheetnames:
        ws = wb["Parameter"]
        params_doc = dict(DEFAULT_PARAMS)
        scale_doc = dict(DEFAULT_RISK_SCALE)
        for row in ws.iter_rows(min_row=2, values_only=True):
            if not row or not row[0]:
                continue
            key, val = str(row[0]).strip(), row[1]
            if key in params_doc and val is not None:
                if key in ("batas_lengkap", "batas_kuning"):
                    params_doc[key] = float(val)
                elif key in ("total_persalinan", "jumlah_sc"):
                    params_doc[key] = int(val)
                else:
                    params_doc[key] = str(val)
            elif key in scale_doc and val is not None:
                scale_doc[key] = int(val)
        await db.params.delete_many({})
        await db.params.insert_one(params_doc)
        await db.risk_scale.delete_many({})
        await db.risk_scale.insert_one(scale_doc)
        summary["params"] = 1

    # 2. Item_Audit
    if "Item_Audit" in wb.sheetnames:
        ws = wb["Item_Audit"]
        items_to_insert = []
        for idx, row in enumerate(ws.iter_rows(min_row=2, values_only=True), start=1):
            if not row or not row[0]:
                continue
            items_to_insert.append(
                {
                    "id": str(uuid.uuid4()),
                    "kode": str(row[0]).strip().upper(),
                    "item": str(row[1] or "").strip(),
                    "komponen": str(row[2] or "Kelengkapan").strip(),
                    "bobot": int(row[3] or 1),
                    "dampak": int(row[4] or 3),
                    "standar": str(row[5] or "").strip(),
                    "risiko": str(row[6] or "").strip(),
                    "urutan": int(row[7] or idx) if len(row) > 7 and row[7] else idx,
                }
            )
        if items_to_insert:
            await db.audit_items.delete_many({})
            await db.audit_items.insert_many(items_to_insert)
            summary["audit_items"] = len(items_to_insert)

    # 3. Diagnosis_ICD10
    if "Diagnosis_ICD10" in wb.sheetnames:
        ws = wb["Diagnosis_ICD10"]
        diags_to_insert = []
        for row in ws.iter_rows(min_row=2, values_only=True):
            if not row or not row[0]:
                continue
            diags_to_insert.append(
                {
                    "id": str(uuid.uuid4()),
                    "nama": str(row[0]).strip(),
                    "kode_icd10": str(row[1] or "").strip().upper(),
                }
            )
        if diags_to_insert:
            await db.diagnoses.delete_many({})
            await db.diagnoses.insert_many(diags_to_insert)
            summary["diagnoses"] = len(diags_to_insert)

    # 4. Kecamatan
    if "Kecamatan" in wb.sheetnames:
        ws = wb["Kecamatan"]
        dists_to_insert = []
        for row in ws.iter_rows(min_row=2, values_only=True):
            if not row or not row[0]:
                continue
            dists_to_insert.append(
                {
                    "id": str(uuid.uuid4()),
                    "kode_wilayah": str(row[0]).strip().upper(),
                    "nama": str(row[1] or "").strip(),
                }
            )
        if dists_to_insert:
            await db.districts.delete_many({})
            await db.districts.insert_many(dists_to_insert)
            summary["districts"] = len(dists_to_insert)

    # Load current params, items, diagnoses for score/status computation
    params_doc = await db.params.find_one({}, {"_id": 0}) or dict(DEFAULT_PARAMS)
    batas_lengkap = float(params_doc.get("batas_lengkap", 80.0))
    audit_items = await db.audit_items.find({}, {"_id": 0}).sort("urutan", 1).to_list(500)
    weights = {i["kode"]: int(i.get("bobot", 1)) for i in audit_items}
    total_weight = sum(weights.values())
    diagnoses = await db.diagnoses.find({}, {"_id": 0}).to_list(500)
    diag_map = {d["nama"]: d["kode_icd10"].upper() for d in diagnoses}

    # 5. Input_Audit
    if "Input_Audit" in wb.sheetnames:
        ws = wb["Input_Audit"]
        headers = [str(c).strip() for c in next(ws.iter_rows(min_row=1, max_row=1, values_only=True), [])]
        audits_to_insert = []
        for row in ws.iter_rows(min_row=2, values_only=True):
            if not row or not row[0]:
                continue
            kode_rm = str(row[0]).strip()
            tgl_val = row[1]
            if isinstance(tgl_val, datetime):
                tgl_pulang = tgl_val.strftime("%Y-%m-%d")
            else:
                tgl_pulang = str(tgl_val or "").strip()[:10]
            kasus = "Asfiksia" if str(row[2] or "").strip().lower() == "asfiksia" else "SC"
            kecamatan = str(row[3] or "").strip()
            risiko_tinggi = str(row[4] or "").strip().lower() in ("ya", "true", "1", "yes")
            items_dict: dict[str, int] = {}
            for idx, h in enumerate(headers):
                if h in weights and idx < len(row):
                    items_dict[h] = 1 if str(row[idx]).strip() in ("1", "True", "true", "Ya") else 0
            for k in weights:
                items_dict.setdefault(k, 0)
            earned = sum(items_dict[k] * w for k, w in weights.items())
            skor = round((earned / total_weight) * 100, 1) if total_weight else 0.0
            status = "Lengkap" if skor >= batas_lengkap else "Tidak Lengkap"
            audits_to_insert.append(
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
        await db.audits.delete_many({})
        if audits_to_insert:
            await db.audits.insert_many(audits_to_insert)
        summary["audits"] = len(audits_to_insert)

    # 6. Kodifikasi
    if "Kodifikasi" in wb.sheetnames:
        ws = wb["Kodifikasi"]
        codings_to_insert = []
        for row in ws.iter_rows(min_row=2, values_only=True):
            if not row or not row[0]:
                continue
            kode_rm = str(row[0]).strip()
            kasus = "Asfiksia" if str(row[1] or "").strip().lower() == "asfiksia" else "SC"
            diag_resume = str(row[2] or "").strip()
            kode_tertulis = str(row[3] or "").strip().upper()
            kode_benar = diag_map.get(diag_resume, "tidak ditemukan") if diag_resume else ""
            if not diag_resume or not kode_tertulis:
                status = ""
            elif kode_tertulis == kode_benar:
                status = "Sesuai"
            else:
                status = "Tidak Sesuai"
            codings_to_insert.append(
                {
                    "id": str(uuid.uuid4()),
                    "kode_rm": kode_rm,
                    "kasus": kasus,
                    "diagnosis_resume": diag_resume,
                    "kode_tertulis": kode_tertulis,
                    "kode_benar": kode_benar,
                    "status": status,
                    "created_at": now,
                    "updated_at": now,
                }
            )
        await db.codings.delete_many({})
        if codings_to_insert:
            await db.codings.insert_many(codings_to_insert)
        summary["codings"] = len(codings_to_insert)

    # 7. Risiko_Akreditasi
    if "Risiko_Akreditasi" in wb.sheetnames:
        ws = wb["Risiko_Akreditasi"]
        risks_to_insert = []
        for row in ws.iter_rows(min_row=2, values_only=True):
            if not row or not row[0]:
                continue
            is_custom = len(row) > 5 and str(row[5] or "").strip().lower() in ("ya", "true", "1")
            doc = {
                "id": str(uuid.uuid4()),
                "kode": str(row[0]).strip().upper(),
                "mitigasi": str(row[1] or "").strip(),
                "pic": str(row[2] or "").strip(),
                "tenggat": str(row[3] or "").strip()[:10],
                "status": str(row[4] or "Belum").strip(),
                "is_custom": is_custom,
            }
            if is_custom:
                doc["risiko"] = str(row[6] or "") if len(row) > 6 else ""
                doc["standar"] = str(row[7] or "") if len(row) > 7 else ""
                doc["dampak"] = int(row[8] or 3) if len(row) > 8 and row[8] else 3
                doc["likelihood"] = int(row[9] or 1) if len(row) > 9 and row[9] else 1
            risks_to_insert.append(doc)
        if risks_to_insert:
            await db.risks.delete_many({})
            await db.risks.insert_many(risks_to_insert)
            summary["risks"] = len(risks_to_insert)

    await ensure_indexes()
    return {"message": "Impor workbook .xlsx berhasil.", "imported": summary}
