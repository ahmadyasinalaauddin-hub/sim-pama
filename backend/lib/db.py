import logging
import os
from pathlib import Path

from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo import ASCENDING, DESCENDING, IndexModel
from pymongo.errors import OperationFailure

ROOT_DIR = Path(__file__).resolve().parent.parent
load_dotenv(ROOT_DIR / ".env")

logger = logging.getLogger(__name__)

MONGO_URL = os.environ.get("MONGO_URL", "mongodb://localhost:27017")
DB_NAME = os.environ.get("DB_NAME", "farm_ts")

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]

# Register per-collection indexes here; ensure_indexes() applies them at startup.
INDEXES: dict[str, list[IndexModel]] = {
    "status_checks": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
    ],
    "params": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
    ],
    "audit_items": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("kode", ASCENDING)], name="kode", unique=True),
    ],
    "diagnoses": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("nama", ASCENDING)], name="nama", unique=True),
    ],
    "districts": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("kode_wilayah", ASCENDING)], name="kode_wilayah", unique=True),
        IndexModel([("nama", ASCENDING)], name="nama", unique=True),
    ],
    "risk_scale": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
    ],
    "audits": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("kode_rm", ASCENDING)], name="kode_rm", unique=True),
        IndexModel([("kasus", ASCENDING), ("tgl_pulang", DESCENDING)], name="kasus_tgl"),
        IndexModel([("kecamatan", ASCENDING), ("status", ASCENDING)], name="kecamatan_status"),
    ],
    "codings": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("kode_rm", ASCENDING)], name="kode_rm", unique=True),
    ],
    "risks": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("kode", ASCENDING)], name="kode", unique=True),
    ],
    "auth_users": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("email", ASCENDING)], name="email", unique=True),
    ],
}


async def ensure_indexes() -> None:
    """Apply declared MongoDB indexes idempotently at startup."""
    for collection_name, models in INDEXES.items():
        if not models:
            continue
        try:
            await db[collection_name].create_indexes(models)
        except OperationFailure as exc:
            logger.warning(
                "Index creation skipped/failed on collection %s: %s",
                collection_name,
                exc,
            )
