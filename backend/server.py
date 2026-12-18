import asyncio
from contextlib import asynccontextmanager
from datetime import datetime, timezone
import os
from pathlib import Path
import uuid

from dotenv import load_dotenv
from fastapi import APIRouter, FastAPI, Request
from pydantic import BaseModel, Field
from starlette.middleware.cors import CORSMiddleware

ROOT_DIR = Path(__file__).resolve().parent
load_dotenv(ROOT_DIR / ".env")

from lib.db import client, db, ensure_indexes  # noqa: E402
from routers.audit import router as audit_router  # noqa: E402
from routers.auth import ensure_default_users, router as auth_router  # noqa: E402
from routers.coding import router as coding_router  # noqa: E402
from routers.dashboard import router as dashboard_router  # noqa: E402
from routers.geo import router as geo_router  # noqa: E402
from routers.reference import recalculate_all_codings, router as reference_router  # noqa: E402
from routers.risk import router as risk_router  # noqa: E402
from routers.stats import router as stats_router  # noqa: E402
from routers.system import router as system_router  # noqa: E402
from routers.workbook import router as workbook_router  # noqa: E402
from seed import DEFAULT_DIAGNOSES, DEFAULT_DISTRICTS, reset_to_seed  # noqa: E402


class StatusCheckCreate(BaseModel):
    client_name: str


class StatusCheck(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    client_name: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


def _normalize_dt(dt: datetime) -> datetime:
    """Attach UTC tzinfo to naive datetimes returned by motor."""
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt


_init_done = False
_init_lock = asyncio.Lock()


async def _ensure_initialized() -> None:
    global _init_done
    if _init_done:
        return
    async with _init_lock:
        if _init_done:
            return
        await ensure_indexes()
        await ensure_default_users()
        if await db.params.count_documents({}) == 0 and await db.audit_items.count_documents({}) == 0:
            await reset_to_seed()
        else:
            if await db.districts.find_one({"nama": "Sleman"}):
                await db.districts.delete_many({})
                await db.districts.insert_many([dict(d) for d in DEFAULT_DISTRICTS])
            # Migrate kasus labels: Hipoglikemia -> Hipoglikemia neonatal
            await db.audits.update_many(
                {"kasus": {"$in": ["SC", "Hipoglikemia"]}},
                {"$set": {"kasus": "Hipoglikemia neonatal"}},
            )
            await db.audits.update_many(
                {"kasus": "Ikterus"},
                {"$set": {"kasus": "Ikterus neonatorum"}},
            )
            await db.codings.update_many(
                {"kasus": {"$in": ["SC", "Hipoglikemia"]}},
                {"$set": {"kasus": "Hipoglikemia neonatal"}},
            )
            await db.codings.update_many(
                {"kasus": "Ikterus"},
                {"$set": {"kasus": "Ikterus neonatorum"}},
            )
            # Replace/organize diagnoses with full ICD-10 2019 catalog if not yet upgraded
            if not await db.diagnoses.find_one({"id": "diag-37"}):
                await db.diagnoses.delete_many({})
                await db.diagnoses.insert_many([dict(d) for d in DEFAULT_DIAGNOSES])
            # Keep stored coding status synchronized with _evaluate_coding
            await recalculate_all_codings()
        _init_done = True


@asynccontextmanager
async def lifespan(_app: FastAPI):
    await _ensure_initialized()
    try:
        yield
    finally:
        client.close()


app = FastAPI(title="SIM-PAMA RS API", lifespan=lifespan)


@app.middleware("http")
async def ensure_db_ready(request: Request, call_next):
    if not _init_done and request.url.path.startswith("/api"):
        await _ensure_initialized()
    return await call_next(request)

api_router = APIRouter(prefix="/api")


@api_router.get("/")
async def root():
    return {"message": "Hello World"}


@api_router.post("/status", response_model=StatusCheck)
async def create_status_check(payload: StatusCheckCreate):
    status_obj = StatusCheck(client_name=payload.client_name)
    await db.status_checks.insert_one(status_obj.model_dump())
    return status_obj


@api_router.get("/status", response_model=list[StatusCheck])
async def get_status_checks():
    docs = await db.status_checks.find({}, {"_id": 0}).to_list(1000)
    results: list[StatusCheck] = []
    for doc in docs:
        if isinstance(doc.get("timestamp"), datetime):
            doc["timestamp"] = _normalize_dt(doc["timestamp"])
        results.append(StatusCheck(**doc))
    return results


cors_origins_raw = os.environ.get("CORS_ORIGINS", "http://localhost:3000")
cors_origins = [origin.strip() for origin in cors_origins_raw.split(",") if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)

api_router.include_router(system_router)
api_router.include_router(auth_router)
api_router.include_router(reference_router)
api_router.include_router(workbook_router)
api_router.include_router(audit_router)
api_router.include_router(coding_router)
api_router.include_router(stats_router)
api_router.include_router(risk_router)
api_router.include_router(geo_router)
api_router.include_router(dashboard_router)

app.include_router(api_router)
