"""
CaseTwin 2.0 - Security, Authentication, RBAC, Encryption & Audit Logging.
Uses PBKDF2-HMAC-SHA256 for passwords, PyJWT for access tokens, and Fernet for PII encryption.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import secrets
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Callable, Optional

import jwt
from cryptography.fernet import Fernet, InvalidToken
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from db import get_conn, row_to_dict, utc_now_iso

_SECRET_FILE = Path(__file__).parent / ".casetwin_local_secrets.json"
_bearer = HTTPBearer(auto_error=False)


def _load_or_create_local_secrets() -> dict[str, str]:
    jwt_secret = os.getenv("CASETWIN_JWT_SECRET", "").strip()
    enc_key = os.getenv("CASETWIN_ENCRYPTION_KEY", "").strip()
    if jwt_secret and enc_key:
        return {"jwt_secret": jwt_secret, "enc_key": enc_key}

    data: dict[str, str] = {}
    if _SECRET_FILE.exists():
        try:
            data = json.loads(_SECRET_FILE.read_text(encoding="utf-8"))
        except Exception:
            data = {}

    changed = False
    if not jwt_secret:
        jwt_secret = data.get("jwt_secret") or secrets.token_urlsafe(48)
        if data.get("jwt_secret") != jwt_secret:
            data["jwt_secret"] = jwt_secret
            changed = True
    if not enc_key:
        enc_key = data.get("enc_key") or Fernet.generate_key().decode("utf-8")
        if data.get("enc_key") != enc_key:
            data["enc_key"] = enc_key
            changed = True

    if changed:
        try:
            _SECRET_FILE.write_text(json.dumps(data, indent=2), encoding="utf-8")
        except Exception:
            pass
    return {"jwt_secret": jwt_secret, "enc_key": enc_key}


_SECRETS = _load_or_create_local_secrets()
JWT_SECRET = _SECRETS["jwt_secret"]
JWT_ALGORITHM = "HS256"
JWT_EXPIRE_HOURS = int(os.getenv("CASETWIN_JWT_EXPIRE_HOURS", "24"))
_FERNET = Fernet(_SECRETS["enc_key"].encode("utf-8"))


# ── Password Hashing (PBKDF2-HMAC-SHA256) ────────────────────────────────────

def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    iterations = 150_000
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, iterations)
    return f"pbkdf2_sha256${iterations}${base64.b64encode(salt).decode()}${base64.b64encode(dk).decode()}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        algo, iters_s, salt_b64, hash_b64 = stored_hash.split("$")
        if algo != "pbkdf2_sha256":
            return False
        iterations = int(iters_s)
        salt = base64.b64decode(salt_b64.encode())
        expected = base64.b64decode(hash_b64.encode())
        actual = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, iterations)
        return hmac.compare_digest(actual, expected)
    except Exception:
        return False


# ── PII Encryption & Pseudonymization ────────────────────────────────────────

def encrypt_json(payload: dict[str, Any]) -> str:
    raw = json.dumps(payload, separators=(",", ":")).encode("utf-8")
    return _FERNET.encrypt(raw).decode("utf-8")


def decrypt_json(token: str) -> dict[str, Any]:
    if not token:
        return {}
    try:
        raw = _FERNET.decrypt(token.encode("utf-8"))
        return json.loads(raw.decode("utf-8"))
    except (InvalidToken, ValueError):
        return {}


def pseudonymize_id(raw_value: str, prefix: str = "PT") -> str:
    digest = hashlib.sha256(f"{JWT_SECRET}:{raw_value}".encode("utf-8")).hexdigest()[:10].upper()
    return f"{prefix}-{digest}"


# ── JWT Tokens ───────────────────────────────────────────────────────────────

def create_access_token(user: dict[str, Any]) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": user["id"],
        "email": user["email"],
        "role": user["role"],
        "name": user["full_name"],
        "hospital_id": user.get("hospital_id") or "",
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(hours=JWT_EXPIRE_HOURS)).timestamp()),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def decode_access_token(token: str) -> dict[str, Any]:
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session expired. Please sign in again.")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid authentication token.")


def get_optional_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(_bearer),
) -> Optional[dict[str, Any]]:
    if not credentials or not credentials.credentials:
        return None
    payload = decode_access_token(credentials.credentials)
    conn = get_conn()
    row = conn.execute(
        "SELECT id, email, full_name, role, specialty, license_id, hospital_id, is_active, created_at FROM users WHERE id = ?",
        (payload.get("sub"),),
    ).fetchone()
    user = row_to_dict(row)
    if not user or not user.get("is_active"):
        return None
    return user


def get_current_user(user: Optional[dict[str, Any]] = Depends(get_optional_user)) -> dict[str, Any]:
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please log in.",
        )
    return user


def require_roles(*allowed_roles: str) -> Callable:
    def _checker(user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
        if user.get("role") not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied. Required role(s): {', '.join(allowed_roles)}.",
            )
        return user
    return _checker


# ── Audit Logging ────────────────────────────────────────────────────────────

def log_audit(
    action: str,
    resource: str,
    user: Optional[dict[str, Any]] = None,
    resource_id: Optional[str] = None,
    details: Optional[dict[str, Any]] = None,
    request: Optional[Request] = None,
) -> None:
    try:
        conn = get_conn()
        ip_address = request.client.host if request and request.client else "local"
        conn.execute(
            """
            INSERT INTO audit_logs (id, user_id, user_email, role, action, resource, resource_id, details_json, ip_address, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                str(uuid.uuid4()),
                user.get("id") if user else None,
                user.get("email") if user else "anonymous",
                user.get("role") if user else "public",
                action,
                resource,
                resource_id,
                json.dumps(details or {}),
                ip_address,
                utc_now_iso(),
            ),
        )
        conn.commit()
    except Exception as exc:
        print(f"[AuditLog] Failed to write audit entry: {exc}")


