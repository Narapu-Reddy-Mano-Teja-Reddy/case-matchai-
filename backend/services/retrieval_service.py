"""
CaseTwin 2.0 - Multimodal Hybrid Retrieval, Adaptive Reranking & Differential Comparison.

Key upgrades over CaseTwin 1.0:
- Correctly reads nested AND flat CaseTwin payload schemas (fixing the 1.0 context-score bug).
- Exposes separate image, clinical, metadata, and feedback adjustment scores.
- Explains supporting AND conflicting evidence for every matched case.
- Applies bounded clinician feedback reranking with minimum-data safeguard (n >= 3).
- Builds structured differential finding comparisons without autonomous diagnosis.
- Transparently reports whether Qdrant/MedSigLIP or local hybrid fallback was used.
"""

from __future__ import annotations

import hashlib
import json
import math
import os
import re
import uuid
from typing import Any, Optional

import numpy as np
from PIL import Image

from db import get_conn, parse_json_col, utc_now_iso

MIN_FEEDBACK_FOR_RERANK = int(os.getenv("CASETWIN_MIN_FEEDBACK_COUNT", "3"))
MAX_FEEDBACK_ADJUSTMENT = 0.12  # Bounded so individual feedback never overrides medical evidence


# ── Local Fallback Visual Descriptor (labeled explicitly, NOT MedSigLIP!) ────

def compute_local_image_descriptor(image: Image.Image) -> list[float]:
    """
    Deterministic grayscale spatial/histogram visual descriptor (64-dim) used ONLY
    as an explicit local fallback when MEDSIGLIP_ENDPOINT / Qdrant are unavailable.
    Never represented as MedSigLIP or CLIP embeddings.
    """
    gray = image.convert("L").resize((64, 64))
    arr = np.asarray(gray, dtype=np.float32) / 255.0

    # 16-bin global intensity histogram
    hist, _ = np.histogram(arr, bins=16, range=(0.0, 1.0))
    hist = hist.astype(np.float32) / max(float(arr.size), 1.0)

    # 4x4 grid mean & std (32 dims)
    grid_means = []
    grid_stds = []
    for r in range(4):
        for c in range(4):
            patch = arr[r * 16:(r + 1) * 16, c * 16:(c + 1) * 16]
            grid_means.append(float(np.mean(patch)))
            grid_stds.append(float(np.std(patch)))

    # Edge energy in 4x4 grid (16 dims)
    gx = np.abs(np.diff(arr, axis=1, prepend=arr[:, :1]))
    gy = np.abs(np.diff(arr, axis=0, prepend=arr[:1, :]))
    grad = np.sqrt(gx * gx + gy * gy)
    edge_means = [
        float(np.mean(grad[r * 16:(r + 1) * 16, c * 16:(c + 1) * 16]))
        for r in range(4) for c in range(4)
    ]

    vec = np.concatenate([hist, np.array(grid_means), np.array(grid_stds), np.array(edge_means)])
    norm = float(np.linalg.norm(vec))
    if norm > 1e-8:
        vec = vec / norm
    return [float(x) for x in vec]


def _cosine(a: list[float], b: list[float]) -> float:
    if not a or not b or len(a) != len(b):
        return 0.0
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    if na == 0 or nb == 0:
        return 0.0
    return max(0.0, min(1.0, dot / (na * nb)))


# ── Unified Nested + Flat Payload Accessors ──────────────────────────────────

def _get_field(payload: dict[str, Any], *paths: tuple[str, ...], default: Any = None) -> Any:
    for path in paths:
        cur: Any = payload
        found = True
        for key in path:
            if isinstance(cur, dict) and key in cur and cur[key] not in (None, ""):
                cur = cur[key]
            else:
                found = False
                break
        if found:
            return cur
    return default


