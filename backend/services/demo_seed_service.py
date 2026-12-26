at"""
CaseTwin 2.0 - Optional Synthetic Demo Data Seeder.
Disabled by default (ALLOW_DEMO_CLINICAL_SEED=false) so dashboard KPIs always
reflect ONLY real user-created patients, scans, feedback, and referrals.
When disabled, removes only previously auto-seeded synthetic `*-demo-*` rows
without touching any real user-created records.
"""

from __future__ import annotations

import json
import os

from db import get_conn, utc_now_iso
from security import encrypt_json, pseudonymize_id
from services.evaluation_service import run_benchmark_evaluation

_DEMO_PATIENT_IDS = ("pt-demo-001", "pt-demo-002", "pt-demo-003")
_DEMO_SCAN_IDS = ("scan-demo-001", "scan-demo-002", "scan-demo-003")
_DEMO_COMMENT_IDS = ("cmt-demo-001", "cmt-demo-002")
_DEMO_FEEDBACK_IDS = ("fb-demo-001", "fb-demo-002", "fb-demo-003", "fb-demo-004", "fb-demo-005")
_DEMO_REFERRAL_IDS = ("ref-demo-001", "ref-demo-002", "ref-demo-003")


def _cleanup_synthetic_demo_rows() -> None:
    conn = get_conn()
    conn.execute(f"DELETE FROM referrals WHERE id IN ({','.join('?' * len(_DEMO_REFERRAL_IDS))})", _DEMO_REFERRAL_IDS)
    conn.execute(f"DELETE FROM case_feedback WHERE id IN ({','.join('?' * len(_DEMO_FEEDBACK_IDS))})", _DEMO_FEEDBACK_IDS)
    conn.execute(f"DELETE FROM case_comments WHERE id IN ({','.join('?' * len(_DEMO_COMMENT_IDS))})", _DEMO_COMMENT_IDS)
    conn.execute(f"DELETE FROM patient_scans WHERE id IN ({','.join('?' * len(_DEMO_SCAN_IDS))})", _DEMO_SCAN_IDS)
    conn.execute(f"DELETE FROM patients WHERE id IN ({','.join('?' * len(_DEMO_PATIENT_IDS))})", _DEMO_PATIENT_IDS)
    conn.commit()


