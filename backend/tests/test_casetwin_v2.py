"""
CaseTwin 2.0 - Unit & Integration Tests for Backend Services and API Endpoints.
Uses an isolated temporary SQLite database per test run.
"""

from __future__ import annotations

import io
import os
import sys
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image

# Point to temp DB before importing backend modules
_TMP_DIR = tempfile.mkdtemp(prefix="casetwin_test_")
os.environ["CASETWIN_DB_PATH"] = os.path.join(_TMP_DIR, "test.db")
os.environ["CASETWIN_STORAGE_DIR"] = os.path.join(_TMP_DIR, "storage")
os.environ["ALLOW_DEMO_SEED"] = "true"

BACKEND_DIR = str(Path(__file__).resolve().parent.parent)
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from fastapi.testclient import TestClient  # noqa: E402
from main import app  # noqa: E402
from services.quality_service import assess_xray_quality  # noqa: E402
from services.retrieval_service import compute_clinical_and_metadata_scores  # noqa: E402


def _make_png_bytes(width=512, height=512, mode="sharp") -> bytes:
    rng = np.random.default_rng(42)
    if mode == "blank":
        arr = np.full((height, width), 10, dtype=np.uint8)
    elif mode == "blurry":
        base = np.linspace(40, 200, width, dtype=np.float32)
        arr = np.tile(base, (height, 1)).astype(np.uint8)
    else:
        # Sharp structured grayscale radiograph-like synthetic pattern
        y, x = np.mgrid[0:height, 0:width]
        cx, cy = width // 2, height // 2
        blob = np.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (2 * (width * 0.28) ** 2)) * 160
        stripes = (np.sin(x / 6.0) * np.cos(y / 8.0)) * 22
        noise = rng.normal(0, 8, size=(height, width))
        arr = np.clip(40 + blob + stripes + noise, 0, 255).astype(np.uint8)
    img = Image.fromarray(arr, mode="L").convert("RGB")
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def _make_dicom_bytes() -> bytes:
    import pydicom
    from pydicom.dataset import FileDataset, FileMetaDataset
    from pydicom.uid import ExplicitVRLittleEndian, generate_uid

    file_meta = FileMetaDataset()
    file_meta.TransferSyntaxUID = ExplicitVRLittleEndian
    file_meta.MediaStorageSOPClassUID = pydicom.uid.SecondaryCaptureImageStorage
    file_meta.MediaStorageSOPInstanceUID = generate_uid()

    ds = FileDataset("test.dcm", {}, file_meta=file_meta, preamble=b"\x00" * 128)
    ds.PatientName = "John^Doe"
    ds.PatientID = "SECRET-12345"
    ds.Modality = "CR"
    ds.ViewPosition = "PA"
    ds.Rows = 128
    ds.Columns = 128
    ds.SamplesPerPixel = 1
    ds.PhotometricInterpretation = "MONOCHROME2"
    ds.BitsAllocated = 16
    ds.BitsStored = 16
    ds.HighBit = 15
    ds.PixelRepresentation = 0
    ds.WindowCenter = 2048
    ds.WindowWidth = 4096
    arr = np.linspace(0, 4095, 128 * 128, dtype=np.uint16).reshape((128, 128))
    ds.PixelData = arr.tobytes()

    buf = io.BytesIO()
    ds.save_as(buf, write_like_original=False)
    return buf.getvalue()


def test_health_and_overview():
    with TestClient(app) as client:
        r = client.get("/health")
        assert r.status_code == 200
        assert r.json()["version"] == "2.0.0"

        ov = client.get("/api/v2/analytics/overview")
        assert ov.status_code == 200
        data = ov.json()
        assert data["counts"]["reference_cases"] >= 10
        assert data["counts"]["india_hospitals"] >= 10


def test_auth_rbac_and_audit():
    with TestClient(app) as client:
        # Unauthenticated audit access denied
        assert client.get("/api/v2/audit").status_code == 401

        # Doctor login
        doc_login = client.post("/api/v2/auth/login", json={"email": "doctor@casetwin.local", "password": "Doctor@12345"})
        assert doc_login.status_code == 200
        doc_token = doc_login.json()["access_token"]
        doc_headers = {"Authorization": f"Bearer {doc_token}"}

        # Doctor cannot read admin audit logs
        assert client.get("/api/v2/audit", headers=doc_headers).status_code == 403

        # Admin login & audit access
        adm_login = client.post("/api/v2/auth/login", json={"email": "admin@casetwin.local", "password": "Admin@12345"})
        assert adm_login.status_code == 200
        adm_headers = {"Authorization": f"Bearer {adm_login.json()['access_token']}"}
        audit_resp = client.get("/api/v2/audit", headers=adm_headers)
        assert audit_resp.status_code == 200
        assert audit_resp.json()["count"] >= 2