def _extract_case_features(payload: dict[str, Any]) -> dict[str, Any]:
    age_raw = _get_field(payload, ("patient", "age_years"), ("age_years",), ("age",))
    try:
        age = float(age_raw) if age_raw is not None else None
    except (ValueError, TypeError):
        age = None

    sex = str(_get_field(payload, ("patient", "sex"), ("sex",), ("gender",), default="") or "").lower().strip()
    diagnosis = str(
        _get_field(
            payload,
            ("assessment", "diagnosis_primary"),
            ("diagnosis",),
            ("provenance", "article_title"),
            default="",
        ) or ""
    ).strip()
    chief_complaint = str(_get_field(payload, ("presentation", "chief_complaint"), ("chief_complaint",), default="") or "")
    hpi = str(_get_field(payload, ("presentation", "hpi"), ("case_text",), default="") or "")
    summary_raw = _get_field(payload, ("summary", "one_liner"), ("summary",), default="")
    summary = summary_raw if isinstance(summary_raw, str) else ""
    view = str(_get_field(payload, ("study", "view_position"), ("view_position",), default="PA") or "").upper()
    modality = str(_get_field(payload, ("study", "modality"), ("modality",), default="CXR") or "").upper()
    comorbidities = _get_field(payload, ("patient", "comorbidities"), ("comorbidities",), default=[])
    if not isinstance(comorbidities, list):
        comorbidities = []

    findings_obj = _get_field(payload, ("findings",), default={}) or {}
    active_findings: set[str] = set()
    if isinstance(findings_obj, dict):
        lungs = findings_obj.get("lungs", {}) if isinstance(findings_obj.get("lungs"), dict) else {}
        pleura = findings_obj.get("pleura", {}) if isinstance(findings_obj.get("pleura"), dict) else {}
        cardio = findings_obj.get("cardiomediastinal", {}) if isinstance(findings_obj.get("cardiomediastinal"), dict) else {}
        if str(lungs.get("consolidation_present", "")).lower() == "yes":
            active_findings.add("consolidation")
        if str(lungs.get("edema_present", "")).lower() == "yes":
            active_findings.add("edema")
        if str(lungs.get("atelectasis_present", "")).lower() == "yes":
            active_findings.add("atelectasis")
        if str(pleura.get("effusion_present", "")).lower() == "yes":
            active_findings.add("pleural effusion")
        if str(pleura.get("pneumothorax_present", "")).lower() == "yes":
            active_findings.add("pneumothorax")
        if str(cardio.get("cardiomegaly", "")).lower() == "yes":
            active_findings.add("cardiomegaly")

    full_text = f"{diagnosis} {chief_complaint} {summary} {hpi} {' '.join(map(str, comorbidities))}".lower()
    for kw in ("consolidation", "edema", "atelectasis", "effusion", "pneumothorax", "cardiomegaly", "pneumonia", "tuberculosis", "nodule", "mass", "fibrosis"):
        if kw in full_text:
            active_findings.add("pleural effusion" if kw == "effusion" else kw)

    return {
        "age": age,
        "sex": sex,
        "diagnosis": diagnosis,
        "chief_complaint": chief_complaint,
        "hpi": hpi,
        "summary": summary,
        "view": view,
        "modality": modality,
        "comorbidities": [str(c).lower() for c in comorbidities],
        "findings": active_findings,
        "full_text": full_text,
    }


def _tokenize(text: str) -> set[str]:
    stop = {"with", "that", "this", "from", "have", "has", "been", "were", "patient", "year", "years", "chest", "xray", "image", "mild", "shows", "presented", "presenting"}
    return {w for w in re.findall(r"[a-zA-Z0-9]{3,}", (text or "").lower()) if w not in stop}


def compute_clinical_and_metadata_scores(
    case_payload: dict[str, Any],
    query_profile: Optional[dict[str, Any]],
) -> tuple[float, float, list[str], list[str]]:
    """
    Compare query_profile against a candidate historical case.
    Returns (clinical_score [0..1], metadata_score [0..1], supporting_evidence, conflicting_evidence).
    """
    if not query_profile:
        return 0.0, 0.0, [], []

    c = _extract_case_features(case_payload)
    q = _extract_case_features(query_profile)

    supporting: list[str] = []
    conflicting: list[str] = []

    # ── Clinical score (diagnosis + findings + symptoms + comorbidities + text overlap)
    clin = 0.0
    if q["diagnosis"] and c["diagnosis"]:
        qd, cd = q["diagnosis"].lower(), c["diagnosis"].lower()
        if qd == cd or qd in cd or cd in qd:
            clin += 0.35
            supporting.append(f"Primary suspected finding aligns: {c['diagnosis']}")
        else:
            q_dtok, c_dtok = _tokenize(qd), _tokenize(cd)
            if q_dtok and c_dtok:
                jacc = len(q_dtok & c_dtok) / len(q_dtok | c_dtok)
                if jacc >= 0.25:
                    clin += 0.2 * jacc
                    supporting.append(f"Partial diagnosis terminology overlap ({', '.join(sorted(q_dtok & c_dtok))})")
                else:
                    conflicting.append(f"Different primary label (query: {q['diagnosis']} vs twin: {c['diagnosis']})")

    if q["findings"] and c["findings"]:
        shared_f = sorted(q["findings"] & c["findings"])
        missing_f = sorted(q["findings"] - c["findings"])
        if shared_f:
            f_ratio = len(shared_f) / max(len(q["findings"]), 1)
            clin += min(0.30, 0.30 * f_ratio)
            supporting.append(f"Shared radiographic/clinical findings: {', '.join(shared_f)}")
        if missing_f:
            conflicting.append(f"Query findings not documented in twin: {', '.join(missing_f)}")
    elif q["findings"] and not c["findings"]:
        conflicting.append(f"Twin lacks documented structured findings for: {', '.join(sorted(q['findings']))}")

    if q["comorbidities"] and c["comorbidities"]:
        shared_c = sorted(set(q["comorbidities"]) & set(c["comorbidities"]))
        if shared_c:
            clin += min(0.15, 0.07 * len(shared_c))
            supporting.append(f"Shared comorbidities: {', '.join(shared_c)}")

    q_tokens = _tokenize(q["chief_complaint"] + " " + q["hpi"] + " " + q["summary"])
    c_tokens = _tokenize(c["chief_complaint"] + " " + c["hpi"] + " " + c["summary"])
    if q_tokens and c_tokens:
        overlap = len(q_tokens & c_tokens) / max(min(len(q_tokens), len(c_tokens)), 1)
        clin += min(0.20, overlap * 0.25)
        if overlap >= 0.25:
            common = sorted(q_tokens & c_tokens)[:5]
            supporting.append(f"Clinical narrative overlap: {', '.join(common)}")

    clinical_score = max(0.0, min(1.0, clin))

    # ── Metadata score (age, sex, modality, view position)
    meta = 0.0
    if q["sex"] and c["sex"]:
        if q["sex"][:1] == c["sex"][:1]:
            meta += 0.30
            supporting.append(f"Sex matches ({c['sex'].capitalize()})")
        else:
            conflicting.append(f"Sex mismatch (query: {q['sex']} vs twin: {c['sex']})")

    if q["age"] is not None and c["age"] is not None:
        diff = abs(q["age"] - c["age"])
        if diff <= 5:
            meta += 0.35
            supporting.append(f"Close age match ({int(q['age'])}y vs {int(c['age'])}y)")
        elif diff <= 12:
            meta += 0.20
            supporting.append(f"Similar age bracket ({int(q['age'])}y vs {int(c['age'])}y)")
        elif diff >= 25:
            conflicting.append(f"Large age difference ({int(q['age'])}y vs {int(c['age'])}y)")

    if q["modality"] and c["modality"] and q["modality"] == c["modality"]:
        meta += 0.15
    if q["view"] and c["view"]:
        if q["view"] == c["view"]:
            meta += 0.20
            supporting.append(f"Matching view position ({c['view']})")
        else:
            conflicting.append(f"Different view position (query: {q['view']} vs twin: {c['view']})")

    metadata_score = max(0.0, min(1.0, meta))
    return round(clinical_score, 4), round(metadata_score, 4), supporting, conflicting


