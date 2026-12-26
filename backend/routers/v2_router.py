"""
CaseTwin 2.0 API Router (/api/v2/*).
Provides modular endpoints for Auth/RBAC, Audit Logs, Patients & Consent,
Longitudinal Timeline, DICOM, Quality Assessment, Hybrid Retrieval,
Grad-CAM, Evaluation Benchmarks, Doctor Feedback, Collaboration,
Referrals, Medical Research RAG, India Hospitals & Schemes, and Multilingual Assistant.
"""

from __future__ import annotations

import base64
import io
import json
import os
import uuid
from datetime import datetime, timezone
from typing import Any, Optional

import httpx
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, UploadFile
from fastapi.responses import PlainTextResponse
from PIL import Image
from pydantic import BaseModel, Field

from db import SCANS_DIR, get_conn, parse_json_col, row_to_dict, utc_now_iso
from security import (
    create_access_token,
    decrypt_json,
    encrypt_json,
    get_current_user,
    get_optional_user,
    hash_password,
    log_audit,
    pseudonymize_id,
    require_roles,
    verify_password,
)
from services.dicom_service import is_dicom_bytes, process_dicom_bytes
from services.evaluation_service import export_run_as_csv, list_evaluation_runs, run_benchmark_evaluation
from services.gradcam_service import generate_gradcam
from services.india_hospitals_service import query_india_hospitals, seed_india_hospitals
from services.multilingual_service import SUPPORTED_LANGUAGES, generate_patient_summary
from services.quality_service import assess_xray_quality
from services.rag_service import search_medical_literature
from services.retrieval_service import (
    MIN_FEEDBACK_FOR_RERANK,
    enrich_qdrant_matches,
    hybrid_search_local,
    seed_reference_cases,
)

router = APIRouter(prefix="/api/v2", tags=["CaseTwin 2.0"])

MAX_IMAGE_BYTES = 25 * 1024 * 1024  # 25 MB


# ── Pydantic Models ──────────────────────────────────────────────────────────

class RegisterRequest(BaseModel):
    email: str
    password: str = Field(min_length=8)
    full_name: str
    role: str = Field(default="doctor", pattern="^(doctor|researcher|hospital)$")
    specialty: str = ""
    license_id: str = ""
    hospital_id: str = ""


class HospitalRespondRequest(BaseModel):
    status: str = Field(pattern="^(under_review|accepted|scheduled|completed|declined)$")
    response_note: str = Field(default="", max_length=1500)


class LoginRequest(BaseModel):
    email: str
    password: str


class PatientCreateRequest(BaseModel):
    full_name: str
    external_id: str = ""
    phone: str = ""
    age_years: Optional[int] = Field(default=None, ge=0, le=125)
    sex: Optional[str] = None
    state: Optional[str] = "Andhra Pradesh"
    district: Optional[str] = ""
    comorbidities: list[str] = Field(default_factory=list)
    consent_status: str = Field(default="pending", pattern="^(granted|pending|revoked)$")
    consent_scope: list[str] = Field(default_factory=lambda: ["clinical_review"])


class ConsentUpdateRequest(BaseModel):
    consent_status: str = Field(pattern="^(granted|pending|revoked)$")
    consent_scope: list[str] = Field(default_factory=list)


class FeedbackCreateRequest(BaseModel):
    query_case_id: Optional[str] = None
    matched_case_id: str
    matched_diagnosis: Optional[str] = ""
    rating: int = Field(ge=-1, le=1)
    comment: str = ""


class CommentCreateRequest(BaseModel):
    content: str = Field(min_length=1, max_length=3000)
    comment_type: str = Field(default="comment", pattern="^(comment|second_opinion)$")
    parent_id: Optional[str] = None


class ReferralCreateRequest(BaseModel):
    patient_id: Optional[str] = None
    patient_code: Optional[str] = None
    scan_id: Optional[str] = None
    hospital_id: Optional[str] = None
    hospital_name: str
    scheme_used: str = ""
    specialty: str = ""
    urgency: str = Field(default="routine", pattern="^(routine|semi-urgent|emergent)$")
    notes: str = ""


class ReferralUpdateRequest(BaseModel):
    status: str = Field(pattern="^(draft|submitted|under_review|accepted|scheduled|completed|declined)$")
    notes: Optional[str] = None


class EvalRunRequest(BaseModel):
    name: str = "CaseTwin Leave-One-Out Retrieval Benchmark"
    dataset_name: str = "local_reference_corpus"
    w_image: float = Field(default=0.45, ge=0.0, le=1.0)
    w_clinical: float = Field(default=0.40, ge=0.0, le=1.0)
    w_metadata: float = Field(default=0.15, ge=0.0, le=1.0)
    custom_dataset: Optional[dict[str, Any]] = None


class RagSearchRequest(BaseModel):
    query: str = Field(min_length=2)
    context: str = ""
    limit: int = Field(default=6, ge=1, le=15)


class MultilingualRequest(BaseModel):
    clinical_text: str = Field(min_length=3)
    language: str = Field(default="en")
    scan_id: Optional[str] = None


class ReportGenerateRequest(BaseModel):
    patient_code: Optional[str] = None
    diagnosis_suspected: str = ""
    clinical_notes: str = ""
    findings: list[str] = Field(default_factory=list)
    matched_cases: list[dict[str, Any]] = Field(default_factory=list)
    quality_summary: Optional[dict[str, Any]] = None


def _decode_upload_to_image(contents: bytes, filename: str, wc: Optional[float] = None, ww: Optional[float] = None) -> tuple[Image.Image, bool, dict[str, Any]]:
    if is_dicom_bytes(contents, filename):
        res = process_dicom_bytes(contents, original_filename=filename, window_center=wc, window_width=ww, save_original=True)
        return res["image"], True, res["metadata"]
    if len(contents) > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=413, detail=f"Image exceeds max size of {MAX_IMAGE_BYTES // (1024*1024)} MB.")
    try:
        img = Image.open(io.BytesIO(contents)).convert("RGB")
        return img, False, {}
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Could not decode uploaded image: {exc}")


