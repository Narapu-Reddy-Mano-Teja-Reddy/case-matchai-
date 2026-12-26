"""
CaseTwin 2.0 - SQLite Persistent Database Layer.
Uses WAL mode and foreign keys for reliable concurrent local persistence.
"""

from __future__ import annotations

import json
import os
import sqlite3
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

DB_PATH = Path(os.getenv("CASETWIN_DB_PATH", Path(__file__).parent / "casetwin.db"))
STORAGE_DIR = Path(os.getenv("CASETWIN_STORAGE_DIR", Path(__file__).parent / "storage"))
DICOM_DIR = STORAGE_DIR / "dicom"
SCANS_DIR = STORAGE_DIR / "scans"

_local = threading.local()
_init_lock = threading.Lock()
_initialized = False


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def get_conn() -> sqlite3.Connection:
    conn = getattr(_local, "conn", None)
    if conn is None:
        DB_PATH.parent.mkdir(parents=True, exist_ok=True)
        conn = sqlite3.connect(str(DB_PATH), check_same_thread=False, timeout=30.0)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA journal_mode=WAL;")
        conn.execute("PRAGMA foreign_keys=ON;")
        _local.conn = conn
    return conn


def init_db() -> None:
    global _initialized
    with _init_lock:
        DICOM_DIR.mkdir(parents=True, exist_ok=True)
        SCANS_DIR.mkdir(parents=True, exist_ok=True)
        conn = get_conn()
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                email TEXT UNIQUE NOT NULL,
                full_name TEXT NOT NULL,
                role TEXT NOT NULL CHECK(role IN ('admin', 'doctor', 'researcher', 'hospital')),
                specialty TEXT DEFAULT '',
                license_id TEXT DEFAULT '',
                hospital_id TEXT DEFAULT '',
                password_hash TEXT NOT NULL,
                is_active INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS audit_logs (
                id TEXT PRIMARY KEY,
                user_id TEXT,
                user_email TEXT,
                role TEXT,
                action TEXT NOT NULL,
                resource TEXT NOT NULL,
                resource_id TEXT,
                details_json TEXT DEFAULT '{}',
                ip_address TEXT,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS patients (
                id TEXT PRIMARY KEY,
                patient_code TEXT UNIQUE NOT NULL,
                encrypted_pii TEXT NOT NULL,
                age_years INTEGER,
                sex TEXT,
                state TEXT,
                district TEXT,
                comorbidities_json TEXT DEFAULT '[]',
                consent_status TEXT NOT NULL DEFAULT 'pending' CHECK(consent_status IN ('granted', 'pending', 'revoked')),
                consent_scope_json TEXT DEFAULT '[]',
                consent_updated_at TEXT,
                created_by TEXT,
                created_at TEXT NOT NULL,
                FOREIGN KEY(created_by) REFERENCES users(id) ON DELETE SET NULL
            );

            CREATE TABLE IF NOT EXISTS patient_scans (
                id TEXT PRIMARY KEY,
                patient_id TEXT NOT NULL,
                study_date TEXT NOT NULL,
                modality TEXT DEFAULT 'CXR',
                view_position TEXT DEFAULT 'PA',
                filename TEXT NOT NULL,
                storage_path TEXT,
                preview_data_url TEXT,
                is_dicom INTEGER NOT NULL DEFAULT 0,
                dicom_metadata_json TEXT DEFAULT '{}',
                quality_report_json TEXT DEFAULT '{}',
                extracted_profile_json TEXT DEFAULT '{}',
                primary_finding TEXT DEFAULT '',
                clinical_notes TEXT DEFAULT '',
                report_summary TEXT DEFAULT '',
                uploaded_by TEXT,
                created_at TEXT NOT NULL,
                FOREIGN KEY(patient_id) REFERENCES patients(id) ON DELETE CASCADE,
                FOREIGN KEY(uploaded_by) REFERENCES users(id) ON DELETE SET NULL
            );

            CREATE TABLE IF NOT EXISTS case_feedback (
                id TEXT PRIMARY KEY,
                query_case_id TEXT,
                matched_case_id TEXT NOT NULL,
                matched_diagnosis TEXT,
                rating INTEGER NOT NULL CHECK(rating IN (-1, 1)),
                comment TEXT DEFAULT '',
                user_id TEXT,
                user_email TEXT,
                created_at TEXT NOT NULL,
                FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE SET NULL
            );

            CREATE TABLE IF NOT EXISTS case_comments (
                id TEXT PRIMARY KEY,
                case_id TEXT NOT NULL,
                author_id TEXT,
                author_name TEXT NOT NULL,
                author_role TEXT NOT NULL,
                comment_type TEXT NOT NULL DEFAULT 'comment' CHECK(comment_type IN ('comment', 'second_opinion')),
                content TEXT NOT NULL,
                parent_id TEXT,
                created_at TEXT NOT NULL,
                FOREIGN KEY(author_id) REFERENCES users(id) ON DELETE SET NULL
            );

            CREATE TABLE IF NOT EXISTS referrals (
                id TEXT PRIMARY KEY,
                patient_id TEXT,
                patient_code TEXT,
                scan_id TEXT,
                hospital_id TEXT,
                hospital_name TEXT NOT NULL,
                scheme_used TEXT DEFAULT '',
                specialty TEXT DEFAULT '',
                urgency TEXT NOT NULL DEFAULT 'routine' CHECK(urgency IN ('routine', 'semi-urgent', 'emergent')),
                status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft', 'submitted', 'under_review', 'accepted', 'scheduled', 'completed', 'declined')),
                notes TEXT DEFAULT '',
                created_by TEXT,
                updated_at TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY(patient_id) REFERENCES patients(id) ON DELETE SET NULL,
                FOREIGN KEY(scan_id) REFERENCES patient_scans(id) ON DELETE SET NULL,
                FOREIGN KEY(created_by) REFERENCES users(id) ON DELETE SET NULL
            );

            CREATE TABLE IF NOT EXISTS evaluation_runs (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                dataset_name TEXT NOT NULL,
                num_queries INTEGER NOT NULL DEFAULT 0,
                num_corpus INTEGER NOT NULL DEFAULT 0,
                encoder_status_json TEXT DEFAULT '{}',
                metrics_json TEXT NOT NULL,
                per_query_json TEXT DEFAULT '[]',
                config_json TEXT DEFAULT '{}',
                notes TEXT DEFAULT '',
                created_by TEXT,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS hospitals (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                hospital_type TEXT NOT NULL,
                state TEXT NOT NULL,
                district TEXT NOT NULL,
                city TEXT NOT NULL,
                address TEXT NOT NULL,
                lat REAL,
                lng REAL,
                phone TEXT DEFAULT '',
                website TEXT DEFAULT '',
                specialties_json TEXT DEFAULT '[]',
                schemes_json TEXT DEFAULT '[]',
                emergency_24x7 INTEGER DEFAULT 1,
                source_name TEXT NOT NULL,
                source_url TEXT NOT NULL,
                last_updated TEXT NOT NULL,
                verification_note TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS medical_cases (
                id TEXT PRIMARY KEY,
                patient_name TEXT DEFAULT '',
                diagnosis TEXT NOT NULL,
                age_years INTEGER,
                sex TEXT,
                view_position TEXT DEFAULT 'PA',
                modality TEXT DEFAULT 'CXR',
                chief_complaint TEXT DEFAULT '',
                hpi TEXT DEFAULT '',
                findings_json TEXT DEFAULT '{}',
                comorbidities_json TEXT DEFAULT '[]',
                outcome TEXT DEFAULT 'unknown',
                outcome_detail TEXT DEFAULT '',
                facility TEXT DEFAULT '',
                journal TEXT DEFAULT '',
                year INTEGER,
                pmc_id TEXT,
                source_note TEXT DEFAULT '',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS multilingual_summaries (
                id TEXT PRIMARY KEY,
                scan_id TEXT,
                source_text TEXT NOT NULL,
                language TEXT NOT NULL,
                simplified_text TEXT NOT NULL,
                glossary_json TEXT DEFAULT '[]',
                provider TEXT NOT NULL,
                created_by TEXT,
                created_at TEXT NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_scans_patient ON patient_scans(patient_id, study_date DESC);
            CREATE INDEX IF NOT EXISTS idx_feedback_match ON case_feedback(matched_case_id);
            CREATE INDEX IF NOT EXISTS idx_comments_case ON case_comments(case_id, created_at ASC);
            CREATE INDEX IF NOT EXISTS idx_audit_time ON audit_logs(created_at DESC);
            CREATE INDEX IF NOT EXISTS idx_referrals_status ON referrals(status, updated_at DESC);
            """
        )
        conn.commit()
        _migrate_users_table_if_needed(conn)
        _migrate_medical_cases_table_if_needed(conn)
        _initialized = True


def _migrate_medical_cases_table_if_needed(conn: sqlite3.Connection) -> None:
    cols = {r[1] for r in conn.execute("PRAGMA table_info(medical_cases)").fetchall()}
    if cols and "patient_name" not in cols:
        conn.execute("ALTER TABLE medical_cases ADD COLUMN patient_name TEXT DEFAULT ''")
        conn.commit()


def _migrate_users_table_if_needed(conn: sqlite3.Connection) -> None:
    """Safely migrate existing SQLite `users` table to allow role='hospital' and hospital_id column."""
    row = conn.execute("SELECT sql FROM sqlite_master WHERE type='table' AND name='users'").fetchone()
    if not row:
        return
    sql_text = row[0] or ""
    if "'hospital'" in sql_text and "hospital_id" in sql_text:
        return
    conn.execute("PRAGMA foreign_keys=OFF;")
    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS users_new (
            id TEXT PRIMARY KEY,
            email TEXT UNIQUE NOT NULL,
            full_name TEXT NOT NULL,
            role TEXT NOT NULL CHECK(role IN ('admin', 'doctor', 'researcher', 'hospital')),
            specialty TEXT DEFAULT '',
            license_id TEXT DEFAULT '',
            hospital_id TEXT DEFAULT '',
            password_hash TEXT NOT NULL,
            is_active INTEGER NOT NULL DEFAULT 1,
            created_at TEXT NOT NULL
        );
        INSERT INTO users_new (id, email, full_name, role, specialty, license_id, hospital_id, password_hash, is_active, created_at)
        SELECT id, email, full_name, role, specialty, license_id, '', password_hash, is_active, created_at FROM users;
        DROP TABLE users;
        ALTER TABLE users_new RENAME TO users;
        """
    )
    conn.execute("PRAGMA foreign_keys=ON;")
    conn.commit()


def row_to_dict(row: Optional[sqlite3.Row]) -> Optional[dict[str, Any]]:
    if row is None:
        return None
    return dict(row)


def parse_json_col(val: Optional[str], default: Any) -> Any:
    if not val:
        return default
    try:
        return json.loads(val)
    except Exception:
        return default