# ── Clinician Feedback Lookup (Adaptive Reranking with Safeguards) ───────────

def get_feedback_stats_map() -> dict[str, dict[str, Any]]:
    conn = get_conn()
    rows = conn.execute(
        """
        SELECT matched_case_id,
               SUM(CASE WHEN rating = 1 THEN 1 ELSE 0 END) AS up_count,
               SUM(CASE WHEN rating = -1 THEN 1 ELSE 0 END) AS down_count,
               COUNT(*) AS total_count
        FROM case_feedback
        GROUP BY matched_case_id
        """
    ).fetchall()
    out: dict[str, dict[str, Any]] = {}
    for r in rows:
        up = int(r["up_count"] or 0)
        down = int(r["down_count"] or 0)
        total = int(r["total_count"] or 0)
        active = total >= MIN_FEEDBACK_FOR_RERANK
        # Smoothed Wilson-like adjustment capped tightly
        raw_ratio = (up - down) / (total + 2.0) if total > 0 else 0.0
        adjustment = round(max(-MAX_FEEDBACK_ADJUSTMENT, min(MAX_FEEDBACK_ADJUSTMENT, raw_ratio * MAX_FEEDBACK_ADJUSTMENT)), 4) if active else 0.0
        out[str(r["matched_case_id"])] = {
            "up": up,
            "down": down,
            "total": total,
            "active": active,
            "min_required": MIN_FEEDBACK_FOR_RERANK,
            "adjustment": adjustment,
        }
    return out


# ── Local Reference Corpus (Seeded once for offline testing & research demos) ─