def test_xray_quality_assessment():
    sharp_img = Image.open(io.BytesIO(_make_png_bytes(512, 512, "sharp")))
    blank_img = Image.open(io.BytesIO(_make_png_bytes(512, 512, "blank")))

    q_sharp = assess_xray_quality(sharp_img)
    q_blank = assess_xray_quality(blank_img)
    assert q_sharp["quality_score"] > q_blank["quality_score"]
    assert q_blank["status"] == "reject"
    assert q_blank["suitable_for_retrieval"] is False


def test_dicom_parsing_and_pii_stripping():
    dcm_bytes = _make_dicom_bytes()
    with TestClient(app) as client:
        r = client.post(
            "/api/v2/imaging/dicom",
            files={"file": ("sample.dcm", dcm_bytes, "application/dicom")},
        )
        assert r.status_code == 200
        data = r.json()
        meta = data["dicom_metadata"]
        assert meta["pii_protected"] is True
        assert "PatientName" in meta["pii_tags_stripped"]
        assert "PatientID" in meta["pii_tags_stripped"]
        assert data["preview_data_url"].startswith("data:image/png;base64,")


def test_hybrid_retrieval_and_nested_schema():
    payload = {
        "patient": {"age_years": 60, "sex": "male", "comorbidities": ["hypertension"]},
        "study": {"modality": "CXR", "view_position": "PA"},
        "presentation": {"chief_complaint": "fever and cough", "hpi": "4 days productive cough with right lower lobe consolidation"},
        "assessment": {"diagnosis_primary": "Community-Acquired Pneumonia"},
        "findings": {"lungs": {"consolidation_present": "yes"}},
    }
    clin, meta, sup, conf = compute_clinical_and_metadata_scores(payload, payload)
    assert clin > 0.7
    assert meta > 0.8
    assert len(sup) >= 2
    assert len(conf) == 0

    with TestClient(app) as client:
        import json
        r = client.post(
            "/api/v2/retrieval/hybrid",
            files={"file": ("cxr.png", _make_png_bytes(512, 512, "sharp"), "image/png")},
            data={"profile": json.dumps(payload), "limit": "5"},
        )
        assert r.status_code == 200
        data = r.json()
        assert data["count"] == 5
        assert "image_score" in data["matches"][0]
        assert "clinical_score" in data["matches"][0]
        assert "differential_comparison" in data


def test_gradcam_honest_unavailable():
    with TestClient(app) as client:
        r = client.post(
            "/api/v2/xai/gradcam",
            files={"file": ("cxr.png", _make_png_bytes(256, 256, "sharp"), "image/png")},
        )
        assert r.status_code == 200
        data = r.json()
        # No PyTorch / chest X-ray weights in test env -> must NOT fake heatmap!
        assert data["gradcam_available"] is False
        assert data["heatmap_image_url"] is None


def test_evaluation_benchmark_and_csv_export():
    with TestClient(app) as client:
        r = client.post("/api/v2/evaluation/run", json={"name": "Unit Test Run"})
        assert r.status_code == 200
        run = r.json()
        assert "hybrid_multimodal" in run["strategies"]
        assert "precision_at_5" in run["strategies"]["hybrid_multimodal"]["metrics"]
        assert "mrr" in run["strategies"]["hybrid_multimodal"]["metrics"]

        csv_r = client.get(f"/api/v2/evaluation/runs/{run['id']}/export?format=csv")
        assert csv_r.status_code == 200
        assert "precision_at_5" in csv_r.text


