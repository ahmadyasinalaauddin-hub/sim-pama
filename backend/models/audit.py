"""Pydantic models for Audit Berkas RM."""

from typing import Literal

from pydantic import BaseModel, Field

KasusType = Literal["SC", "Asfiksia"]
StatusBerkas = Literal["Lengkap", "Tidak Lengkap"]


class AuditCreateIn(BaseModel):
    kode_rm: str = Field(..., min_length=1, max_length=40)
    tgl_pulang: str = Field(..., min_length=8, max_length=20)
    kasus: KasusType
    kecamatan: str = Field(..., min_length=1, max_length=80)
    risiko_tinggi: bool = False
    items: dict[str, int] = Field(default_factory=dict)


class AuditUpdateIn(AuditCreateIn):
    pass


class ToggleItemIn(BaseModel):
    kode: str = Field(..., min_length=1, max_length=20)
    value: int | None = Field(default=None, ge=0, le=1)


class BulkDeleteIn(BaseModel):
    ids: list[str] = Field(default_factory=list)


class AuditOut(BaseModel):
    id: str
    kode_rm: str
    tgl_pulang: str
    kasus: KasusType
    kecamatan: str
    risiko_tinggi: bool
    items: dict[str, int]
    skor: float
    status: StatusBerkas


class AuditListOut(BaseModel):
    items: list[AuditOut]
    total: int
    page: int
    page_size: int


class ImportRowError(BaseModel):
    row: int
    kode_rm: str
    message: str


class AuditImportResult(BaseModel):
    imported: int
    total_rows: int
    errors: list[ImportRowError]
