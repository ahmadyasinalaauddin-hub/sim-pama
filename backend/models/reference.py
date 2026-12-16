"""Pydantic models for Data Acuan (Reference Master Data)."""

from typing import Literal
from pydantic import BaseModel, Field

KomponenAudit = Literal[
    "Kelengkapan",
    "Keakuratan",
    "Ketepatan Waktu",
    "Aspek Legal",
]


class ParameterUpdate(BaseModel):
    nama_rs: str = Field(..., min_length=1)
    unit: str = Field(..., min_length=1)
    periode: str = Field(..., min_length=1)
    batas_lengkap: float = Field(..., ge=0, le=100)
    total_persalinan: int = Field(..., ge=0)
    jumlah_sc: int = Field(..., ge=0)
    batas_kuning: float = Field(..., ge=0, le=100)


class ParameterOut(ParameterUpdate):
    id: str


class AuditItemCreate(BaseModel):
    kode: str = Field(..., min_length=1, max_length=20)
    item: str = Field(..., min_length=1)
    komponen: KomponenAudit
    bobot: int = Field(..., ge=1, le=10)
    dampak: int = Field(..., ge=1, le=5)
    standar: str = Field(..., min_length=1)
    risiko: str = Field(..., min_length=1)
    urutan: int | None = None


class AuditItemUpdate(BaseModel):
    kode: str = Field(..., min_length=1, max_length=20)
    item: str = Field(..., min_length=1)
    komponen: KomponenAudit
    bobot: int = Field(..., ge=1, le=10)
    dampak: int = Field(..., ge=1, le=5)
    standar: str = Field(..., min_length=1)
    risiko: str = Field(..., min_length=1)
    urutan: int | None = None


class AuditItemOut(AuditItemCreate):
    id: str


class DiagnosisCreate(BaseModel):
    nama: str = Field(..., min_length=1)
    kode_icd10: str = Field(..., min_length=1, max_length=20)


class DiagnosisUpdate(BaseModel):
    nama: str = Field(..., min_length=1)
    kode_icd10: str = Field(..., min_length=1, max_length=20)


class DiagnosisOut(DiagnosisCreate):
    id: str


class DistrictCreate(BaseModel):
    kode_wilayah: str = Field(..., min_length=1, max_length=20)
    nama: str = Field(..., min_length=1)


class DistrictUpdate(BaseModel):
    kode_wilayah: str = Field(..., min_length=1, max_length=20)
    nama: str = Field(..., min_length=1)


class DistrictOut(DistrictCreate):
    id: str


class RiskScaleUpdate(BaseModel):
    batas_tinggi: int = Field(..., ge=1, le=25)
    batas_sedang: int = Field(..., ge=1, le=25)
    likelihood_gt_50: int = Field(5, ge=1, le=5)
    likelihood_gt_30: int = Field(4, ge=1, le=5)
    likelihood_gt_20: int = Field(3, ge=1, le=5)
    likelihood_gt_10: int = Field(2, ge=1, le=5)
    likelihood_default: int = Field(1, ge=1, le=5)


class RiskScaleOut(RiskScaleUpdate):
    id: str