def test_feedback_patient_timeline_referral_and_multilingual():
    with TestClient(app) as client:
        adm = client.post("/api/v2/auth/login", json={"email": "doctor@casetwin.local", "password": "Doctor@12345"}).json()
        headers = {"Authorization": f"Bearer {adm['access_token']}"}

        # Create patient
        p = client.post(
            "/api/v2/patients",
            json={"full_name": "Test Patient", "age_years": 55, "sex": "male", "state": "Andhra Pradesh", "consent_status": "granted"},
            headers=headers,
        )
        assert p.status_code == 200
        pid = p.json()["id"]

        # Upload two scans for longitudinal timeline
        s1 = client.post(
            f"/api/v2/patients/{pid}/scans",
            files={"file": ("scan1.png", _make_png_bytes(512, 512, "sharp"), "image/png")},
            data={"study_date": "2026-01-10", "primary_finding": "Right lower lobe consolidation"},
            headers=headers,
        )
        s2 = client.post(
            f"/api/v2/patients/{pid}/scans",
            files={"file": ("scan2.png", _make_png_bytes(512, 512, "sharp"), "image/png")},
            data={"study_date": "2026-02-15", "primary_finding": "Resolving consolidation"},
            headers=headers,
        )
        assert s1.status_code == 200 and s2.status_code == 200

        tl = client.get(f"/api/v2/patients/{pid}/timeline", headers=headers)
        assert tl.status_code == 200
        assert len(tl.json()["scans"]) == 2
        assert len(tl.json()["interval_comparisons"]) == 1
        assert tl.json()["interval_comparisons"][0]["documented_finding_changed"] is True

        # Feedback
        fb = client.post("/api/v2/feedback", json={"matched_case_id": "case-pna-01", "matched_diagnosis": "Community-Acquired Pneumonia", "rating": 1, "comment": "Clinically relevant"})
        assert fb.status_code == 200
        fba = client.get("/api/v2/feedback/analytics").json()
        assert fba["total"] >= 1

        # Referral lifecycle
        ref = client.post("/api/v2/referrals", json={"patient_id": pid, "hospital_name": "AIIMS Mangalagiri", "scheme_used": "Ayushman Bharat PM-JAY", "specialty": "Pulmonology", "urgency": "semi-urgent"})
        assert ref.status_code == 200
        rid = ref.json()["id"]
        upd = client.patch(f"/api/v2/referrals/{rid}", json={"status": "accepted"})
        assert upd.status_code == 200 and upd.json()["status"] == "accepted"

        # India hospitals filtering
        hosp = client.get("/api/v2/hospitals/india?state=Andhra%20Pradesh&scheme=PM-JAY").json()
        assert hosp["count"] >= 3

        # Multilingual Telugu explanation
        ml = client.post("/api/v2/multilingual/explain", json={"clinical_text": "Chest X-ray notes consolidation and possible pleural effusion.", "language": "te"})
        assert ml.status_code == 200
        assert len(ml.json()["glossary"]) == 2
        assert ml.json()["speech_locale"] == "te-IN"


def test_hospital_login_and_referral_inbox():
    with TestClient(app) as client:
        # Doctor sends an emergency referral to AIIMS Mangalagiri
        ref = client.post(
            "/api/v2/referrals",
            json={
                "hospital_id": "in-ap-aiims-mgl",
                "hospital_name": "AIIMS Mangalagiri",
                "scheme_used": "Ayushman Bharat PM-JAY",
                "specialty": "Pulmonology",
                "urgency": "emergent",
                "notes": "Emergency case: suspected acute pneumonia.",
            },
        )
        assert ref.status_code == 200
        rid = ref.json()["id"]

        # Unauthenticated inbox access denied
        assert client.get("/api/v2/hospital/inbox").status_code == 401

        # Hospital desk logs in (AIIMS)
        h_login = client.post(
            "/api/v2/auth/login",
            json={"email": "aiims@casetwin.local", "password": "Hospital@12345"},
        )
        assert h_login.status_code == 200
        assert h_login.json()["user"]["role"] == "hospital"
        h_headers = {"Authorization": f"Bearer {h_login.json()['access_token']}"}

        # Sees the emergency referral in inbox
        inbox = client.get("/api/v2/hospital/inbox", headers=h_headers)
        assert inbox.status_code == 200
        assert any(r["id"] == rid for r in inbox.json()["referrals"])

        # Hospital accepts the emergency referral with a reply note
        resp = client.post(
            f"/api/v2/hospital/inbox/{rid}/respond",
            json={"status": "accepted", "response_note": "Pulmonology emergency desk alerted."},
            headers=h_headers,
        )
        assert resp.status_code == 200
        assert resp.json()["status"] == "accepted"
        assert "Pulmonology emergency desk alerted." in resp.json()["notes"]

        # Different hospital (NIMS) must NOT be able to respond to AIIMS referral
        nims_login = client.post(
            "/api/v2/auth/login",
            json={"email": "nims@casetwin.local", "password": "Hospital@12345"},
        )
        nims_headers = {"Authorization": f"Bearer {nims_login.json()['access_token']}"}
        assert client.post(
            f"/api/v2/hospital/inbox/{rid}/respond",
            json={"status": "declined", "response_note": "Should fail"},
            headers=nims_headers,
        ).status_code == 403