# ── Authentication & RBAC ────────────────────────────────────────────────────

@router.post("/auth/register")
def register(req: RegisterRequest, request: Request):
    email = req.email.strip().lower()
    conn = get_conn()
    existing = conn.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone()
    if existing:
        raise HTTPException(status_code=409, detail="An account with this email already exists.")
    user_id = str(uuid.uuid4())
    now = utc_now_iso()
    conn.execute(
        """
        INSERT INTO users (id, email, full_name, role, specialty, license_id, hospital_id, password_hash, is_active, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
        """,
        (user_id, email, req.full_name.strip(), req.role, req.specialty.strip(), req.license_id.strip(), req.hospital_id.strip(), hash_password(req.password), now),
    )
    conn.commit()
    user = {"id": user_id, "email": email, "full_name": req.full_name.strip(), "role": req.role, "specialty": req.specialty.strip(), "license_id": req.license_id.strip(), "hospital_id": req.hospital_id.strip()}
    token = create_access_token(user)
    log_audit("auth.register", "user", user=user, resource_id=user_id, request=request)
    return {"access_token": token, "token_type": "bearer", "user": user}


@router.post("/auth/login")
def login(req: LoginRequest, request: Request):
    email = req.email.strip().lower()
    conn = get_conn()
    row = conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
    user = row_to_dict(row)
    if not user or not user.get("is_active") or not verify_password(req.password, user["password_hash"]):
        log_audit("auth.login_failed", "user", details={"email": email}, request=request)
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    public_user = {k: user.get(k, "") for k in ("id", "email", "full_name", "role", "specialty", "license_id", "hospital_id", "created_at")}
    token = create_access_token(public_user)
    log_audit("auth.login", "user", user=public_user, resource_id=user["id"], request=request)
    return {"access_token": token, "token_type": "bearer", "user": public_user}


@router.get("/auth/me")
def auth_me(user: dict[str, Any] = Depends(get_current_user)):
    return {"user": user}


@router.post("/auth/logout")
def auth_logout(request: Request, user: Optional[dict[str, Any]] = Depends(get_optional_user)):
    log_audit("auth.logout", "user", user=user, resource_id=user["id"] if user else None, request=request)
    return {"status": "logged_out"}


@router.get("/auth/users")
def list_users(user: dict[str, Any] = Depends(require_roles("admin"))):
    conn = get_conn()
    rows = conn.execute("SELECT id, email, full_name, role, specialty, license_id, is_active, created_at FROM users ORDER BY created_at DESC").fetchall()
    return {"users": [dict(r) for r in rows]}


# ── Audit Logs (Admin Only) ──────────────────────────────────────────────────

@router.get("/audit")
def get_audit_logs(limit: int = Query(default=100, ge=1, le=500), user: dict[str, Any] = Depends(require_roles("admin"))):
    conn = get_conn()
    rows = conn.execute("SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT ?", (limit,)).fetchall()
    logs = []
    for r in rows:
        d = dict(r)
        d["details"] = parse_json_col(d.pop("details_json", "{}"), {})
        logs.append(d)
    return {"logs": logs, "count": len(logs)}


# ── Real Backend Analytics Overview ──────────────────────────────────────────

@router.get("/analytics/overview")
def analytics_overview():
    seed_reference_cases()
    seed_india_hospitals()
    conn = get_conn()
    counts = {
        "patients": conn.execute("SELECT COUNT(*) FROM patients").fetchone()[0],
        "scans": conn.execute("SELECT COUNT(*) FROM patient_scans").fetchone()[0],
        "dicom_scans": conn.execute("SELECT COUNT(*) FROM patient_scans WHERE is_dicom = 1").fetchone()[0],
        "feedback_total": conn.execute("SELECT COUNT(*) FROM case_feedback").fetchone()[0],
        "feedback_positive": conn.execute("SELECT COUNT(*) FROM case_feedback WHERE rating = 1").fetchone()[0],
        "feedback_negative": conn.execute("SELECT COUNT(*) FROM case_feedback WHERE rating = -1").fetchone()[0],
        "referrals_total": conn.execute("SELECT COUNT(*) FROM referrals").fetchone()[0],
        "referrals_active": conn.execute("SELECT COUNT(*) FROM referrals WHERE status IN ('submitted','under_review','accepted','scheduled')").fetchone()[0],
        "evaluation_runs": conn.execute("SELECT COUNT(*) FROM evaluation_runs").fetchone()[0],
        "reference_cases": conn.execute("SELECT COUNT(*) FROM medical_cases").fetchone()[0],
        "india_hospitals": conn.execute("SELECT COUNT(*) FROM hospitals").fetchone()[0],
        "comments_total": conn.execute("SELECT COUNT(*) FROM case_comments").fetchone()[0],
        "audit_events": conn.execute("SELECT COUNT(*) FROM audit_logs").fetchone()[0],
    }
    referral_rows = conn.execute("SELECT status, COUNT(*) AS cnt FROM referrals GROUP BY status").fetchall()
    referrals_by_status = {r["status"]: r["cnt"] for r in referral_rows}

    integrations = {
        "qdrant_configured": bool(os.getenv("QDRANT_URL", "").strip()),
        "medsiglip_configured": bool(os.getenv("MEDSIGLIP_ENDPOINT", "").strip()),
        "medgemma_configured": bool(os.getenv("MEDGEMMA_ENDPOINT", "").strip()),
        "gemini_configured": bool(os.getenv("GEMINI_API_KEY", "").strip()),
        "you_search_configured": bool(os.getenv("YDC_API_KEY", "").strip()),
        "langsmith_configured": bool(os.getenv("LANGCHAIN_API_KEY", "").strip()),
        "gradcam_weights_configured": bool(os.getenv("CASETWIN_GRADCAM_WEIGHTS", "").strip() and os.path.exists(os.getenv("CASETWIN_GRADCAM_WEIGHTS", ""))),
    }

    return {
        "counts": counts,
        "referrals_by_status": referrals_by_status,
        "integrations": integrations,
        "timestamp": utc_now_iso(),
    }