# ── Dev Seed Users ───────────────────────────────────────────────────────────

def seed_default_users() -> None:
    """Create clearly-marked local development accounts (including demo hospital desks)."""
    if os.getenv("ALLOW_DEMO_SEED", "true").lower() not in ("1", "true", "yes"):
        return
    conn = get_conn()
    now = utc_now_iso()
    defaults = [
        (
            "usr-admin-001",
            "admin@casetwin.local",
            "CaseTwin System Admin",
            "admin",
            "Platform Administration",
            "ADM-LOCAL-01",
            "",
            hash_password("Admin@12345"),
        ),
        (
            "usr-doctor-001",
            "doctor@casetwin.local",
            "Dr. Ananya Rao",
            "doctor",
            "Pulmonology & Critical Care",
            "NMC-DEMO-001",
            "",
            hash_password("Doctor@12345"),
        ),
        (
            "usr-researcher-001",
            "researcher@casetwin.local",
            "Kiran Kumar",
            "researcher",
            "Medical Imaging AI Research",
            "RES-LOCAL-01",
            "",
            hash_password("Research@12345"),
        ),
        (
            "usr-hosp-aiims-001",
            "aiims@casetwin.local",
            "AIIMS Mangalagiri Referral Desk",
            "hospital",
            "Emergency & Pulmonology Intake",
            "HOSP-AP-001",
            "in-ap-aiims-mgl",
            hash_password("Hospital@12345"),
        ),
        (
            "usr-hosp-nims-001",
            "nims@casetwin.local",
            "NIMS Hyderabad Referral Desk",
            "hospital",
            "Tertiary Referral Desk",
            "HOSP-TS-001",
            "in-ts-nims-hyd",
            hash_password("Hospital@12345"),
        ),
    ]
    conn.executemany(
        """
        INSERT OR IGNORE INTO users (id, email, full_name, role, specialty, license_id, hospital_id, password_hash, is_active, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
        """,
        [(*d, now) for d in defaults],
    )
    conn.commit()