_SEED_CASES = [
    ("case-pna-01", "Community-Acquired Pneumonia", 58, "male", "PA", "CXR", "Fever, productive cough, shortness of breath", "58-year-old male presenting with 4 days of productive cough, fever 38.9C, dyspnea, and right lower lobe consolidation on CXR.", {"lungs": {"consolidation_present": "yes"}, "pleura": {"effusion_present": "no"}, "cardiomediastinal": {"cardiomegaly": "no"}}, ["hypertension", "type 2 diabetes"], "favorable", "Improved after targeted antibiotic therapy", "Reference Literature Case (PMC)", "Chest", 2023, "REF-PNA-01"),
    ("case-pna-02", "Community-Acquired Pneumonia", 64, "female", "PA", "CXR", "Cough, fever, pleuritic chest pain", "64-year-old female with fever, malaise, and left lower zone consolidation consistent with bacterial pneumonia.", {"lungs": {"consolidation_present": "yes"}, "pleura": {"effusion_present": "yes"}, "cardiomediastinal": {"cardiomegaly": "no"}}, ["COPD"], "favorable", "Resolved with inpatient antibiotics and oxygen support", "Reference Literature Case (PMC)", "Thorax", 2022, "REF-PNA-02"),
    ("case-eff-01", "Pleural Effusion", 71, "male", "PA", "CXR", "Progressive dyspnea and orthopnea", "71-year-old male with blunting of right costophrenic angle and moderate right-sided pleural effusion.", {"lungs": {"consolidation_present": "no", "edema_present": "yes"}, "pleura": {"effusion_present": "yes"}, "cardiomediastinal": {"cardiomegaly": "yes"}}, ["heart failure", "hypertension"], "favorable", "Improved after diuresis and thoracentesis", "Reference Literature Case (PMC)", "Eur Respir J", 2023, "REF-EFF-01"),
    ("case-eff-02", "Pleural Effusion", 52, "female", "AP", "CXR", "Shortness of breath and dull chest pain", "52-year-old female presenting with left pleural effusion and mild compressive atelectasis.", {"lungs": {"atelectasis_present": "yes"}, "pleura": {"effusion_present": "yes"}, "cardiomediastinal": {"cardiomegaly": "no"}}, ["chronic kidney disease"], "favorable", "Stabilized following drainage and fluid management", "Reference Literature Case (PMC)", "Chest", 2021, "REF-EFF-02"),
    ("case-hf-01", "Congestive Heart Failure", 68, "male", "AP", "CXR", "Orthopnea, ankle swelling, dyspnea", "68-year-old male with marked cardiomegaly, bilateral pulmonary edema, and small bilateral pleural effusions.", {"lungs": {"edema_present": "yes"}, "pleura": {"effusion_present": "yes"}, "cardiomediastinal": {"cardiomegaly": "yes"}}, ["heart failure", "hypertension", "atrial fibrillation"], "favorable", "Responded to IV loop diuretics", "Reference Literature Case (PMC)", "Circulation", 2022, "REF-HF-01"),
    ("case-hf-02", "Pulmonary Edema", 74, "female", "AP", "CXR", "Acute dyspnea and hypoxia", "74-year-old female with diffuse perihilar interstitial edema and enlarged cardiac silhouette.", {"lungs": {"edema_present": "yes"}, "pleura": {"effusion_present": "no"}, "cardiomediastinal": {"cardiomegaly": "yes"}}, ["coronary artery disease", "type 2 diabetes"], "favorable", "Stabilized with NIPPV and diuresis", "Reference Literature Case (PMC)", "JACC", 2023, "REF-HF-02"),
    ("case-ptx-01", "Pneumothorax", 29, "male", "PA", "CXR", "Sudden sharp chest pain and dyspnea", "29-year-old male presenting with sudden right-sided pleuritic pain and apical visceral pleural line with absent lung markings.", {"lungs": {"atelectasis_present": "yes"}, "pleura": {"pneumothorax_present": "yes"}, "cardiomediastinal": {"cardiomegaly": "no"}}, [], "favorable", "Full lung re-expansion following observation and chest tube", "Reference Literature Case (PMC)", "Am J Respir Crit Care Med", 2022, "REF-PTX-01"),
    ("case-tb-01", "Pulmonary Tuberculosis", 41, "male", "PA", "CXR", "Chronic cough, night sweats, weight loss", "41-year-old male with 6 weeks of cough, evening fever, weight loss, and right upper lobe cavitary infiltrate.", {"lungs": {"consolidation_present": "yes"}, "pleura": {"effusion_present": "no"}, "cardiomediastinal": {"cardiomegaly": "no"}}, [], "favorable", "Initiated standard anti-tubercular therapy under DOTS", "Reference Literature Case (India Cohort)", "Indian J Tuberc", 2023, "REF-TB-01"),
    ("case-tb-02", "Pulmonary Tuberculosis", 36, "female", "PA", "CXR", "Persistent cough and low-grade fever", "36-year-old female with upper-zone patchy opacities and hilar lymphadenopathy consistent with pulmonary TB.", {"lungs": {"consolidation_present": "yes"}, "pleura": {"effusion_present": "yes"}, "cardiomediastinal": {"cardiomegaly": "no"}}, ["diabetes"], "favorable", "Improved clinically on ATT follow-up", "Reference Literature Case (India Cohort)", "Lung India", 2022, "REF-TB-02"),
    ("case-nod-01", "Pulmonary Nodule", 63, "male", "PA", "CXR", "Incidental finding, smoking history", "63-year-old male former smoker with solitary 1.8 cm peripheral nodule in left upper lobe without effusion.", {"lungs": {"consolidation_present": "no"}, "pleura": {"effusion_present": "no"}, "cardiomediastinal": {"cardiomegaly": "no"}}, ["COPD", "hypertension"], "unknown", "Referred for chest CT and multidisciplinary review", "Reference Literature Case (PMC)", "Radiology", 2023, "REF-NOD-01"),
    ("case-norm-01", "No Acute Cardiopulmonary Abnormality", 34, "female", "PA", "CXR", "Routine pre-employment screening", "34-year-old female with clear lung fields bilaterally, normal cardiomediastinal silhouette, and sharp costophrenic angles.", {"lungs": {"consolidation_present": "no", "edema_present": "no"}, "pleura": {"effusion_present": "no", "pneumothorax_present": "no"}, "cardiomediastinal": {"cardiomegaly": "no"}}, [], "favorable", "No acute intervention required", "Reference Literature Case (PMC)", "Radiology", 2023, "REF-NORM-01"),
    ("case-copd-01", "COPD Exacerbation", 67, "male", "PA", "CXR", "Worsening dyspnea, wheezing, cough", "67-year-old male with hyperinflated lungs, flattened diaphragms, and increased AP diameter without focal consolidation.", {"lungs": {"consolidation_present": "no"}, "pleura": {"effusion_present": "no"}, "cardiomediastinal": {"cardiomegaly": "no"}}, ["COPD", "hypertension"], "favorable", "Improved with bronchodilators and systemic steroids", "Reference Literature Case (PMC)", "Eur Respir J", 2022, "REF-COPD-01"),
]


