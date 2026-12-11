import base64
import hashlib
import hmac
import json
import os
import secrets
import time
from typing import Optional, List
from fastapi import Depends, Header, HTTPException
from database import get_database

_DEV_FALLBACK_SECRET = secrets.token_hex(32)


def _get_jwt_secret() -> bytes:
    secret = os.getenv("JWT_SECRET_KEY") or _DEV_FALLBACK_SECRET
    return secret.encode("utf-8")


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 260000)
    return f"pbkdf2_sha256${salt.hex()}${dk.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        algo, salt_hex, hash_hex = stored.split("$", 2)
        if algo != "pbkdf2_sha256":
            return False
        dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), bytes.fromhex(salt_hex), 260000)
        return hmac.compare_digest(dk.hex(), hash_hex)
    except Exception:
        return False


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(s: str) -> bytes:
    pad = "=" * ((4 - len(s) % 4) % 4)
    return base64.urlsafe_b64decode(s + pad)


def create_access_token(username: str, role: str, assigned_villages: List[str], expires_minutes: int = 120) -> str:
    now = int(time.time())
    header = _b64url_encode(json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode())
    payload = _b64url_encode(json.dumps({
        "sub": username,
        "role": role,
        "assigned_villages": assigned_villages,
        "jti": secrets.token_hex(12),
        "iat": now,
        "exp": now + expires_minutes * 60,
    }, separators=(",", ":")).encode())
    signing_input = f"{header}.{payload}".encode("ascii")
    sig = _b64url_encode(hmac.new(_get_jwt_secret(), signing_input, hashlib.sha256).digest())
    return f"{header}.{payload}.{sig}"


def decode_access_token(token: str) -> dict:
    try:
        parts = token.split(".")
        if len(parts) != 3:
            raise ValueError("Malformed token")
        header_b64, payload_b64, sig_b64 = parts
        signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
        expected_sig = _b64url_encode(hmac.new(_get_jwt_secret(), signing_input, hashlib.sha256).digest())
        if not hmac.compare_digest(sig_b64, expected_sig):
            raise ValueError("Invalid signature")
        payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
        if int(payload.get("exp", 0)) < int(time.time()):
            raise ValueError("Token expired")
        return payload
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=401, detail=f"Invalid or expired authentication token: {e}")


async def get_current_user(
    authorization: Optional[str] = Header(default=None),
    db=Depends(get_database),
) -> dict:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Authentication required (missing Bearer token).")
    token = authorization.split(" ", 1)[1].strip()
    payload = decode_access_token(token)

    jti = payload.get("jti")
    if jti and await db["revoked_tokens"].find_one({"jti": jti}):
        raise HTTPException(status_code=401, detail="Session has been logged out.")

    user = await db["users"].find_one({"username": payload.get("sub")})
    if not user:
        raise HTTPException(status_code=401, detail="Authenticated user not found.")

    return {
        "username": user["username"],
        "role": user["role"],
        "assigned_villages": user.get("assigned_villages", []),
        "jti": jti,
    }


def require_roles(*allowed_roles: str):
    async def _checker(user: dict = Depends(get_current_user)) -> dict:
        if user["role"] not in allowed_roles:
            raise HTTPException(
                status_code=403,
                detail=f"Role '{user['role']}' is not authorized. Required: {allowed_roles}",
            )
        return user
    return _checker
