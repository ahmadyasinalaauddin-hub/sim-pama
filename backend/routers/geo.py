"""Router for Peta Zonasi (Geo): district aggregation & QGIS CSV export."""

import csv
import io
import json
import re
import zipfile

from fastapi import APIRouter, File, HTTPException, UploadFile
from fastapi.responses import StreamingResponse
import openpyxl
from pydantic import BaseModel

from lib.db import db
from seed import DEFAULT_DISTRICTS, DEFAULT_PARAMS

router = APIRouter(prefix="/geo", tags=["geo"])


class GeoRowOut(BaseModel):
    kode_wilayah: str
    kecamatan: str
    jml_kasus: int
    jml_hipoglikemia: int = 0
    jml_ikterus: int = 0
    jml_asfiksia: int = 0
    rata_skor: float
    jml_tidak_lengkap: int
    jml_risiko_tinggi: int
    pct_tidak_lengkap: float
    kategori: str


class GeoDistrictsResponse(BaseModel):
    rows: list[GeoRowOut]
    total: GeoRowOut
    batas_lengkap: float
    batas_kuning: float


def _zonasi_category(
    rata_skor: float,
    jml_kasus: int,
    batas_lengkap: float,
    batas_kuning: float,
) -> str:
    if jml_kasus <= 0:
        return "Tidak ada data"
    if rata_skor >= batas_lengkap:
        return "Hijau"
    if rata_skor >= batas_kuning:
        return "Kuning"
    return "Merah"