_INDIAN_MALE_FIRST = [
    "Ramesh", "Suresh", "Venkatesh", "Prakash", "Srinivas", "Kiran", "Rajesh", "Mahesh",
    "Harish", "Nikhil", "Anil", "Pavan", "Karthik", "Sai", "Rohan", "Naveen", "Ajay",
    "Deepak", "Mohan", "Gopal", "Vikram", "Arjun", "Santosh", "Ashok", "Varun",
]
_INDIAN_FEMALE_FIRST = [
    "Lakshmi", "Ananya", "Padma", "Kavitha", "Swathi", "Sujatha", "Meena", "Divya",
    "Priya", "Bhavani", "Sandhya", "Radha", "Keerthi", "Deepika", "Nandini", "Sneha",
    "Revathi", "Sowmya", "Shravani", "Haritha", "Madhavi", "Rekha", "Geetha", "Aruna",
]
_INDIAN_LAST_NAMES = [
    "Reddy", "Rao", "Naidu", "Sharma", "Verma", "Nair", "Patel", "Kumar",
    "Goud", "Yadav", "Murthy", "Sastry", "Chowdary", "Varma", "Shetty", "Iyer",
    "Prasad", "Babu", "Gupta", "Raju", "Menon", "Chandra", "Kulkarni", "Joshi",
]

_CHEST_CASE_TEMPLATES = [
    ("Community-Acquired Pneumonia", "PA", "Fever, productive cough, dyspnea", "productive cough, high-grade fever, and focal lower-zone consolidation on chest X-ray", {"lungs": {"consolidation_present": "yes"}, "pleura": {"effusion_present": "no"}, "cardiomediastinal": {"cardiomegaly": "no"}}, ["hypertension", "type 2 diabetes"], "favorable", "Improved after targeted antibiotic therapy"),
    ("Community-Acquired Pneumonia", "PA", "Cough, chills, pleuritic chest pain", "acute cough with chills and patchy unilateral air-space opacity suggestive of bacterial pneumonia", {"lungs": {"consolidation_present": "yes"}, "pleura": {"effusion_present": "no"}, "cardiomediastinal": {"cardiomegaly": "no"}}, ["COPD"], "favorable", "Resolved with inpatient antibiotics and hydration"),
    ("Pleural Effusion", "PA", "Progressive shortness of breath and orthopnea", "blunting of costophrenic angle with moderate unilateral pleural effusion", {"lungs": {"edema_present": "yes"}, "pleura": {"effusion_present": "yes"}, "cardiomediastinal": {"cardiomegaly": "yes"}}, ["heart failure", "hypertension"], "favorable", "Improved following diuresis and thoracentesis"),
    ("Pleural Effusion", "AP", "Dull chest ache, mild dyspnea", "layering pleural fluid with mild adjacent compressive atelectasis", {"lungs": {"atelectasis_present": "yes"}, "pleura": {"effusion_present": "yes"}, "cardiomediastinal": {"cardiomegaly": "no"}}, ["chronic kidney disease"], "favorable", "Stabilized after fluid drainage and monitoring"),
    ("Pulmonary Tuberculosis", "PA", "Chronic cough, night sweats, weight loss", "6-week cough with evening low-grade fever and upper-lobe cavitary infiltrate", {"lungs": {"consolidation_present": "yes"}, "pleura": {"effusion_present": "no"}, "cardiomediastinal": {"cardiomegaly": "no"}}, [], "favorable", "Initiated standard anti-tubercular therapy with clinical improvement"),
    ("Pulmonary Tuberculosis", "PA", "Persistent cough, fatigue, low fever", "upper-zone patchy opacities and hilar fullness consistent with pulmonary TB", {"lungs": {"consolidation_present": "yes"}, "pleura": {"effusion_present": "yes"}, "cardiomediastinal": {"cardiomegaly": "no"}}, ["type 2 diabetes"], "favorable", "Responded on DOTS follow-up"),
    ("Congestive Heart Failure", "AP", "Orthopnea, bilateral leg swelling, dyspnea", "cardiomegaly with bilateral perihilar congestion and small pleural effusions", {"lungs": {"edema_present": "yes"}, "pleura": {"effusion_present": "yes"}, "cardiomediastinal": {"cardiomegaly": "yes"}}, ["heart failure", "hypertension", "atrial fibrillation"], "favorable", "Improved with IV loop diuretics"),
    ("Pulmonary Edema", "AP", "Acute hypoxia, frothy sputum, dyspnea", "diffuse perihilar bat-wing alveolar edema with enlarged cardiac silhouette", {"lungs": {"edema_present": "yes"}, "pleura": {"effusion_present": "no"}, "cardiomediastinal": {"cardiomegaly": "yes"}}, ["coronary artery disease", "type 2 diabetes"], "favorable", "Stabilized with non-invasive ventilation and diuresis"),
    ("Pneumothorax", "PA", "Sudden sharp chest pain and breathlessness", "visible visceral pleural line with absent peripheral lung markings", {"lungs": {"atelectasis_present": "yes"}, "pleura": {"pneumothorax_present": "yes"}, "cardiomediastinal": {"cardiomegaly": "no"}}, [], "favorable", "Full lung re-expansion after observation/chest tube"),
    ("COPD Exacerbation", "PA", "Worsening wheeze, dyspnea, chronic cough", "hyperinflated lung fields with flattened diaphragms and no focal consolidation", {"lungs": {"consolidation_present": "no"}, "pleura": {"effusion_present": "no"}, "cardiomediastinal": {"cardiomegaly": "no"}}, ["COPD", "hypertension"], "favorable", "Improved with bronchodilators and short-course steroids"),
    ("Pulmonary Nodule", "PA", "Incidental finding, former smoker", "solitary peripheral nodule in upper lobe without effusion or lymphadenopathy", {"lungs": {"consolidation_present": "no"}, "pleura": {"effusion_present": "no"}, "cardiomediastinal": {"cardiomegaly": "no"}}, ["COPD"], "unknown", "Referred for high-resolution chest CT and specialist review"),
    ("Atelectasis", "AP", "Mild dyspnea, post-operative cough", "linear band-like subsegmental opacity at lung base with minor volume loss", {"lungs": {"atelectasis_present": "yes"}, "pleura": {"effusion_present": "no"}, "cardiomediastinal": {"cardiomegaly": "no"}}, ["obesity"], "favorable", "Resolved with chest physiotherapy and incentive spirometry"),
    ("Bronchiectasis", "PA", "Recurrent productive cough, intermittent hemoptysis", "tram-track bronchial markings and lower-zone coarse opacities", {"lungs": {"consolidation_present": "yes"}, "pleura": {"effusion_present": "no"}, "cardiomediastinal": {"cardiomegaly": "no"}}, ["asthma"], "favorable", "Stabilized on airway clearance therapy and antibiotics"),
    ("Interstitial Lung Disease", "PA", "Dry cough, exertional dyspnea", "bilateral reticular interstitial markings predominantly in lower zones", {"lungs": {"consolidation_present": "no"}, "pleura": {"effusion_present": "no"}, "cardiomediastinal": {"cardiomegaly": "no"}}, ["hypertension"], "unknown", "Referred to pulmonology for PFT and HRCT evaluation"),
    ("No Acute Cardiopulmonary Abnormality", "PA", "Routine screening, mild non-specific chest discomfort", "clear lung fields bilaterally, normal cardiac silhouette, sharp costophrenic angles", {"lungs": {"consolidation_present": "no", "edema_present": "no"}, "pleura": {"effusion_present": "no", "pneumothorax_present": "no"}, "cardiomediastinal": {"cardiomegaly": "no"}}, [], "favorable", "No acute cardiopulmonary intervention required"),
]


