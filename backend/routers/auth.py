"""Authentication & Role-Based Access Control router (Developer, Admin, Petugas VK)."""

from datetime import datetime, timedelta, timezone
import hashlib
import hmac
import json
import os
import secrets
import uuid

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, Field

from lib.db import db

router = APIRouter(prefix="/auth", tags=["auth"])

AUTH_SECRET = os.environ.get("AUTH_SECRET", "simpama-rs-vk-secret-2026-change-in-prod")
IDLE_TIMEOUT_MINUTES = 3

DEVELOPER_EMAIL = os.environ.get("DEVELOPER_EMAIL", "developer@simpama.rs").strip().lower()
DEVELOPER_PASSWORD = os.environ.get("DEVELOPER_PASSWORD", "SimpamaDev2026!")


class LoginIn(BaseModel):
    email: str = Field(..., min_length=3)
    password: str = Field(..., min_length=1)


class UserOut(BaseModel):
    id: str
    email: str
    name: str
    role: str  # "developer" | "admin" | "petugas_vk"
    active: bool = True


class LoginOut(BaseModel):
    token: str
    user: UserOut
    idle_timeout_seconds: int = IDLE_TIMEOUT_MINUTES * 60


class AdminEmailsIn(BaseModel):
    emails: str  # comma-separated admin emails
    default_password: str = Field(default="SimpamaVK2026!", min_length=6)


class CreateUserIn(BaseModel):
    email: str = Field(..., min_length=3)
    name: str = Field(..., min_length=1)
    password: str = Field(..., min_length=4)
    role: str = Field(default="admin")


def _hash_password(password: str, salt: str | None = None) -> str:
    s = salt or secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), s.encode("utf-8"), 100_000).hex()
    return f"{s}${digest}"


def _verify_password(password: str, stored: str) -> bool:
    if "$" not in stored:
        return hmac.compare_digest(password, stored)
    salt, _ = stored.split("$", 1)
    return hmac.compare_digest(_hash_password(password, salt), stored)


def _sign_token(payload: dict) -> str:
    raw = json.dumps(payload, separators=(",", ":")).encode("utf-8")
    b64 = raw.hex()
    sig = hmac.new(AUTH_SECRET.encode("utf-8"), b64.encode("utf-8"), hashlib.sha256).hexdigest()
    return f"{b64}.{sig}"