async def build_geo_summary() -> GeoDistrictsResponse:
    params = await db.params.find_one({}, {"_id": 0}) or dict(DEFAULT_PARAMS)
    batas_lengkap = float(params.get("batas_lengkap", 80.0))
    batas_kuning = float(params.get("batas_kuning", 70.0))

    districts = await db.districts.find({}, {"_id": 0}).sort("kode_wilayah", 1).to_list(100)
    if not districts:
        districts = list(DEFAULT_DISTRICTS)

    audits = await db.audits.find(
        {},
        {"_id": 0, "kecamatan": 1, "kasus": 1, "skor": 1, "status": 1, "risiko_tinggi": 1},
    ).to_list(5000)

    by_kec: dict[str, list[dict]] = {}
    for a in audits:
        kec = str(a.get("kecamatan", "")).strip()
        if kec:
            by_kec.setdefault(kec, []).append(a)

    # If none of the configured districts match the audits (e.g. user imported
    # data from another city like Kota Yogyakarta), dynamically use the
    # districts present in audits; otherwise include any extra audit districts too.
    configured_names = {str(d["nama"]) for d in districts}
    matched_any = any(name in by_kec for name in configured_names)

    effective_districts: list[dict] = []
    if audits and not matched_any:
        for idx, kec_name in enumerate(sorted(by_kec.keys()), start=1):
            effective_districts.append(
                {"kode_wilayah": f"KEC{idx:02d}", "nama": kec_name}
            )
    else:
        effective_districts = list(districts)
        extra_names = sorted(k for k in by_kec.keys() if k not in configured_names)
        for idx, kec_name in enumerate(extra_names, start=len(effective_districts) + 1):
            effective_districts.append(
                {"kode_wilayah": f"KEC{idx:02d}", "nama": kec_name}
            )

    rows: list[GeoRowOut] = []
    total_kasus = 0
    total_hipo = 0
    total_ikterus = 0
    total_asfiksia = 0
    total_skor_sum = 0.0
    total_tidak_lengkap = 0
    total_risiko_tinggi = 0

    for d in effective_districts:
        nama = str(d["nama"])
        kode_wilayah = str(d["kode_wilayah"])
        items = by_kec.get(nama, [])
        jml_kasus = len(items)
        jml_hipo = sum(1 for x in items if "hipoglikemia" in str(x.get("kasus", "")).lower())
        jml_ikterus = sum(1 for x in items if "ikterus" in str(x.get("kasus", "")).lower())
        jml_asfiksia = sum(1 for x in items if "asfiksia" in str(x.get("kasus", "")).lower())
        rata_skor = (
            round(sum(float(x.get("skor", 0)) for x in items) / jml_kasus, 1)
            if jml_kasus > 0
            else 0.0
        )
        jml_tidak_lengkap = sum(
            1 for x in items if x.get("status") != "Lengkap"
        )
        jml_risiko_tinggi = sum(1 for x in items if bool(x.get("risiko_tinggi")))
        pct_tidak_lengkap = (
            round((jml_tidak_lengkap / jml_kasus) * 100, 1)
            if jml_kasus > 0
            else 0.0
        )
        kategori = _zonasi_category(rata_skor, jml_kasus, batas_lengkap, batas_kuning)

        rows.append(
            GeoRowOut(
                kode_wilayah=kode_wilayah,
                kecamatan=nama,
                jml_kasus=jml_kasus,
                jml_hipoglikemia=jml_hipo,
                jml_ikterus=jml_ikterus,
                jml_asfiksia=jml_asfiksia,
                rata_skor=rata_skor,
                jml_tidak_lengkap=jml_tidak_lengkap,
                jml_risiko_tinggi=jml_risiko_tinggi,
                pct_tidak_lengkap=pct_tidak_lengkap,
                kategori=kategori,
            )
        )

        total_kasus += jml_kasus
        total_hipo += jml_hipo
        total_ikterus += jml_ikterus
        total_asfiksia += jml_asfiksia
        total_skor_sum += sum(float(x.get("skor", 0)) for x in items)
        total_tidak_lengkap += jml_tidak_lengkap
        total_risiko_tinggi += jml_risiko_tinggi

    total_rata = round(total_skor_sum / total_kasus, 1) if total_kasus > 0 else 0.0
    total_pct_tidak = (
        round((total_tidak_lengkap / total_kasus) * 100, 1)
        if total_kasus > 0
        else 0.0
    )
    total_row = GeoRowOut(
        kode_wilayah="TOTAL",
        kecamatan="Semua Kecamatan",
        jml_kasus=total_kasus,
        jml_hipoglikemia=total_hipo,
        jml_ikterus=total_ikterus,
        jml_asfiksia=total_asfiksia,
        rata_skor=total_rata,
        jml_tidak_lengkap=total_tidak_lengkap,
        jml_risiko_tinggi=total_risiko_tinggi,
        pct_tidak_lengkap=total_pct_tidak,
        kategori=_zonasi_category(total_rata, total_kasus, batas_lengkap, batas_kuning),
    )

    return GeoDistrictsResponse(
        rows=rows,
        total=total_row,
        batas_lengkap=batas_lengkap,
        batas_kuning=batas_kuning,
    )


@router.get("/districts", response_model=GeoDistrictsResponse)
async def get_geo_districts():
    return await build_geo_summary()


@router.get("/export-csv")
async def export_geo_csv():
    summary = await build_geo_summary()
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "KODE_WILAYAH",
            "KECAMATAN",
            "JML_KASUS",
            "RATA_SKOR",
            "JML_TIDAK_LENGKAP",
            "JML_RISIKO_TINGGI",
            "PCT_TIDAK_LENGKAP",
            "KATEGORI",
        ]
    )
    for row in summary.rows:
        writer.writerow(
            [
                row.kode_wilayah,
                row.kecamatan,
                row.jml_kasus,
                row.rata_skor,
                row.jml_tidak_lengkap,
                row.jml_risiko_tinggi,
                row.pct_tidak_lengkap,
                row.kategori,
            ]
        )

    content = buf.getvalue().encode("utf-8")
    return StreamingResponse(
        io.BytesIO(content),
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": 'attachment; filename="zonasi-sleman-qgis.csv"'
        },
    )


def _norm_col(name: object) -> str:
    return re.sub(r"[^a-z0-9]+", "_", str(name or "").strip().lower()).strip("_")


