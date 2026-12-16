"""Pydantic models for Kodifikasi ICD-10."""

from typing import Literal

from pydantic import BaseModel

KasusType = Literal["SC", "Asfiksia"]
StatusKoding = Literal["Sesuai", "Tidak Sesuai", ""]


class CodingOut(BaseModel):
    id: str
    kode_rm: str
    kasus: KasusType
    diagnosis_resume: str
    kode_tertulis: str
    kode_benar: str
    status: StatusKoding


class CodingUpdateIn(BaseModel):
    diagnosis_resume: str = ""
    kode_tertulis: str = ""
