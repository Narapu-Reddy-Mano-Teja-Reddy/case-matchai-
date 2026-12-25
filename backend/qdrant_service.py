"""
Qdrant search service.
Queries the chest_xrays collection and maps results to frontend MatchItem shape.
Payload fields match dataset_schema.json (new nested schema).
"""

import os
try:
    from qdrant_client import QdrantClient
except ImportError:
    QdrantClient = None
from dotenv import load_dotenv

load_dotenv()

QDRANT_URL = os.getenv("QDRANT_URL")
QDRANT_API_KEY = os.getenv("QDRANT_API_KEY")
COLLECTION_NAME = os.getenv("COLLECTION_NAME", "chest_xrays")

_client = None


def _get_client():
    global _client
    if QdrantClient is None:
        raise RuntimeError("qdrant-client is not installed. Run `pip install qdrant-client`.")
    if _client is None:
        _client = QdrantClient(url=QDRANT_URL, api_key=QDRANT_API_KEY)
        print(f"[QdrantService] Connected to {QDRANT_URL}")
    return _client


def _compute_context_score(payload: dict, profile: dict) -> float:
    """
    Fixed nested + flat schema hybrid context scoring (delegates to retrieval_service).
    """
    if not profile:
        return 0.0
    from services.retrieval_service import compute_clinical_and_metadata_scores
    clin, meta, _, _ = compute_clinical_and_metadata_scores(payload, profile)
    return round(clin * 0.7 + meta * 0.3, 4)


def search_similar(embedding: list[float], profile_data: dict = None, limit: int = 10) -> list[dict]:
    """
    Search Qdrant for similar chest X-rays.
    Returns a list of dicts shaped for the frontend MatchItem.
    
    Performs hybrid matching pulling visual candidates and re-ranking them 
    based on the profile_data context footprint.
    """
    client = _get_client()

    # Pull a wider set for re-ranking
    retrieve_limit = 30 if profile_data else limit
    results = client.query_points(
        collection_name=COLLECTION_NAME,
        query=embedding,
        limit=retrieve_limit,
    ).points

    scored_results = []
    max_visual_score = max((r.score for r in results), default=1.0) or 1.0

    for r in results:
        p = r.payload or {}
        
        # Base visual dimension
        visual_score = r.score / max_visual_score
        
        # Contextual dimension
        context_score = _compute_context_score(p, profile_data) if profile_data else 0.0
        
        # Hybrid Fusion: 70% visual, 30% context
        fused_score = (visual_score * 0.7) + (context_score * 0.3)
        
        scored_results.append({
            "fused_score": fused_score,
            "visual_score": r.score,
            "payload": p,
            "id": r.id
        })

    # Sort descending by fused score and take top limit
    scored_results.sort(key=lambda x: x["fused_score"], reverse=True)
    top_results = scored_results[:limit]

    matches = []
    for sr in top_results:
        p = sr["payload"]
        v_score = sr["visual_score"]

        # ── Diagnosis ────────────────────────────────────────────────────────
        # primary_suspected is stored as a list; fall back to caption or title
        assessment_diag = p.get("assessment", {}).get("diagnosis_primary", "")
        primary = assessment_diag or p.get("diagnosis", "") or p.get("provenance", {}).get("article_title", "Unknown")
        diagnosis = primary[:80] if primary else "Unknown"

        # ── Summary ──────────────────────────────────────────────────────────
        summary_obj = p.get("summary", {})
        summary_text = ""
        if isinstance(summary_obj, dict):
            summary_text = summary_obj.get("one_liner", "")
        elif isinstance(summary_obj, str):
            summary_text = summary_obj
            
        case_text = p.get("presentation", {}).get("hpi", p.get("case_text", ""))
        
        if not summary_text:
            summary_text = case_text[:120] + "…" if len(case_text) > 120 else case_text
        summary = summary_text or "No case summary available."

        # ── Outcome ──────────────────────────────────────────────────────────
        outcome_success = p.get("outcome", {}).get("success", "")  # "yes" / "no"
        if outcome_success == "yes":
            outcome_label = "Favorable"
            outcome_variant = "success"
        elif outcome_success == "no":
            outcome_label = "Unfavorable"
            outcome_variant = "neutral"
        else:
            outcome_label = p.get("study", {}).get("view_position", "Frontal").capitalize()
            outcome_variant = "warning" if v_score >= 0.6 else "neutral"

        # ── Score tier ───────────────────────────────────────────────────────
        if v_score >= 0.8:
            outcome_variant = "success"
        elif v_score >= 0.6:
            outcome_variant = "warning"

        matches.append({
            "score": round(v_score * 100),
            "diagnosis": diagnosis,
            "summary": summary,
            "facility": p.get("provenance", {}).get("dataset_name", p.get("hospital", "Unknown")),
            "outcome": outcome_label,
            "outcomeVariant": outcome_variant,
            "image_url": p.get("image_url", ""),
            "age": p.get("patient", {}).get("age_years"),
            "gender": p.get("patient", {}).get("sex"),
            "pmc_id": p.get("provenance", {}).get("pmc_id"),
            "article_title": p.get("provenance", {}).get("article_title"),
            "journal": p.get("provenance", {}).get("journal"),
            "year": p.get("provenance", {}).get("year"),
            "radiology_view": p.get("study", {}).get("view_position", "Frontal"),
            "case_text": p.get("presentation", {}).get("hpi", p.get("case_text", "")),
            "raw_payload": p,
        })

    return matches