def _extract_district_name(props: dict) -> str:
    preferred = (
        "KECAMATAN",
        "WADMKC",
        "NAMOBJ",
        "NAME_3",
        "NAME",
        "NAMA",
        "KEC",
        "DISTRICT",
    )
    upper_map = {str(k).upper(): v for k, v in props.items()}
    for key in preferred:
        if key in upper_map and str(upper_map[key] or "").strip():
            return str(upper_map[key]).strip()
    for val in props.values():
        if isinstance(val, str) and val.strip():
            return val.strip()
    return "Wilayah"


@router.post("/upload-map")
async def upload_qgis_map(file: UploadFile = File(...)):
    """Upload QGIS Shapefile (.zip containing .shp+.dbf, standalone .shp, or .geojson)."""
    import shapefile

    raw = await file.read()
    filename = (file.filename or "").lower()
    features: list[dict] = []

    if filename.endswith((".geojson", ".json")):
        try:
            gj = json.loads(raw.decode("utf-8-sig"))
            raw_features = gj.get("features", []) if isinstance(gj, dict) else []
            for idx, feat in enumerate(raw_features):
                props = dict(feat.get("properties") or {})
                props["_kecamatan"] = _extract_district_name(props) or f"Wilayah {idx + 1}"
                features.append(
                    {
                        "type": "Feature",
                        "properties": props,
                        "geometry": feat.get("geometry"),
                    }
                )
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"File GeoJSON tidak valid: {exc}") from exc
    elif filename.endswith(".zip"):
        try:
            zf = zipfile.ZipFile(io.BytesIO(raw))
            shp_name = next((n for n in zf.namelist() if n.lower().endswith(".shp")), None)
            dbf_name = next((n for n in zf.namelist() if n.lower().endswith(".dbf")), None)
            if not shp_name:
                raise HTTPException(status_code=400, detail="File .zip tidak berisi file .shp.")
            shp_bytes = io.BytesIO(zf.read(shp_name))
            dbf_bytes = io.BytesIO(zf.read(dbf_name)) if dbf_name else None
            reader = shapefile.Reader(shp=shp_bytes, dbf=dbf_bytes)
            field_names = [f[0] for f in reader.fields[1:]] if reader.fields else []
            for idx, sr in enumerate(reader.shapeRecords()):
                props = dict(zip(field_names, sr.record)) if field_names else {}
                props["_kecamatan"] = _extract_district_name(props) or f"Wilayah {idx + 1}"
                features.append(
                    {
                        "type": "Feature",
                        "properties": props,
                        "geometry": sr.shape.__geo_interface__,
                    }
                )
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"Gagal membaca Shapefile .zip: {exc}") from exc
    elif filename.endswith(".shp"):
        try:
            reader = shapefile.Reader(shp=io.BytesIO(raw))
            for idx, shape in enumerate(reader.shapes()):
                props = {"_kecamatan": f"Wilayah {idx + 1}"}
                features.append(
                    {
                        "type": "Feature",
                        "properties": props,
                        "geometry": shape.__geo_interface__,
                    }
                )
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"Gagal membaca file .shp: {exc}") from exc
    else:
        raise HTTPException(
            status_code=400,
            detail="Format peta harus .zip (Shapefile QGIS), .shp, atau .geojson",
        )

    if not features:
        raise HTTPException(status_code=400, detail="Tidak ada poligon/fitur ditemukan pada file peta.")

    fc = {"type": "FeatureCollection", "features": features}
    await db.geo_maps.replace_one(
        {"id": "active-map"},
        {"id": "active-map", "filename": file.filename, "geojson": fc},
        upsert=True,
    )
    return {"filename": file.filename, "feature_count": len(features), "geojson": fc}


