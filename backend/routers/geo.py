"""Router for Peta Zonasi (Geo): district aggregation & QGIS CSV export."""

import csv
import io

from fastapi import APIRouter
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from lib.db import db
from seed import DEFAULT_DISTRICTS, DEFAULT_PARAMS

router = APIRouter(prefix="/geo", tags=["geo"])


class GeoRowOut(BaseModel):
    kode_wilayah: str
    kecamatan: str
    jml_kasus: int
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
        {"_id": 0, "kecamatan": 1, "skor": 1, "status": 1, "risiko_tinggi": 1},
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
    total_skor_sum = 0.0
    total_tidak_lengkap = 0
    total_risiko_tinggi = 0

    for d in effective_districts:
        nama = str(d["nama"])
        kode_wilayah = str(d["kode_wilayah"])
        items = by_kec.get(nama, [])
        jml_kasus = len(items)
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
                rata_skor=rata_skor,
                jml_tidak_lengkap=jml_tidak_lengkap,
                jml_risiko_tinggi=jml_risiko_tinggi,
                pct_tidak_lengkap=pct_tidak_lengkap,
                kategori=kategori,
            )
        )

        total_kasus += jml_kasus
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
