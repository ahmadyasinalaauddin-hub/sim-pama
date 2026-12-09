from contextlib import asynccontextmanager
from datetime import datetime, timezone
import os
from pathlib import Path
import uuid

from dotenv import load_dotenv
from fastapi import APIRouter, FastAPI
from pydantic import BaseModel, Field
from starlette.middleware.cors import CORSMiddleware

ROOT_DIR = Path(__file__).resolve().parent
load_dotenv(ROOT_DIR / ".env")

from lib.db import client, db, ensure_indexes  # noqa: E402


class StatusCheckCreate(BaseModel):
    client_name: str


class StatusCheck(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    client_name: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


def _normalize_dt(dt: datetime) -> datetime:
    """Attach UTC tzinfo to naive datetimes returned by motor."""
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt


@asynccontextmanager
async def lifespan(_app: FastAPI):
    await ensure_indexes()
    try:
        yield
    finally:
        client.close()


app = FastAPI(title="farm-ts API", lifespan=lifespan)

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

app.include_router(api_router)