@router.post("/upload-disease")
async def upload_disease_counts(file: UploadFile = File(...)):
    """Upload Excel/CSV of SC & Ikterus Neonatorum counts per kecamatan."""
    raw = await file.read()
    filename = (file.filename or "").lower()
    rows: list[list] = []

    if filename.endswith(".csv"):
        text = raw.decode("utf-8-sig", errors="replace")
        rows = list(csv.reader(io.StringIO(text)))
    elif filename.endswith(".xlsx"):
        try:
            wb = openpyxl.load_workbook(io.BytesIO(raw), data_only=True)
            ws = wb.active
            rows = [list(r) for r in ws.iter_rows(values_only=True)]
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"File .xlsx tidak valid: {exc}") from exc
    else:
        raise HTTPException(status_code=400, detail="Format data penyakit harus .xlsx atau .csv")

    if len(rows) < 2:
        raise HTTPException(status_code=400, detail="File data penyakit kosong.")

    headers = [_norm_col(h) for h in rows[0]]
    col_idx = {h: idx for idx, h in enumerate(headers) if h}

    def _get_col(row: list, *aliases: str) -> str:
        for a in aliases:
            idx = col_idx.get(_norm_col(a))
            if idx is not None and idx < len(row) and row[idx] is not None:
                return str(row[idx]).strip()
        return ""

    # Detect whether this is a summary table (has SC / Ikterus numeric columns)
    # or a row-level patient table (has Kasus column).
    has_summary_cols = any(
        _norm_col(a) in col_idx
        for a in ("sc", "jumlah_sc", "jml_sc", "ikterus", "ikterus_neonatorum", "jumlah_ikterus", "bayi_kuning")
    )

    agg: dict[str, dict[str, int]] = {}
    for row in rows[1:]:
        if not any(c is not None and str(c).strip() != "" for c in row):
            continue
        kec = _get_col(row, "kecamatan", "kecamatan_asal", "wadmkc", "namobj", "wilayah")
        if not kec:
            continue
        entry = agg.setdefault(kec, {"sc_count": 0, "ikterus_count": 0, "other_count": 0})
        if has_summary_cols:
            sc_raw = _get_col(row, "sc", "jumlah_sc", "jml_sc")
            ik_raw = _get_col(row, "ikterus", "ikterus_neonatorum", "jumlah_ikterus", "jml_ikterus", "bayi_kuning")
            try:
                entry["sc_count"] += int(float(sc_raw)) if sc_raw else 0
            except ValueError:
                pass
            try:
                entry["ikterus_count"] += int(float(ik_raw)) if ik_raw else 0
            except ValueError:
                pass
        else:
            kasus = _get_col(row, "kasus", "diagnosis", "penyakit").lower()
            if "sc" in kasus or "seksio" in kasus or "caesar" in kasus:
                entry["sc_count"] += 1
            elif "ikterus" in kasus or "kuning" in kasus:
                entry["ikterus_count"] += 1
            else:
                entry["other_count"] += 1

    result_rows = [
        {
            "kecamatan": kec,
            "sc_count": vals["sc_count"],
            "ikterus_count": vals["ikterus_count"],
            "total_kasus": vals["sc_count"] + vals["ikterus_count"] + vals["other_count"],
        }
        for kec, vals in sorted(agg.items())
    ]

    await db.geo_diseases.replace_one(
        {"id": "active-disease"},
        {"id": "active-disease", "filename": file.filename, "rows": result_rows},
        upsert=True,
    )
    return {"filename": file.filename, "rows": result_rows}


@router.get("/custom-layer")
async def get_custom_geo_layer():
    """Return uploaded QGIS map GeoJSON and SC/Ikterus disease counts."""
    map_doc = await db.geo_maps.find_one({"id": "active-map"}, {"_id": 0})
    dis_doc = await db.geo_diseases.find_one({"id": "active-disease"}, {"_id": 0})
    return {
        "map_filename": map_doc.get("filename") if map_doc else None,
        "geojson": map_doc.get("geojson") if map_doc else None,
        "disease_filename": dis_doc.get("filename") if dis_doc else None,
        "diseases": dis_doc.get("rows", []) if dis_doc else [],
    }