def seed_reference_cases() -> None:
    """
    Seed 20 distinct synthetic/anonymized Indian chest reference cases for EACH hospital
    in the AP/Telangana directory (14 * 20 = 280 historical reference records).
    Clearly tagged as synthetic reference cases (NOT real patient PII).
    """
    from services.india_hospitals_service import seed_india_hospitals
    seed_india_hospitals()

    conn = get_conn()
    hospitals = conn.execute("SELECT id, name, state FROM hospitals ORDER BY name").fetchall()
    expected_min = max(len(hospitals) * 20, 20)
    current_count = conn.execute("SELECT COUNT(*) FROM medical_cases").fetchone()[0]
    if current_count >= expected_min:
        return

    now = utc_now_iso()
    rows_to_insert = []
    for h_idx, h in enumerate(hospitals):
        hid = h["id"]
        hname = h["name"]
        for c_idx in range(20):
            cid = f"ref-{hid}-c{c_idx + 1:02d}"
            tmpl = _CHEST_CASE_TEMPLATES[(h_idx * 3 + c_idx) % len(_CHEST_CASE_TEMPLATES)]
            diag, view, cc, hpi_core, findings, comorb, outcome, detail = tmpl

            is_male = ((h_idx + c_idx) % 2 == 0)
            sex = "male" if is_male else "female"
            first_pool = _INDIAN_MALE_FIRST if is_male else _INDIAN_FEMALE_FIRST
            first = first_pool[(h_idx * 7 + c_idx * 3) % len(first_pool)]
            last = _INDIAN_LAST_NAMES[(h_idx * 5 + c_idx * 11) % len(_INDIAN_LAST_NAMES)]
            patient_name = f"{first} {last}"

            age = 22 + ((h_idx * 13 + c_idx * 7) % 58)
            year = 2022 + ((h_idx + c_idx) % 5)
            hpi = f"{age}-year-old {sex} ({patient_name}) seen at {hname} presenting with {cc}; {hpi_core}."
            ref_code = f"REF-{hid.split('-')[-1].upper()}-{c_idx + 1:02d}"

            rows_to_insert.append((
                cid, patient_name, diag, age, sex, view, "CXR", cc, hpi,
                json.dumps(findings), json.dumps(comorb), outcome, detail,
                hname, "CaseTwin Hospital Reference Cohort (Synthetic)", year, ref_code,
                "Synthetic/anonymized historical reference case for matching demonstrations (not real patient PII).",
                now,
            ))

    conn.executemany(
        """
        INSERT OR IGNORE INTO medical_cases
        (id, patient_name, diagnosis, age_years, sex, view_position, modality, chief_complaint, hpi,
         findings_json, comorbidities_json, outcome, outcome_detail, facility, journal, year, pmc_id, source_note, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        rows_to_insert,
    )
    conn.commit()


def _synthetic_descriptor_from_case(case_dict: dict[str, Any]) -> list[float]:
    """
    Deterministic pseudo-descriptor strictly for local fallback when no image vectors
    are stored in Qdrant. Not a neural embedding!
    """
    h = hashlib.sha256(f"{case_dict.get('id')}|{case_dict.get('diagnosis')}".encode()).digest()
    rng = np.random.default_rng(int.from_bytes(h[:8], "big"))
    v = np.abs(rng.normal(0.5, 0.25, size=64)).astype(np.float32)
    v = v / max(float(np.linalg.norm(v)), 1e-8)
    return [float(x) for x in v]


def hybrid_search_local(
    image: Optional[Image.Image],
    profile_data: Optional[dict[str, Any]] = None,
    limit: int = 10,
    w_image: float = 0.45,
    w_clinical: float = 0.40,
    w_metadata: float = 0.15,
    use_feedback_rerank: bool = True,
) -> dict[str, Any]:
    """
    Run hybrid multimodal retrieval against the local SQLite reference corpus
    when Qdrant Cloud or MedSigLIP endpoint is not configured.
    """
    seed_reference_cases()
    conn = get_conn()
    rows = conn.execute("SELECT * FROM medical_cases").fetchall()
    feedback_map = get_feedback_stats_map() if use_feedback_rerank else {}

    query_vec = compute_local_image_descriptor(image) if image is not None else None
    total_w = max(w_image + w_clinical + w_metadata, 1e-6)
    wi, wc, wm = w_image / total_w, w_clinical / total_w, w_metadata / total_w

    if query_vec is None:
        # Text-only mode: redistribute image weight to clinical
        wc = wc + wi
        wi = 0.0

    scored: list[dict[str, Any]] = []
    for r in rows:
        d = dict(r)
        payload = {
            "id": d["id"],
            "patient": {
                "age_years": d["age_years"],
                "sex": d["sex"],
                "comorbidities": parse_json_col(d["comorbidities_json"], []),
            },
            "study": {"view_position": d["view_position"], "modality": d["modality"]},
            "presentation": {"chief_complaint": d["chief_complaint"], "hpi": d["hpi"]},
            "assessment": {"diagnosis_primary": d["diagnosis"]},
            "findings": parse_json_col(d["findings_json"], {}),
            "summary": {"one_liner": d["hpi"][:140]},
            "outcome": {"success": "yes" if d["outcome"] == "favorable" else "unknown", "detail": d["outcome_detail"]},
            "provenance": {
                "dataset_name": d["facility"],
                "journal": d["journal"],
                "year": d["year"],
                "pmc_id": d["pmc_id"],
            },
        }
        img_score = _cosine(query_vec, _synthetic_descriptor_from_case(d)) if query_vec else 0.0
        clin_score, meta_score, supporting, conflicting = compute_clinical_and_metadata_scores(payload, profile_data)

        base_hybrid = wi * img_score + wc * clin_score + wm * meta_score
        fb = feedback_map.get(d["id"], {"up": 0, "down": 0, "total": 0, "active": False, "min_required": MIN_FEEDBACK_FOR_RERANK, "adjustment": 0.0})
        fb_adj = fb["adjustment"] if use_feedback_rerank else 0.0
        final_score = max(0.0, min(1.0, base_hybrid + fb_adj))

        scored.append({
            "case_id": d["id"],
            "patient_name": d.get("patient_name") or "",
            "score": round(final_score * 100),
            "hybrid_score": round(final_score, 4),
            "image_score": round(img_score, 4),
            "clinical_score": round(clin_score, 4),
            "metadata_score": round(meta_score, 4),
            "feedback_adjustment": round(fb_adj, 4),
            "feedback_summary": fb,
            "supporting_evidence": supporting,
            "conflicting_evidence": conflicting,
            "diagnosis": d["diagnosis"],
            "summary": d["hpi"][:150] + ("…" if len(d["hpi"]) > 150 else ""),
            "facility": d["facility"],
            "outcome": "Favorable" if d["outcome"] == "favorable" else "Review Pending",
            "outcomeVariant": "success" if final_score >= 0.55 else ("warning" if final_score >= 0.35 else "neutral"),
            "image_url": "",
            "age": d["age_years"],
            "gender": d["sex"],
            "pmc_id": d["pmc_id"],
            "journal": d["journal"],
            "year": d["year"],
            "radiology_view": d["view_position"],
            "case_text": d["hpi"],
            "raw_payload": payload,
            "retrieval_mode": "local_hybrid_fallback",
        })

    scored.sort(key=lambda x: x["hybrid_score"], reverse=True)
    top = scored[:limit]
    differential = build_differential_comparison(top, profile_data)

    return {
        "matches": top,
        "count": len(top),
        "retrieval_mode": "local_hybrid_fallback",
        "mode_notice": (
            "Qdrant Cloud / MedSigLIP endpoint is not configured in this environment. "
            "Showing hybrid clinical + metadata + local fallback descriptor matching against the built-in reference corpus."
        ),
        "weights": {"image": round(wi, 3), "clinical": round(wc, 3), "metadata": round(wm, 3)},
        "feedback_rerank_enabled": use_feedback_rerank,
        "differential_comparison": differential,
    }


def enrich_qdrant_matches(
    raw_matches: list[dict[str, Any]],
    profile_data: Optional[dict[str, Any]] = None,
    w_image: float = 0.55,
    w_clinical: float = 0.30,
    w_metadata: float = 0.15,
    use_feedback_rerank: bool = True,
    limit: int = 10,
) -> dict[str, Any]:
    """Enrich live Qdrant vector results with clinical/metadata scores, evidence explanations & feedback reranking."""
    feedback_map = get_feedback_stats_map() if use_feedback_rerank else {}
    total_w = max(w_image + w_clinical + w_metadata, 1e-6)
    wi, wc, wm = w_image / total_w, w_clinical / total_w, w_metadata / total_w

    max_img = max((float(m.get("score", 0)) / 100.0 for m in raw_matches), default=1.0) or 1.0
    enriched: list[dict[str, Any]] = []
    for idx, m in enumerate(raw_matches):
        payload = m.get("raw_payload") or m
        cid = str(m.get("pmc_id") or payload.get("id") or f"qdrant-{idx}")
        img_score = max(0.0, min(1.0, (float(m.get("score", 0)) / 100.0) / max_img))
        clin_score, meta_score, supporting, conflicting = compute_clinical_and_metadata_scores(payload, profile_data)

        base_hybrid = wi * img_score + wc * clin_score + wm * meta_score
        fb = feedback_map.get(cid, {"up": 0, "down": 0, "total": 0, "active": False, "min_required": MIN_FEEDBACK_FOR_RERANK, "adjustment": 0.0})
        fb_adj = fb["adjustment"] if use_feedback_rerank else 0.0
        final_score = max(0.0, min(1.0, base_hybrid + fb_adj))

        enriched.append({
            **m,
            "case_id": cid,
            "score": round(final_score * 100),
            "hybrid_score": round(final_score, 4),
            "image_score": round(img_score, 4),
            "clinical_score": round(clin_score, 4),
            "metadata_score": round(meta_score, 4),
            "feedback_adjustment": round(fb_adj, 4),
            "feedback_summary": fb,
            "supporting_evidence": supporting,
            "conflicting_evidence": conflicting,
            "retrieval_mode": "qdrant_hybrid",
        })

    enriched.sort(key=lambda x: x["hybrid_score"], reverse=True)
    top = enriched[:limit]
    return {
        "matches": top,
        "count": len(top),
        "retrieval_mode": "qdrant_hybrid",
        "mode_notice": "Powered by live Qdrant MedSigLIP vector retrieval + clinical/metadata hybrid reranking.",
        "weights": {"image": round(wi, 3), "clinical": round(wc, 3), "metadata": round(wm, 3)},
        "feedback_rerank_enabled": use_feedback_rerank,
        "differential_comparison": build_differential_comparison(top, profile_data),
    }


def build_differential_comparison(
    matches: list[dict[str, Any]],
    query_profile: Optional[dict[str, Any]] = None,
) -> dict[str, Any]:
    """
    Aggregate possible findings across top retrieved twin cases with supporting/conflicting
    evidence and explicit uncertainty notes. Strictly decision support, NOT diagnosis.
    """
    grouped: dict[str, dict[str, Any]] = {}
    for m in matches[:10]:
        label = (m.get("diagnosis") or "Unspecified").strip()
        if label not in grouped:
            grouped[label] = {
                "finding": label,
                "supporting_case_count": 0,
                "max_hybrid_score": 0.0,
                "avg_hybrid_score": 0.0,
                "scores": [],
                "supporting_evidence": [],
                "conflicting_evidence": [],
            }
        g = grouped[label]
        g["supporting_case_count"] += 1
        s = float(m.get("hybrid_score", 0.0))
        g["scores"].append(s)
        g["max_hybrid_score"] = max(g["max_hybrid_score"], s)
        for ev in m.get("supporting_evidence", [])[:2]:
            if ev not in g["supporting_evidence"]:
                g["supporting_evidence"].append(ev)
        for cf in m.get("conflicting_evidence", [])[:2]:
            if cf not in g["conflicting_evidence"]:
                g["conflicting_evidence"].append(cf)

    items = []
    for g in grouped.values():
        avg_s = sum(g["scores"]) / max(len(g["scores"]), 1)
        if avg_s >= 0.65 and g["supporting_case_count"] >= 2:
            uncertainty = "moderate_similarity"
        elif avg_s >= 0.40:
            uncertainty = "high_uncertainty"
        else:
            uncertainty = "very_high_uncertainty"
        items.append({
            "finding": g["finding"],
            "supporting_case_count": g["supporting_case_count"],
            "avg_hybrid_score": round(avg_s, 4),
            "max_hybrid_score": round(g["max_hybrid_score"], 4),
            "uncertainty_level": uncertainty,
            "supporting_evidence": g["supporting_evidence"][:4],
            "conflicting_evidence": g["conflicting_evidence"][:4],
        })

    items.sort(key=lambda x: (x["avg_hybrid_score"], x["supporting_case_count"]), reverse=True)
    return {
        "candidates": items[:5],
        "query_has_clinical_profile": bool(query_profile),
        "disclaimer": (
            "Differential comparison reflects similarity to historical reference cases only. "
            "It is NOT an autonomous diagnosis or treatment recommendation and must be reviewed by a qualified clinician."
        ),
    }