def _verify_token(token: str) -> dict | None:
    if "." not in token:
        return None
    b64, sig = token.split(".", 1)
    expected = hmac.new(AUTH_SECRET.encode("utf-8"), b64.encode("utf-8"), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(sig, expected):
        return None
    try:
        data = json.loads(bytes.fromhex(b64).decode("utf-8"))
        if data.get("exp", 0) < datetime.now(timezone.utc).timestamp():
            return None
        return data
    except Exception:
        return None


async def ensure_default_users() -> None:
    """Ensure developer account and any ADMIN_EMAILS env accounts exist."""
    dev = await db.auth_users.find_one({"email": DEVELOPER_EMAIL}, {"_id": 0})
    if not dev:
        await db.auth_users.insert_one(
            {
                "id": "user-developer",
                "email": DEVELOPER_EMAIL,
                "name": "Developer SIM-PAMA",
                "role": "developer",
                "password_hash": _hash_password(DEVELOPER_PASSWORD),
                "active": True,
                "created_at": datetime.now(timezone.utc),
            }
        )

    admin_env = os.environ.get("ADMIN_EMAILS", "")
    for raw_email in admin_env.split(","):
        email = raw_email.strip().lower()
        if not email or "@" not in email:
            continue
        if not await db.auth_users.find_one({"email": email}):
            await db.auth_users.insert_one(
                {
                    "id": str(uuid.uuid4()),
                    "email": email,
                    "name": email.split("@")[0].title(),
                    "role": "admin",
                    "password_hash": _hash_password("SimpamaVK2026!"),
                    "active": True,
                    "created_at": datetime.now(timezone.utc),
                }
            )


async def get_current_user(authorization: str | None = Header(default=None)) -> UserOut:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Sesi tidak valid. Silakan login kembali.")
    token = authorization.removeprefix("Bearer ").strip()
    payload = _verify_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Sesi telah berakhir. Silakan login kembali.")
    return UserOut(
        id=str(payload["id"]),
        email=str(payload["email"]),
        name=str(payload["name"]),
        role=str(payload["role"]),
        active=True,
    )


@router.post("/login", response_model=LoginOut)
async def login(payload: LoginIn):
    await ensure_default_users()
    email = payload.email.strip().lower()
    user = await db.auth_users.find_one({"email": email}, {"_id": 0})

    if not user or not user.get("active", True):
        raise HTTPException(status_code=401, detail="Email atau password salah.")

    if not _verify_password(payload.password, str(user.get("password_hash", ""))):
        raise HTTPException(status_code=401, detail="Email atau password salah.")

    exp = (datetime.now(timezone.utc) + timedelta(hours=12)).timestamp()
    token = _sign_token(
        {
            "id": user["id"],
            "email": user["email"],
            "name": user["name"],
            "role": user["role"],
            "exp": exp,
        }
    )
    return LoginOut(
        token=token,
        user=UserOut(
            id=user["id"],
            email=user["email"],
            name=user["name"],
            role=user["role"],
            active=True,
        ),
        idle_timeout_seconds=IDLE_TIMEOUT_MINUTES * 60,
    )


@router.get("/me", response_model=UserOut)
async def get_me(user: UserOut = Depends(get_current_user)):
    return user


@router.get("/users", response_model=list[UserOut])
async def list_users(user: UserOut = Depends(get_current_user)):
    if user.role not in ("developer", "admin"):
        raise HTTPException(status_code=403, detail="Hanya Developer/Admin yang dapat melihat daftar akses.")
    await ensure_default_users()
    docs = await db.auth_users.find({}, {"_id": 0, "password_hash": 0}).sort("role", 1).to_list(200)
    return [UserOut(**d) for d in docs]


@router.post("/users", response_model=UserOut, status_code=201)
async def create_user(payload: CreateUserIn, user: UserOut = Depends(get_current_user)):
    if user.role not in ("developer", "admin"):
        raise HTTPException(status_code=403, detail="Hanya Developer/Admin yang dapat menambah akun.")
    email = payload.email.strip().lower()
    if await db.auth_users.find_one({"email": email}):
        raise HTTPException(status_code=409, detail=f"Email '{email}' sudah terdaftar.")
    role = payload.role if payload.role in ("developer", "admin", "petugas_vk") else "petugas_vk"
    doc = {
        "id": str(uuid.uuid4()),
        "email": email,
        "name": payload.name.strip(),
        "role": role,
        "password_hash": _hash_password(payload.password),
        "active": True,
        "created_at": datetime.now(timezone.utc),
    }
    await db.auth_users.insert_one(dict(doc))
    return UserOut(**doc)


@router.post("/admins-bulk", response_model=list[UserOut])
async def add_admins_bulk(payload: AdminEmailsIn, user: UserOut = Depends(get_current_user)):
    if user.role not in ("developer", "admin"):
        raise HTTPException(status_code=403, detail="Hanya Developer/Admin yang dapat mengatur admin.")
    created: list[UserOut] = []
    for raw in payload.emails.split(","):
        email = raw.strip().lower()
        if not email or "@" not in email:
            continue
        existing = await db.auth_users.find_one({"email": email}, {"_id": 0})
        if existing:
            await db.auth_users.update_one({"email": email}, {"$set": {"role": "admin", "active": True}})
            existing["role"] = "admin"
            created.append(UserOut(**existing))
        else:
            doc = {
                "id": str(uuid.uuid4()),
                "email": email,
                "name": email.split("@")[0].title(),
                "role": "admin",
                "password_hash": _hash_password(payload.default_password),
                "active": True,
                "created_at": datetime.now(timezone.utc),
            }
            await db.auth_users.insert_one(dict(doc))
            created.append(UserOut(**doc))
    return created


@router.delete("/users/{user_id}")
async def delete_user(user_id: str, user: UserOut = Depends(get_current_user)):
    if user.role not in ("developer", "admin"):
        raise HTTPException(status_code=403, detail="Akses ditolak.")
    if user_id == "user-developer" or user_id == user.id:
        raise HTTPException(status_code=400, detail="Akun developer utama atau akun aktif tidak dapat dihapus.")
    res = await db.auth_users.delete_one({"id": user_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Akun tidak ditemukan.")
    return {"message": "Akun berhasil dihapus."}
