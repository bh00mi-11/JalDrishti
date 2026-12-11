from fastapi import APIRouter, Depends, HTTPException, Header
from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime, timezone
import os
from database import get_database
from auth import (
    hash_password,
    verify_password,
    create_access_token,
    get_current_user,
    require_roles,
)

router = APIRouter()
VALID_ROLES = ("citizen", "officer", "supervisor", "admin")


class SignupRequest(BaseModel):
    username: str = Field(..., min_length=3, max_length=64)
    password: str = Field(..., min_length=6, max_length=128)


class LoginRequest(BaseModel):
    username: str
    password: str


class RoleAssignRequest(BaseModel):
    role: str
    assigned_villages: List[str] = []


@router.post("/signup", status_code=201)
async def signup(payload: SignupRequest, db=Depends(get_database)):
    uname = payload.username.strip().lower()
    if await db["users"].find_one({"username": uname}):
        raise HTTPException(status_code=409, detail="Username already exists.")
    doc = {
        "username": uname,
        "password_hash": hash_password(payload.password),
        "role": "citizen",  # Public signup always receives citizen privileges
        "assigned_villages": [],
        "created_at": datetime.now(timezone.utc),
    }
    await db["users"].insert_one(doc)
    return {"status": "created", "username": uname, "role": "citizen"}


@router.post("/login")
async def login(payload: LoginRequest, db=Depends(get_database)):
    uname = payload.username.strip().lower()
    user = await db["users"].find_one({"username": uname})
    if not user or not verify_password(payload.password, user.get("password_hash", "")):
        raise HTTPException(status_code=401, detail="Invalid username or password.")
    token = create_access_token(
        username=user["username"],
        role=user["role"],
        assigned_villages=user.get("assigned_villages", []),
    )
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "username": user["username"],
            "role": user["role"],
            "assigned_villages": user.get("assigned_villages", []),
        },
    }


@router.post("/logout")
async def logout(user: dict = Depends(get_current_user), db=Depends(get_database)):
    if user.get("jti"):
        await db["revoked_tokens"].insert_one({
            "jti": user["jti"],
            "revoked_at": datetime.now(timezone.utc),
        })
    return {"status": "logged_out"}


@router.get("/me")
async def get_me(user: dict = Depends(get_current_user)):
    return {
        "username": user["username"],
        "role": user["role"],
        "assigned_villages": user.get("assigned_villages", []),
    }


@router.post("/bootstrap-admin", status_code=201)
async def bootstrap_admin(
    payload: SignupRequest,
    x_bootstrap_token: Optional[str] = Header(default=None),
    db=Depends(get_database),
):
    expected = os.getenv("ADMIN_BOOTSTRAP_TOKEN")
    if not expected or x_bootstrap_token != expected:
        raise HTTPException(status_code=403, detail="Invalid or unconfigured bootstrap token.")
    if await db["users"].find_one({"role": "admin"}):
        raise HTTPException(status_code=409, detail="An administrator account already exists.")
    uname = payload.username.strip().lower()
    doc = {
        "username": uname,
        "password_hash": hash_password(payload.password),
        "role": "admin",
        "assigned_villages": ["*"],
        "created_at": datetime.now(timezone.utc),
    }
    await db["users"].insert_one(doc)
    return {"status": "created", "username": uname, "role": "admin"}


@router.post("/users/{username}/role")
async def assign_role(
    username: str,
    payload: RoleAssignRequest,
    admin_user: dict = Depends(require_roles("admin")),
    db=Depends(get_database),
):
    if payload.role not in VALID_ROLES:
        raise HTTPException(status_code=400, detail=f"Invalid role. Must be one of {VALID_ROLES}")
    uname = username.strip().lower()
    res = await db["users"].update_one(
        {"username": uname},
        {"$set": {"role": payload.role, "assigned_villages": payload.assigned_villages}},
    )
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="User not found.")
    return {"status": "updated", "username": uname, "role": payload.role, "assigned_villages": payload.assigned_villages}


class DemoLoginRequest(BaseModel):
    role: str


DEMO_ACCOUNT_DEFS = {
    "citizen": {
        "username": "demo_citizen",
        "role": "citizen",
        "assigned_villages": [],
        "label": "Citizen",
    },
    "officer": {
        "username": "demo_officer",
        "role": "officer",
        "assigned_villages": ["VIL-001", "VIL-002"],
        "label": "Village Water Officer",
    },
    "supervisor": {
        "username": "demo_supervisor",
        "role": "supervisor",
        "assigned_villages": ["VIL-001", "VIL-002"],
        "label": "Supervisor",
    },
    "admin": {
        "username": "demo_admin",
        "role": "admin",
        "assigned_villages": ["VIL-001", "VIL-002"],
        "label": "Administrator",
    },
}


async def ensure_demo_accounts(database):
    if os.getenv("ENABLE_DEMO_ACCOUNTS", "false").lower() != "true":
        return
    demo_pw = os.getenv("DEMO_ACCOUNT_PASSWORD", "DemoPass123!")
    now = datetime.now(timezone.utc)
    for cfg in DEMO_ACCOUNT_DEFS.values():
        existing = await database["users"].find_one({"username": cfg["username"]})
        if not existing:
            await database["users"].insert_one({
                "username": cfg["username"],
                "password_hash": hash_password(demo_pw),
                "role": cfg["role"],
                "assigned_villages": cfg["assigned_villages"],
                "is_demo_account": True,
                "created_at": now,
            })


@router.get("/demo-accounts")
async def get_demo_accounts():
    enabled = os.getenv("ENABLE_DEMO_ACCOUNTS", "false").lower() == "true"
    expose_admin = os.getenv("EXPOSE_ADMIN_DEMO_LOGIN", "false").lower() == "true"
    if not enabled:
        return {"enabled": False, "accounts": []}
    accounts = [
        {"role": k, "username": v["username"], "label": v["label"]}
        for k, v in DEMO_ACCOUNT_DEFS.items()
        if k != "admin" or expose_admin
    ]
    return {"enabled": True, "accounts": accounts}


@router.post("/demo-login")
async def demo_login(req: DemoLoginRequest, database=Depends(get_database)):
    if os.getenv("ENABLE_DEMO_ACCOUNTS", "false").lower() != "true":
        raise HTTPException(status_code=403, detail="Demo accounts are disabled.")
    role_key = req.role.strip().lower()
    if role_key not in DEMO_ACCOUNT_DEFS:
        raise HTTPException(status_code=400, detail="Invalid demo role.")
    if role_key == "admin" and os.getenv("EXPOSE_ADMIN_DEMO_LOGIN", "false").lower() != "true":
        raise HTTPException(status_code=403, detail="Administrator demo login is disabled in public mode.")

    await ensure_demo_accounts(database)
    cfg = DEMO_ACCOUNT_DEFS[role_key]
    user = await database["users"].find_one({"username": cfg["username"]})
    if not user:
        raise HTTPException(status_code=500, detail="Demo account initialization failed.")

    token = create_access_token(
        user["username"],
        user["role"],
        user.get("assigned_villages", []),
    )
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "username": user["username"],
            "role": user["role"],
            "assigned_villages": user.get("assigned_villages", []),
        },
    }
