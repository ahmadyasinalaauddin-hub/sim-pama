"""Pydantic models for Risiko & Akreditasi module."""

from typing import Literal

from pydantic import BaseModel, Field

LevelRisiko = Literal["Tinggi", "Sedang", "Rendah"]
StatusTindakLanjut = Literal["Belum", "Proses", "Selesai"]


class RiskRecordOut(BaseModel):
    id: str
    kode: str
    risiko: str
    standar: str
    pct_tidak_lengkap: float
    likelihood: int
    dampak: int
    skor_risiko: int
    level: LevelRisiko
    mitigasi: str
    pic: str
    tenggat: str
    status: StatusTindakLanjut
    is_custom: bool = False


class RiskUpdateIn(BaseModel):
    mitigasi: str | None = None
    pic: str | None = None
    tenggat: str | None = None
    status: StatusTindakLanjut | None = None
    risiko: str | None = None
    standar: str | None = None
    dampak: int | None = Field(default=None, ge=1, le=5)
    likelihood: int | None = Field(default=None, ge=1, le=5)


class CustomRiskCreateIn(BaseModel):
    kode: str = Field(min_length=1, max_length=20)
    risiko: str = Field(min_length=1, max_length=300)
    standar: str = Field(default="", max_length=150)
    likelihood: int = Field(default=3, ge=1, le=5)
    dampak: int = Field(default=3, ge=1, le=5)
    mitigasi: str = Field(default="", max_length=500)
    pic: str = Field(default="", max_length=150)
    tenggat: str = Field(default="", max_length=20)
    status: StatusTindakLanjut = "Belum"