def seed_demo_clinical_data() -> None:
    if os.getenv("ALLOW_DEMO_CLINICAL_SEED", "false").lower() not in ("1", "true", "yes"):
        _cleanup_synthetic_demo_rows()
        return

    conn = get_conn()
    now = utc_now_iso()

    # 1. Demo Patients (only if empty)
    if conn.execute("SELECT COUNT(*) FROM patients").fetchone()[0] == 0:
        demo_patients = [
            (
                "pt-demo-001",
                "DEMO-AP-001",
                {"full_name": "Ravi Kumar (Demo)", "external_id": "DEMO-AP-001", "phone": "DEMO-00001"},
                58, "male", "Andhra Pradesh", "Guntur",
                ["hypertension", "type 2 diabetes"], "granted", ["clinical_review", "case_matching"],
            ),
            (
                "pt-demo-002",
                "DEMO-TS-002",
                {"full_name": "Lakshmi Devi (Demo)", "external_id": "DEMO-TS-002", "phone": "DEMO-00002"},
                64, "female", "Telangana", "Hyderabad",
                ["COPD"], "granted", ["clinical_review", "case_matching"],
            ),
            (
                "pt-demo-003",
                "DEMO-AP-003",
                {"full_name": "Suresh Reddy (Demo)", "external_id": "DEMO-AP-003", "phone": "DEMO-00003"},
                41, "male", "Andhra Pradesh", "Visakhapatnam",
                [], "pending", ["clinical_review"],
            ),
        ]
        for pid, ext, pii, age, sex, state, dist, comorb, consent, scope in demo_patients:
            code = pseudonymize_id(ext, prefix="CT")
            conn.execute(
                """
                INSERT OR IGNORE INTO patients
                (id, patient_code, encrypted_pii, age_years, sex, state, district, comorbidities_json,
                 consent_status, consent_scope_json, consent_updated_at, created_by, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'usr-doctor-001', ?)
                """,
                (
                    pid, code, encrypt_json(pii), age, sex, state, dist,
                    json.dumps(comorb), consent, json.dumps(scope), now, now,
                ),
            )

        # 2. Longitudinal Scan Metadata Entries (no fabricated X-ray photos)
        demo_scans = [
            (
                "scan-demo-001", "pt-demo-001", "2026-01-12", "CXR", "PA", "demo_baseline_rll.dcm", 1,
                {"modality": "CR", "view_position": "PA", "pii_protected": True, "pii_tags_stripped": ["PatientName", "PatientID"]},
                {"status": "pass", "quality_score": 88, "metrics": {"width": 1024, "height": 1024}},
                "Right lower lobe consolidation (Demo)",
                "Baseline presentation with fever and productive cough.",
            ),
            (
                "scan-demo-002", "pt-demo-001", "2026-02-02", "CXR", "PA", "demo_followup_rll.dcm", 1,
                {"modality": "CR", "view_position": "PA", "pii_protected": True, "pii_tags_stripped": ["PatientName", "PatientID"]},
                {"status": "pass", "quality_score": 91, "metrics": {"width": 1024, "height": 1024}},
                "Resolving right lower lobe opacity (Demo)",
                "Follow-up scan showing documented symptomatic improvement.",
            ),
            (
                "scan-demo-003", "pt-demo-002", "2026-01-25", "CXR", "PA", "demo_effusion_study.png", 0,
                {},
                {"status": "warning", "quality_score": 74, "metrics": {"width": 640, "height": 640}},
                "Mild left pleural effusion (Demo)",
                "Follow-up recommended by pulmonology team.",
            ),
        ]
        for sid, pid, sdate, mod, view, fname, is_dcm, dmeta, qrep, finding, notes in demo_scans:
            conn.execute(
                """
                INSERT OR IGNORE INTO patient_scans
                (id, patient_id, study_date, modality, view_position, filename, storage_path, preview_data_url,
                 is_dicom, dicom_metadata_json, quality_report_json, extracted_profile_json, primary_finding,
                 clinical_notes, report_summary, uploaded_by, created_at)
                VALUES (?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?, ?, '{}', ?, ?, '', 'usr-doctor-001', ?)
                """,
                (sid, pid, sdate, mod, view, fname, is_dcm, json.dumps(dmeta), json.dumps(qrep), finding, notes, now),
            )

        # 3. Demo Second Opinions / Comments
        demo_comments = [
            ("cmt-demo-001", "pt-demo-001", "usr-doctor-001", "Dr. Ananya Rao", "doctor", "comment",
             "Synthetic demo note: Follow-up study documents interval improvement compared with baseline.", now),
            ("cmt-demo-002", "pt-demo-002", "usr-researcher-001", "Kiran Kumar", "researcher", "second_opinion",
             "Synthetic demo request: Suggest multidisciplinary pulmonology review and correlation with clinical labs.", now),
        ]
        conn.executemany(
            """
            INSERT OR IGNORE INTO case_comments
            (id, case_id, author_id, author_name, author_role, comment_type, content, parent_id, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?)
            """,
            demo_comments,
        )

    # 4. Demo Clinician Feedback (only if empty; 3 ratings on case-pna-01 activates safeguard n>=3!)
    if conn.execute("SELECT COUNT(*) FROM case_feedback").fetchone()[0] == 0:
        demo_fb = [
            ("fb-demo-001", "pt-demo-001", "case-pna-01", "Community-Acquired Pneumonia", 1, "Demo: Closely matches clinical findings", "usr-doctor-001", "doctor@casetwin.local", now),
            ("fb-demo-002", "pt-demo-001", "case-pna-01", "Community-Acquired Pneumonia", 1, "Demo: Helpful reference outcome", "usr-admin-001", "admin@casetwin.local", now),
            ("fb-demo-003", "pt-demo-002", "case-pna-01", "Community-Acquired Pneumonia", 1, "Demo: Relevant view and presentation", "usr-doctor-001", "doctor@casetwin.local", now),
            ("fb-demo-004", "pt-demo-002", "case-eff-02", "Pleural Effusion", 1, "Demo: Useful comparison case", "usr-doctor-001", "doctor@casetwin.local", now),
            ("fb-demo-005", "pt-demo-003", "case-hf-01", "Congestive Heart Failure", -1, "Demo: Different clinical context", "usr-doctor-001", "doctor@casetwin.local", now),
        ]
        conn.executemany(
            """
            INSERT OR IGNORE INTO case_feedback
            (id, query_case_id, matched_case_id, matched_diagnosis, rating, comment, user_id, user_email, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            demo_fb,
        )

    # 5. Demo Referrals (only if empty)
    if conn.execute("SELECT COUNT(*) FROM referrals").fetchone()[0] == 0:
        demo_refs = [
            ("ref-demo-001", "pt-demo-001", "CT-DEMO-01", "scan-demo-002", "in-ap-aiims-mgl", "AIIMS Mangalagiri", "Ayushman Bharat PM-JAY", "Pulmonology", "semi-urgent", "accepted", "Synthetic demo referral for presentation.", "usr-doctor-001", now, now),
            ("ref-demo-002", "pt-demo-002", "CT-DEMO-02", "scan-demo-003", "in-ts-nims-hyd", "Nizam's Institute of Medical Sciences (NIMS)", "Telangana Aarogyasri", "Pulmonology", "routine", "under_review", "Synthetic demo referral for presentation.", "usr-doctor-001", now, now),
            ("ref-demo-003", "pt-demo-003", "CT-DEMO-03", None, "in-ap-kgh-vsp", "King George Hospital (KGH)", "AP Aarogyasri", "General Medicine", "routine", "submitted", "Synthetic demo referral for presentation.", "usr-doctor-001", now, now),
        ]
        conn.executemany(
            """
            INSERT OR IGNORE INTO referrals
            (id, patient_id, patient_code, scan_id, hospital_id, hospital_name, scheme_used, specialty, urgency, status, notes, created_by, updated_at, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            demo_refs,
        )

    conn.commit()

    # 6. Initial REAL computed evaluation benchmark run (only if empty)
    if conn.execute("SELECT COUNT(*) FROM evaluation_runs").fetchone()[0] == 0:
        try:
            run_benchmark_evaluation(
                name="Baseline Leave-One-Out Benchmark (Auto-Computed)",
                dataset_name="local_reference_corpus",
                created_by="usr-researcher-001",
            )
        except Exception as exc:
            print(f"[DemoSeed] Initial evaluation run skipped: {exc}")