# ── Patients & Consent Management ────────────────────────────────────────────

@router.get("/patients")
def list_patients(user: dict[str, Any] = Depends(require_roles("admin", "doctor", "researcher"))):
    conn = get_conn()
    rows = conn.execute("SELECT * FROM patients ORDER BY created_at DESC").fetchall()
    patients = []
    for r in rows:
        d = dict(r)
        pii = decrypt_json(d.pop("encrypted_pii", "")) if user["role"] in ("admin", "doctor") else {}
        scan_count = conn.execute("SELECT COUNT(*) FROM patient_scans WHERE patient_id = ?", (d["id"],)).fetchone()[0]
        patients.append({
            "id": d["id"],
            "patient_code": d["patient_code"],
            "display_name": pii.get("full_name") if user["role"] in ("admin", "doctor") else f"Pseudonymized ({d['patient_code']})",
            "age_years": d["age_years"],
            "sex": d["sex"],
            "state": d["state"],
            "district": d["district"],
            "comorbidities": parse_json_col(d["comorbidities_json"], []),
            "consent_status": d["consent_status"],
            "consent_scope": parse_json_col(d["consent_scope_json"], []),
            "consent_updated_at": d["consent_updated_at"],
            "scan_count": scan_count,
            "created_at": d["created_at"],
            "pii_encrypted": True,
        })
    return {"patients": patients, "count": len(patients)}


@router.post("/patients")
def create_patient(req: PatientCreateRequest, request: Request, user: dict[str, Any] = Depends(require_roles("admin", "doctor"))):
    pid = str(uuid.uuid4())
    code_seed = req.external_id.strip() or f"{req.full_name.strip()}:{pid}"
    patient_code = pseudonymize_id(code_seed, prefix="CT")
    encrypted_pii = encrypt_json({"full_name": req.full_name.strip(), "external_id": req.external_id.strip(), "phone": req.phone.strip()})
    now = utc_now_iso()
    conn = get_conn()
    conn.execute(
        """
        INSERT INTO patients
        (id, patient_code, encrypted_pii, age_years, sex, state, district, comorbidities_json, consent_status, consent_scope_json, consent_updated_at, created_by, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            pid, patient_code, encrypted_pii, req.age_years, req.sex, req.state, req.district,
            json.dumps(req.comorbidities), req.consent_status, json.dumps(req.consent_scope), now, user["id"], now,
        ),
    )
    conn.commit()
    log_audit("patient.create", "patient", user=user, resource_id=pid, details={"patient_code": patient_code}, request=request)
    return {
        "id": pid,
        "patient_code": patient_code,
        "display_name": req.full_name.strip(),
        "consent_status": req.consent_status,
        "pii_encrypted": True,
        "created_at": now,
    }


@router.get("/patients/{patient_id}")
def get_patient(patient_id: str, user: dict[str, Any] = Depends(require_roles("admin", "doctor", "researcher"))):
    conn = get_conn()
    row = conn.execute("SELECT * FROM patients WHERE id = ?", (patient_id,)).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Patient not found.")
    d = dict(row)
    pii = decrypt_json(d.pop("encrypted_pii", "")) if user["role"] in ("admin", "doctor") else {}
    return {
        "id": d["id"],
        "patient_code": d["patient_code"],
        "display_name": pii.get("full_name") if pii else f"Pseudonymized ({d['patient_code']})",
        "age_years": d["age_years"],
        "sex": d["sex"],
        "state": d["state"],
        "district": d["district"],
        "comorbidities": parse_json_col(d["comorbidities_json"], []),
        "consent_status": d["consent_status"],
        "consent_scope": parse_json_col(d["consent_scope_json"], []),
        "consent_updated_at": d["consent_updated_at"],
        "created_at": d["created_at"],
    }


@router.patch("/patients/{patient_id}/consent")
def update_consent(patient_id: str, req: ConsentUpdateRequest, request: Request, user: dict[str, Any] = Depends(require_roles("admin", "doctor"))):
    conn = get_conn()
    row = conn.execute("SELECT id FROM patients WHERE id = ?", (patient_id,)).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Patient not found.")
    now = utc_now_iso()
    conn.execute(
        "UPDATE patients SET consent_status = ?, consent_scope_json = ?, consent_updated_at = ? WHERE id = ?",
        (req.consent_status, json.dumps(req.consent_scope), now, patient_id),
    )
    conn.commit()
    log_audit("patient.consent_update", "patient", user=user, resource_id=patient_id, details={"consent_status": req.consent_status}, request=request)
    return {"id": patient_id, "consent_status": req.consent_status, "consent_scope": req.consent_scope, "consent_updated_at": now}


# ── Longitudinal Patient Scans & Timeline ────────────────────────────────────

@router.post("/patients/{patient_id}/scans")
async def upload_patient_scan(
    patient_id: str,
    request: Request,
    file: UploadFile = File(...),
    study_date: Optional[str] = Form(default=None),
    modality: str = Form(default="CXR"),
    view_position: str = Form(default="PA"),
    primary_finding: str = Form(default=""),
    clinical_notes: str = Form(default=""),
    report_summary: str = Form(default=""),
    user: dict[str, Any] = Depends(require_roles("admin", "doctor")),
):
    conn = get_conn()
    if not conn.execute("SELECT id FROM patients WHERE id = ?", (patient_id,)).fetchone():
        raise HTTPException(status_code=404, detail="Patient not found.")

    contents = await file.read()
    filename = file.filename or "scan.png"
    pil_img, is_dcm, dcm_meta = _decode_upload_to_image(contents, filename)
    quality = assess_xray_quality(pil_img)

    scan_id = str(uuid.uuid4())
    # Create compact preview thumbnail
    thumb = pil_img.copy()
    thumb.thumbnail((512, 512))
    buf = io.BytesIO()
    thumb.save(buf, format="PNG")
    preview_url = f"data:image/png;base64,{base64.b64encode(buf.getvalue()).decode()}"

    SCANS_DIR.mkdir(parents=True, exist_ok=True)
    saved_path = SCANS_DIR / f"{scan_id}.png"
    pil_img.save(saved_path, format="PNG")

    final_date = (study_date or dcm_meta.get("study_date") or datetime.now(timezone.utc).strftime("%Y-%m-%d")).strip()
    if len(final_date) == 8 and final_date.isdigit():
        final_date = f"{final_date[:4]}-{final_date[4:6]}-{final_date[6:8]}"

    now = utc_now_iso()
    conn.execute(
        """
        INSERT INTO patient_scans
        (id, patient_id, study_date, modality, view_position, filename, storage_path, preview_data_url,
         is_dicom, dicom_metadata_json, quality_report_json, extracted_profile_json, primary_finding,
         clinical_notes, report_summary, uploaded_by, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            scan_id, patient_id, final_date, dcm_meta.get("modality") or modality,
            dcm_meta.get("view_position") or view_position, filename, str(saved_path), preview_url,
            1 if is_dcm else 0, json.dumps(dcm_meta), json.dumps(quality), "{}",
            primary_finding.strip(), clinical_notes.strip(), report_summary.strip(), user["id"], now,
        ),
    )
    conn.commit()
    log_audit("scan.upload", "patient_scan", user=user, resource_id=scan_id, details={"patient_id": patient_id, "is_dicom": is_dcm, "quality_status": quality["status"]}, request=request)
    return {
        "id": scan_id,
        "patient_id": patient_id,
        "study_date": final_date,
        "is_dicom": is_dcm,
        "dicom_metadata": dcm_meta,
        "quality_report": quality,
        "preview_data_url": preview_url,
        "primary_finding": primary_finding.strip(),
        "created_at": now,
    }


@router.get("/patients/{patient_id}/scans")
def list_patient_scans(patient_id: str, user: dict[str, Any] = Depends(require_roles("admin", "doctor", "researcher"))):
    conn = get_conn()
    rows = conn.execute("SELECT * FROM patient_scans WHERE patient_id = ? ORDER BY study_date ASC, created_at ASC", (patient_id,)).fetchall()
    scans = []
    for r in rows:
        d = dict(r)
        scans.append({
            "id": d["id"],
            "patient_id": d["patient_id"],
            "study_date": d["study_date"],
            "modality": d["modality"],
            "view_position": d["view_position"],
            "filename": d["filename"],
            "preview_data_url": d["preview_data_url"],
            "is_dicom": bool(d["is_dicom"]),
            "dicom_metadata": parse_json_col(d["dicom_metadata_json"], {}),
            "quality_report": parse_json_col(d["quality_report_json"], {}),
            "primary_finding": d["primary_finding"],
            "clinical_notes": d["clinical_notes"],
            "report_summary": d["report_summary"],
            "created_at": d["created_at"],
        })
    return {"scans": scans, "count": len(scans)}


@router.get("/patients/{patient_id}/timeline")
def get_patient_timeline(patient_id: str, user: dict[str, Any] = Depends(require_roles("admin", "doctor", "researcher"))):
    scans_resp = list_patient_scans(patient_id, user=user)
    scans = scans_resp["scans"]
    comparisons: list[dict[str, Any]] = []
    for i in range(1, len(scans)):
        prev_s, curr_s = scans[i - 1], scans[i]
        prev_q = prev_s.get("quality_report", {}).get("quality_score")
        curr_q = curr_s.get("quality_report", {}).get("quality_score")
        finding_changed = (prev_s.get("primary_finding", "").strip().lower() != curr_s.get("primary_finding", "").strip().lower())
        comparisons.append({
            "from_scan_id": prev_s["id"],
            "to_scan_id": curr_s["id"],
            "from_date": prev_s["study_date"],
            "to_date": curr_s["study_date"],
            "previous_finding": prev_s.get("primary_finding") or "Not documented",
            "current_finding": curr_s.get("primary_finding") or "Not documented",
            "documented_finding_changed": finding_changed,
            "quality_delta": (curr_q - prev_q) if (prev_q is not None and curr_q is not None) else None,
            "note": "Interval comparison summarizes documented entries only. Radiologist side-by-side image review is required.",
        })
    return {
        "patient_id": patient_id,
        "scans": scans,
        "interval_comparisons": comparisons,
        "disclaimer": "Longitudinal timeline displays documented scan metadata and reports for clinician review.",
    }


# ── Imaging: Quality Assessment & DICOM ──────────────────────────────────────

@router.post("/imaging/quality")
async def check_image_quality(file: UploadFile = File(...)):
    contents = await file.read()
    pil_img, is_dcm, dcm_meta = _decode_upload_to_image(contents, file.filename or "upload.png")
    quality = assess_xray_quality(pil_img)
    return {
        "filename": file.filename,
        "is_dicom": is_dcm,
        "dicom_metadata": dcm_meta if is_dcm else None,
        "quality": quality,
    }


@router.post("/imaging/dicom")
async def parse_dicom(
    request: Request,
    file: UploadFile = File(...),
    window_center: Optional[float] = Form(default=None),
    window_width: Optional[float] = Form(default=None),
    user: Optional[dict[str, Any]] = Depends(get_optional_user),
):
    contents = await file.read()
    if not is_dicom_bytes(contents, file.filename or ""):
        raise HTTPException(status_code=400, detail="Uploaded file does not appear to be a valid DICOM (.dcm) file.")
    try:
        res = process_dicom_bytes(
            contents,
            original_filename=file.filename or "upload.dcm",
            window_center=window_center,
            window_width=window_width,
            save_original=True,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    quality = assess_xray_quality(res["image"])
    preview_b64 = base64.b64encode(res["png_bytes"]).decode("utf-8")
    log_audit("dicom.upload", "dicom", user=user, resource_id=res["metadata"]["dicom_id"], details={"pii_tags_stripped": res["metadata"]["pii_tags_stripped"]}, request=request)
    return {
        "dicom_metadata": res["metadata"],
        "quality": quality,
        "preview_data_url": f"data:image/png;base64,{preview_b64}",
    }


# ── Multimodal Hybrid Case Retrieval ─────────────────────────────────────────

@router.post("/retrieval/hybrid")
async def hybrid_retrieve(
    file: Optional[UploadFile] = File(default=None),
    profile: Optional[str] = Form(default=None),
    limit: int = Form(default=10),
    w_image: float = Form(default=0.45),
    w_clinical: float = Form(default=0.40),
    w_metadata: float = Form(default=0.15),
    use_feedback_rerank: bool = Form(default=True),
    override_quality_gate: bool = Form(default=False),
):
    parsed_profile = None
    if profile:
        try:
            parsed_profile = json.loads(profile)
        except Exception:
            raise HTTPException(status_code=400, detail="Invalid JSON in profile field.")

    pil_img = None
    quality = None
    is_dcm = False
    dcm_meta = None
    if file is not None:
        contents = await file.read()
        pil_img, is_dcm, dcm_meta = _decode_upload_to_image(contents, file.filename or "upload.png")
        quality = assess_xray_quality(pil_img)
        if quality["status"] == "reject" and not override_quality_gate:
            return {
                "blocked_by_quality_gate": True,
                "quality": quality,
                "is_dicom": is_dcm,
                "dicom_metadata": dcm_meta if is_dcm else None,
                "matches": [],
                "count": 0,
                "message": "Image flagged as unsuitable for reliable retrieval. Review quality issues or explicitly override.",
            }

    # Try live Qdrant + MedSigLIP first if configured
    use_qdrant = bool(os.getenv("QDRANT_URL", "").strip() and os.getenv("MEDSIGLIP_ENDPOINT", "").strip() and pil_img is not None)
    if use_qdrant:
        try:
            from embedding_service import generate_embedding
            from qdrant_service import search_similar
            emb = generate_embedding(pil_img)
            raw_matches = search_similar(emb, profile_data=parsed_profile, limit=max(limit, 20))
            result = enrich_qdrant_matches(
                raw_matches,
                profile_data=parsed_profile,
                w_image=w_image,
                w_clinical=w_clinical,
                w_metadata=w_metadata,
                use_feedback_rerank=use_feedback_rerank,
                limit=limit,
            )
            result["quality"] = quality
            result["is_dicom"] = is_dcm
            result["dicom_metadata"] = dcm_meta if is_dcm else None
            return result
        except Exception as exc:
            print(f"[HybridRetrieval] Live Qdrant/MedSigLIP failed, falling back to local hybrid: {exc}")

    result = hybrid_search_local(
        image=pil_img,
        profile_data=parsed_profile,
        limit=limit,
        w_image=w_image,
        w_clinical=w_clinical,
        w_metadata=w_metadata,
        use_feedback_rerank=use_feedback_rerank,
    )
    result["quality"] = quality
    result["is_dicom"] = is_dcm
    result["dicom_metadata"] = dcm_meta if is_dcm else None
    result["blocked_by_quality_gate"] = False
    return result


# ── Explainable AI (Grad-CAM) ────────────────────────────────────────────────

@router.post("/xai/gradcam")
async def xai_gradcam(
    file: UploadFile = File(...),
    target_class_index: Optional[int] = Form(default=None),
    alpha: float = Form(default=0.45),
):
    contents = await file.read()
    pil_img, is_dcm, _ = _decode_upload_to_image(contents, file.filename or "upload.png")
    result = generate_gradcam(pil_img, target_class_index=target_class_index, alpha=max(0.1, min(0.85, alpha)))
    result["is_dicom"] = is_dcm
    return result


# ── Model Evaluation & Research Benchmarks ───────────────────────────────────

@router.post("/evaluation/run")
def create_evaluation_run(req: EvalRunRequest, request: Request, user: Optional[dict[str, Any]] = Depends(get_optional_user)):
    res = run_benchmark_evaluation(
        name=req.name,
        dataset_name=req.dataset_name,
        custom_dataset=req.custom_dataset,
        w_image=req.w_image,
        w_clinical=req.w_clinical,
        w_metadata=req.w_metadata,
        created_by=user["id"] if user else None,
    )
    log_audit("evaluation.run", "evaluation_run", user=user, resource_id=res["id"], details={"dataset": res["dataset_name"]}, request=request)
    return res


@router.get("/evaluation/runs")
def get_evaluation_runs(limit: int = Query(default=20, ge=1, le=100)):
    runs = list_evaluation_runs(limit=limit)
    return {"runs": runs, "count": len(runs)}


@router.get("/evaluation/runs/{run_id}/export")
def export_evaluation_run(run_id: str, format: str = Query(default="json", pattern="^(json|csv)$")):
    runs = list_evaluation_runs(limit=100)
    run = next((r for r in runs if r["id"] == run_id), None)
    if not run:
        raise HTTPException(status_code=404, detail="Evaluation run not found.")
    if format == "csv":
        return PlainTextResponse(
            content=export_run_as_csv(run),
            media_type="text/csv",
            headers={"Content-Disposition": f'attachment; filename="casetwin_eval_{run_id[:8]}.csv"'},
        )
    return run


# ── Doctor Feedback & Adaptive Reranking ─────────────────────────────────────

@router.post("/feedback")
def submit_feedback(req: FeedbackCreateRequest, request: Request, user: Optional[dict[str, Any]] = Depends(get_optional_user)):
    if req.rating not in (-1, 1):
        raise HTTPException(status_code=400, detail="rating must be 1 (helpful) or -1 (not helpful).")
    fb_id = str(uuid.uuid4())
    now = utc_now_iso()
    conn = get_conn()
    conn.execute(
        """
        INSERT INTO case_feedback (id, query_case_id, matched_case_id, matched_diagnosis, rating, comment, user_id, user_email, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            fb_id, req.query_case_id, req.matched_case_id, req.matched_diagnosis,
            req.rating, req.comment.strip()[:1000],
            user["id"] if user else None, user["email"] if user else "clinician-session", now,
        ),
    )
    conn.commit()
    log_audit("feedback.submit", "case_feedback", user=user, resource_id=fb_id, details={"matched_case_id": req.matched_case_id, "rating": req.rating}, request=request)
    return {"id": fb_id, "status": "recorded", "created_at": now}


@router.get("/feedback/analytics")
def feedback_analytics():
    conn = get_conn()
    totals = conn.execute(
        """
        SELECT COUNT(*) AS total,
               SUM(CASE WHEN rating = 1 THEN 1 ELSE 0 END) AS up,
               SUM(CASE WHEN rating = -1 THEN 1 ELSE 0 END) AS down
        FROM case_feedback
        """
    ).fetchone()
    by_case = conn.execute(
        """
        SELECT matched_case_id, matched_diagnosis,
               SUM(CASE WHEN rating = 1 THEN 1 ELSE 0 END) AS up,
               SUM(CASE WHEN rating = -1 THEN 1 ELSE 0 END) AS down,
               COUNT(*) AS total
        FROM case_feedback
        GROUP BY matched_case_id
        ORDER BY total DESC
        LIMIT 30
        """
    ).fetchall()
    recent = conn.execute(
        "SELECT id, matched_case_id, matched_diagnosis, rating, comment, user_email, created_at FROM case_feedback ORDER BY created_at DESC LIMIT 25"
    ).fetchall()
    return {
        "total": int(totals["total"] or 0),
        "positive": int(totals["up"] or 0),
        "negative": int(totals["down"] or 0),
        "min_feedback_for_rerank": MIN_FEEDBACK_FOR_RERANK,
        "by_case": [
            {
                "matched_case_id": r["matched_case_id"],
                "matched_diagnosis": r["matched_diagnosis"],
                "up": int(r["up"] or 0),
                "down": int(r["down"] or 0),
                "total": int(r["total"] or 0),
                "rerank_active": int(r["total"] or 0) >= MIN_FEEDBACK_FOR_RERANK,
            }
            for r in by_case
        ],
        "recent": [dict(r) for r in recent],
        "safeguard_note": (
            f"Individual clinician feedback is never treated as unquestionable ground truth. "
            f"Adaptive reranking activates only after at least {MIN_FEEDBACK_FOR_RERANK} ratings for a case and is bounded tightly."
        ),
    }


# ── Case Collaboration & Second Opinions ─────────────────────────────────────

@router.get("/cases/{case_id}/comments")
def list_case_comments(case_id: str):
    conn = get_conn()
    rows = conn.execute(
        "SELECT * FROM case_comments WHERE case_id = ? ORDER BY created_at ASC",
        (case_id,),
    ).fetchall()
    return {"comments": [dict(r) for r in rows], "count": len(rows)}


@router.post("/cases/{case_id}/comments")
def add_case_comment(case_id: str, req: CommentCreateRequest, request: Request, user: dict[str, Any] = Depends(get_current_user)):
    cid = str(uuid.uuid4())
    now = utc_now_iso()
    conn = get_conn()
    conn.execute(
        """
        INSERT INTO case_comments (id, case_id, author_id, author_name, author_role, comment_type, content, parent_id, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (cid, case_id, user["id"], user["full_name"], user["role"], req.comment_type, req.content.strip(), req.parent_id, now),
    )
    conn.commit()
    log_audit("comment.create", "case_comment", user=user, resource_id=cid, details={"case_id": case_id, "type": req.comment_type}, request=request)
    return {
        "id": cid,
        "case_id": case_id,
        "author_name": user["full_name"],
        "author_role": user["role"],
        "comment_type": req.comment_type,
        "content": req.content.strip(),
        "created_at": now,
    }


# ── Referral Management ──────────────────────────────────────────────────────

@router.get("/referrals")
def list_referrals():
    conn = get_conn()
    rows = conn.execute("SELECT * FROM referrals ORDER BY updated_at DESC").fetchall()
    return {"referrals": [dict(r) for r in rows], "count": len(rows)}


@router.post("/referrals")
def create_referral(req: ReferralCreateRequest, request: Request, user: Optional[dict[str, Any]] = Depends(get_optional_user)):
    rid = str(uuid.uuid4())
    now = utc_now_iso()
    conn = get_conn()
    conn.execute(
        """
        INSERT INTO referrals
        (id, patient_id, patient_code, scan_id, hospital_id, hospital_name, scheme_used, specialty, urgency, status, notes, created_by, updated_at, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'submitted', ?, ?, ?, ?)
        """,
        (
            rid, req.patient_id, req.patient_code, req.scan_id, req.hospital_id,
            req.hospital_name.strip(), req.scheme_used.strip(), req.specialty.strip(),
            req.urgency, req.notes.strip(), user["id"] if user else None, now, now,
        ),
    )
    conn.commit()
    log_audit("referral.create", "referral", user=user, resource_id=rid, details={"hospital": req.hospital_name, "scheme": req.scheme_used}, request=request)
    return {"id": rid, "status": "submitted", "hospital_name": req.hospital_name.strip(), "created_at": now}


@router.patch("/referrals/{referral_id}")
def update_referral(referral_id: str, req: ReferralUpdateRequest, request: Request, user: Optional[dict[str, Any]] = Depends(get_optional_user)):
    conn = get_conn()
    row = conn.execute("SELECT id, notes FROM referrals WHERE id = ?", (referral_id,)).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Referral not found.")
    now = utc_now_iso()
    notes = req.notes if req.notes is not None else row["notes"]
    conn.execute("UPDATE referrals SET status = ?, notes = ?, updated_at = ? WHERE id = ?", (req.status, notes, now, referral_id))
    conn.commit()
    log_audit("referral.update", "referral", user=user, resource_id=referral_id, details={"status": req.status}, request=request)
    return {"id": referral_id, "status": req.status, "notes": notes, "updated_at": now}


# ── Hospital Referral Inbox (Hospital / Admin Roles) ─────────────────────────

@router.get("/hospital/inbox")
def hospital_inbox(
    hospital_id: Optional[str] = Query(default=None),
    user: dict[str, Any] = Depends(require_roles("hospital", "admin")),
):
    conn = get_conn()
    target_hosp = (user.get("hospital_id") or "").strip() if user["role"] == "hospital" else (hospital_id or "").strip()

    order_sql = """
        CASE urgency
            WHEN 'emergent' THEN 0
            WHEN 'semi-urgent' THEN 1
            ELSE 2
        END,
        created_at DESC
    """
    if target_hosp:
        rows = conn.execute(
            f"SELECT * FROM referrals WHERE hospital_id = ? ORDER BY {order_sql}",
            (target_hosp,),
        ).fetchall()
    else:
        rows = conn.execute(f"SELECT * FROM referrals ORDER BY {order_sql}").fetchall()

    items = [dict(r) for r in rows]
    emergent_count = sum(1 for x in items if x["urgency"] == "emergent" and x["status"] not in ("completed", "declined"))
    return {
        "hospital_id": target_hosp or "all",
        "referrals": items,
        "count": len(items),
        "emergent_open_count": emergent_count,
    }


@router.post("/hospital/inbox/{referral_id}/respond")
def hospital_respond_referral(
    referral_id: str,
    req: HospitalRespondRequest,
    request: Request,
    user: dict[str, Any] = Depends(require_roles("hospital", "admin")),
):
    conn = get_conn()
    row = conn.execute("SELECT * FROM referrals WHERE id = ?", (referral_id,)).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Referral not found.")
    ref = dict(row)

    if user["role"] == "hospital":
        user_hosp = (user.get("hospital_id") or "").strip()
        if user_hosp and ref.get("hospital_id") and ref["hospital_id"] != user_hosp:
            raise HTTPException(status_code=403, detail="This referral belongs to a different hospital.")

    now = utc_now_iso()
    updated_notes = ref.get("notes") or ""
    if req.response_note.strip():
        stamp = f"\n[{now[:16].replace('T', ' ')} UTC • {user['full_name']} ({req.status.upper()})]: {req.response_note.strip()}"
        updated_notes = (updated_notes + stamp).strip()

    conn.execute(
        "UPDATE referrals SET status = ?, notes = ?, updated_at = ? WHERE id = ?",
        (req.status, updated_notes, now, referral_id),
    )
    conn.commit()
    log_audit(
        "hospital.referral_respond",
        "referral",
        user=user,
        resource_id=referral_id,
        details={"status": req.status, "hospital_id": ref.get("hospital_id")},
        request=request,
    )
    return {
        "id": referral_id,
        "status": req.status,
        "notes": updated_notes,
        "updated_at": now,
    }


# ── Reference Chest Cases Browser (for /matches) ────────────────────────────

@router.get("/cases")
def list_reference_cases(
    diagnosis: Optional[str] = Query(default=None),
    facility: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    limit: int = Query(default=60, ge=1, le=300),
):
    seed_reference_cases()
    conn = get_conn()
    clauses = []
    params: list[Any] = []
    if diagnosis and diagnosis.lower() != "all":
        clauses.append("LOWER(diagnosis) LIKE ?")
        params.append(f"%{diagnosis.lower()}%")
    if facility and facility.lower() != "all":
        clauses.append("LOWER(facility) LIKE ?")
        params.append(f"%{facility.lower()}%")
    if search and search.strip():
        q = f"%{search.strip().lower()}%"
        clauses.append("(LOWER(patient_name) LIKE ? OR LOWER(diagnosis) LIKE ? OR LOWER(chief_complaint) LIKE ? OR LOWER(hpi) LIKE ? OR LOWER(facility) LIKE ?)")
        params.extend([q, q, q, q, q])

    where_sql = ("WHERE " + " AND ".join(clauses)) if clauses else ""
    rows = conn.execute(
        f"SELECT * FROM medical_cases {where_sql} ORDER BY facility, id LIMIT ?",
        (*params, limit),
    ).fetchall()

    total_count = conn.execute(f"SELECT COUNT(*) FROM medical_cases {where_sql}", tuple(params)).fetchone()[0]
    distinct_dx = [r[0] for r in conn.execute("SELECT DISTINCT diagnosis FROM medical_cases ORDER BY diagnosis").fetchall()]
    distinct_fac = [r[0] for r in conn.execute("SELECT DISTINCT facility FROM medical_cases ORDER BY facility").fetchall()]

    cases = []
    for r in rows:
        d = dict(r)
        cases.append({
            "case_id": d["id"],
            "patient_name": d.get("patient_name") or "",
            "diagnosis": d["diagnosis"],
            "age_years": d["age_years"],
            "sex": d["sex"],
            "view_position": d["view_position"],
            "modality": d["modality"],
            "chief_complaint": d["chief_complaint"],
            "hpi": d["hpi"],
            "findings": parse_json_col(d["findings_json"], {}),
            "comorbidities": parse_json_col(d["comorbidities_json"], []),
            "outcome": d["outcome"],
            "outcome_detail": d["outcome_detail"],
            "facility": d["facility"],
            "year": d["year"],
            "ref_code": d["pmc_id"],
            "source_note": d["source_note"],
        })

    return {
        "cases": cases,
        "count": len(cases),
        "total": total_count,
        "diagnoses": distinct_dx,
        "facilities": distinct_fac,
    }


# ── Medical Research RAG ─────────────────────────────────────────────────────

@router.post("/rag/search")
async def rag_search(req: RagSearchRequest):
    try:
        return await search_medical_literature(query=req.query, context=req.context, limit=req.limit)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Medical literature retrieval failed: {exc}")


# ── India-Specific Hospitals & Schemes ───────────────────────────────────────

@router.get("/hospitals/india")
def get_india_hospitals(
    state: Optional[str] = Query(default=None),
    hospital_type: Optional[str] = Query(default=None),
    scheme: Optional[str] = Query(default=None),
    specialty: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    lat: Optional[float] = Query(default=None),
    lng: Optional[float] = Query(default=None),
):
    return query_india_hospitals(
        state=state,
        hospital_type=hospital_type,
        scheme=scheme,
        specialty=specialty,
        search=search,
        user_lat=lat,
        user_lng=lng,
    )


@router.get("/hospitals/route")
async def get_osrm_route(
    from_lat: float = Query(...),
    from_lng: float = Query(...),
    to_lat: float = Query(...),
    to_lng: float = Query(...),
):
    url = f"https://router.project-osrm.org/route/v1/driving/{from_lng},{from_lat};{to_lng},{to_lat}?overview=full&geometries=geojson"
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(url)
            resp.raise_for_status()
            data = resp.json()
            if data.get("routes"):
                r = data["routes"][0]
                return {
                    "available": True,
                    "distance_km": round(r["distance"] / 1000.0, 2),
                    "duration_min": round(r["duration"] / 60.0, 1),
                    "geometry": r["geometry"],
                }
    except Exception as exc:
        return {"available": False, "error": f"OSRM routing unavailable: {exc}"}
    return {"available": False, "error": "No driving route returned."}


# ── Multilingual Patient Assistant ───────────────────────────────────────────

@router.get("/multilingual/languages")
def list_languages():
    return {"languages": SUPPORTED_LANGUAGES}


@router.post("/multilingual/explain")
async def multilingual_explain(req: MultilingualRequest, user: Optional[dict[str, Any]] = Depends(get_optional_user)):
    result = await generate_patient_summary(req.clinical_text, language=req.language)
    conn = get_conn()
    mid = str(uuid.uuid4())
    conn.execute(
        """
        INSERT INTO multilingual_summaries (id, scan_id, source_text, language, simplified_text, glossary_json, provider, created_by, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            mid, req.scan_id, req.clinical_text[:4000], result["language"],
            result["simplified_explanation"], json.dumps(result["glossary"]),
            result["provider"], user["id"] if user else None, utc_now_iso(),
        ),
    )
    conn.commit()
    result["id"] = mid
    return result


# ── Report Generation ────────────────────────────────────────────────────────

@router.post("/reports/generate")
def generate_report(req: ReportGenerateRequest):
    now = utc_now_iso()
    lines = [
        "CASETWIN 2.0 — CLINICIAN-REVIEWED CASE MATCHING SUMMARY",
        "=" * 62,
        f"Generated At (UTC): {now}",
        f"Patient Pseudonym: {req.patient_code or 'Unassigned'}",
        f"Suspected Finding / Focus: {req.diagnosis_suspected or 'Not specified'}",
        "",
        "DISCLAIMER: This report is AI-assisted clinical decision support only.",
        "It is NOT an autonomous diagnosis or treatment prescription.",
        "",
        "1. CLINICAL NOTES",
        "-" * 40,
        req.clinical_notes.strip() or "No clinical notes provided.",
        "",
    ]
    if req.findings:
        lines += ["2. DOCUMENTED FINDINGS", "-" * 40]
        for f in req.findings:
            lines.append(f"  - {f}")
        lines.append("")
    if req.quality_summary:
        lines += [
            "3. IMAGE QUALITY ASSESSMENT",
            "-" * 40,
            f"  Status: {req.quality_summary.get('status', 'N/A')} | Score: {req.quality_summary.get('quality_score', 'N/A')}/100",
            "",
        ]
    if req.matched_cases:
        lines += ["4. TOP SIMILAR HISTORICAL CASES", "-" * 40]
        for i, m in enumerate(req.matched_cases[:10], start=1):
            lines.append(
                f"  {i}. {m.get('diagnosis', 'Unknown')} "
                f"(Hybrid: {m.get('score', 0)}% | Image: {round(float(m.get('image_score', 0))*100)}% | Clinical: {round(float(m.get('clinical_score', 0))*100)}%)"
            )
            if m.get("supporting_evidence"):
                lines.append(f"     Supporting: {'; '.join(m['supporting_evidence'][:3])}")
            if m.get("conflicting_evidence"):
                lines.append(f"     Conflicting: {'; '.join(m['conflicting_evidence'][:2])}")
        lines.append("")
    lines += [
        "5. CLINICIAN SIGN-OFF",
        "-" * 40,
        "Reviewed By: ________________________   Date: ______________",
    ]
    return {
        "report_text": "\n".join(lines),
        "generated_at": now,
        "filename": f"casetwin_report_{req.patient_code or 'case'}.txt",
    }
