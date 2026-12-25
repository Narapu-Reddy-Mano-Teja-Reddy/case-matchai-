"""
CaseTwin 2.0 - Reproducible Model Evaluation & Research Benchmark Service.

Computes exact information retrieval metrics:
- Precision@5, Recall@5
- Precision@10, Recall@10
- Mean Reciprocal Rank (MRR)
- Retrieval latency (mean, p50, p95 in ms)

Honesty guarantee:
- NEVER fabricates MedSigLIP vs CLIP scores or fake benchmark numbers.
- If live MedSigLIP / open_clip weights are unavailable in this runtime, explicitly
  reports their availability status and evaluates only real runnable pipelines
  (e.g., Clinical-Only, Metadata-Only, Hybrid Local Corpus, or user-uploaded labeled
  embedding matrices).
"""

from __future__ import annotations

import csv
import io
import json
import os
import time
import uuid
from typing import Any, Optional

import numpy as np

from db import get_conn, parse_json_col, utc_now_iso
from services.retrieval_service import (
    _synthetic_descriptor_from_case,
    compute_clinical_and_metadata_scores,
    get_feedback_stats_map,
    seed_reference_cases,
)


def _check_encoder_availability() -> dict[str, Any]:
    medsiglip_configured = bool(os.getenv("MEDSIGLIP_ENDPOINT", "").strip())
    qdrant_configured = bool(os.getenv("QDRANT_URL", "").strip())
    try:
        import open_clip  # noqa: F401
        clip_available = True
    except ImportError:
        clip_available = False
    try:
        import torch  # noqa: F401
        torch_available = True
    except ImportError:
        torch_available = False

    return {
        "medsiglip_endpoint_configured": medsiglip_configured,
        "qdrant_configured": qdrant_configured,
        "open_clip_installed": clip_available,
        "torch_installed": torch_available,
        "live_medsiglip_vs_clip_ready": medsiglip_configured and clip_available,
        "note": (
            "Live MedSigLIP vs CLIP image-embedding comparison is ready."
            if (medsiglip_configured and clip_available)
            else "Live MedSigLIP/CLIP encoders are not both available in this local environment. "
                 "No synthetic MedSigLIP or CLIP metrics are fabricated. To run live encoder comparisons, "
                 "set MEDSIGLIP_ENDPOINT and install `open-clip-torch` + `torch`, or upload real precomputed embeddings."
        ),
    }


def _ir_metrics(ranked_ids: list[str], relevant_ids: set[str]) -> dict[str, float]:
    if not relevant_ids:
        return {"p5": 0.0, "r5": 0.0, "p10": 0.0, "r10": 0.0, "rr": 0.0}
    top5 = ranked_ids[:5]
    top10 = ranked_ids[:10]
    hits5 = sum(1 for cid in top5 if cid in relevant_ids)
    hits10 = sum(1 for cid in top10 if cid in relevant_ids)
    rr = 0.0
    for idx, cid in enumerate(ranked_ids, start=1):
        if cid in relevant_ids:
            rr = 1.0 / idx
            break
    return {
        "p5": hits5 / 5.0,
        "r5": hits5 / len(relevant_ids),
        "p10": hits10 / 10.0,
        "r10": hits10 / len(relevant_ids),
        "rr": rr,
    }


def _aggregate_metrics(per_query: list[dict[str, float]], latencies_ms: list[float]) -> dict[str, float]:
    n = max(len(per_query), 1)
    lat_arr = np.array(latencies_ms, dtype=np.float64) if latencies_ms else np.array([0.0])
    return {
        "precision_at_5": round(sum(q["p5"] for q in per_query) / n, 4),
        "recall_at_5": round(sum(q["r5"] for q in per_query) / n, 4),
        "precision_at_10": round(sum(q["p10"] for q in per_query) / n, 4),
        "recall_at_10": round(sum(q["r10"] for q in per_query) / n, 4),
        "mrr": round(sum(q["rr"] for q in per_query) / n, 4),
        "latency_mean_ms": round(float(np.mean(lat_arr)), 3),
        "latency_p50_ms": round(float(np.percentile(lat_arr, 50)), 3),
        "latency_p95_ms": round(float(np.percentile(lat_arr, 95)), 3),
    }


def _cosine_np(a: np.ndarray, b: np.ndarray) -> float:
    na = float(np.linalg.norm(a))
    nb = float(np.linalg.norm(b))
    if na == 0.0 or nb == 0.0:
        return 0.0
    return float(np.dot(a, b) / (na * nb))


def run_benchmark_evaluation(
    name: str = "CaseTwin Leave-One-Out Retrieval Benchmark",
    dataset_name: str = "local_reference_corpus",
    custom_dataset: Optional[dict[str, Any]] = None,
    w_image: float = 0.45,
    w_clinical: float = 0.40,
    w_metadata: float = 0.15,
    created_by: Optional[str] = None,
) -> dict[str, Any]:
    """
    Execute a reproducible leave-one-out retrieval evaluation on either:
    - The built-in labeled SQLite `medical_cases` reference corpus (evaluates real
      Image-Descriptor-Only vs Clinical-Only vs Hybrid vs Hybrid+Feedback pipelines), OR
    - A user-provided labeled dataset JSON with optional real `medsiglip_embedding` and
      `clip_embedding` vectors per item to compare MedSigLIP vs standard CLIP honestly!
    """
    encoder_status = _check_encoder_availability()

    if custom_dataset and isinstance(custom_dataset.get("cases"), list) and len(custom_dataset["cases"]) >= 2:
        corpus = custom_dataset["cases"]
        dataset_name = custom_dataset.get("dataset_name", dataset_name or "uploaded_labeled_dataset")
    else:
        seed_reference_cases()
        conn = get_conn()
        rows = conn.execute("SELECT * FROM medical_cases").fetchall()
        corpus = []
        for r in rows:
            d = dict(r)
            corpus.append({
                "id": d["id"],
                "label": d["diagnosis"],
                "patient": {
                    "age_years": d["age_years"],
                    "sex": d["sex"],
                    "comorbidities": parse_json_col(d["comorbidities_json"], []),
                },
                "study": {"view_position": d["view_position"], "modality": d["modality"]},
                "presentation": {"chief_complaint": d["chief_complaint"], "hpi": d["hpi"]},
                "assessment": {"diagnosis_primary": d["diagnosis"]},
                "findings": parse_json_col(d["findings_json"], {}),
                "visual_descriptor": _synthetic_descriptor_from_case(d),
            })

    # Determine which real query items have at least 1 other matching label in corpus
    label_counts: dict[str, int] = {}
    for item in corpus:
        lbl = str(item.get("label") or item.get("assessment", {}).get("diagnosis_primary") or "").strip().lower()
        label_counts[lbl] = label_counts.get(lbl, 0) + 1

    evaluable_queries = [
        item for item in corpus
        if label_counts.get(str(item.get("label") or item.get("assessment", {}).get("diagnosis_primary") or "").strip().lower(), 0) >= 2
    ]

    has_real_medsiglip = all(isinstance(c.get("medsiglip_embedding"), list) and len(c["medsiglip_embedding"]) > 0 for c in corpus)
    has_real_clip = all(isinstance(c.get("clip_embedding"), list) and len(c["clip_embedding"]) > 0 for c in corpus)

    feedback_map = get_feedback_stats_map()

    strategies: list[str] = ["baseline_descriptor_only", "clinical_only", "hybrid_multimodal", "hybrid_plus_feedback"]
    if has_real_medsiglip:
        strategies.append("medsiglip_image_only")
    if has_real_clip:
        strategies.append("clip_image_only")

    results_by_strategy: dict[str, dict[str, Any]] = {}
    per_query_records: list[dict[str, Any]] = []

    for strat in strategies:
        q_metrics: list[dict[str, float]] = []
        latencies: list[float] = []

        for query in evaluable_queries:
            q_id = str(query["id"])
            q_label = str(query.get("label") or query.get("assessment", {}).get("diagnosis_primary") or "").strip().lower()
            candidates = [c for c in corpus if str(c["id"]) != q_id]
            relevant = {
                str(c["id"]) for c in candidates
                if str(c.get("label") or c.get("assessment", {}).get("diagnosis_primary") or "").strip().lower() == q_label
            }

            t0 = time.perf_counter()
            scored_cands: list[tuple[str, float]] = []
            for cand in candidates:
                cid = str(cand["id"])
                if strat == "baseline_descriptor_only":
                    qv = np.array(query.get("visual_descriptor") or [], dtype=np.float32)
                    cv = np.array(cand.get("visual_descriptor") or [], dtype=np.float32)
                    s = _cosine_np(qv, cv) if qv.size and cv.size else 0.0
                elif strat == "medsiglip_image_only":
                    qv = np.array(query["medsiglip_embedding"], dtype=np.float32)
                    cv = np.array(cand["medsiglip_embedding"], dtype=np.float32)
                    s = _cosine_np(qv, cv)
                elif strat == "clip_image_only":
                    qv = np.array(query["clip_embedding"], dtype=np.float32)
                    cv = np.array(cand["clip_embedding"], dtype=np.float32)
                    s = _cosine_np(qv, cv)
                elif strat == "clinical_only":
                    clin, _, _, _ = compute_clinical_and_metadata_scores(cand, query)
                    s = clin
                elif strat in ("hybrid_multimodal", "hybrid_plus_feedback"):
                    clin, meta, _, _ = compute_clinical_and_metadata_scores(cand, query)
                    if has_real_medsiglip:
                        img_s = _cosine_np(np.array(query["medsiglip_embedding"]), np.array(cand["medsiglip_embedding"]))
                    else:
                        qv = np.array(query.get("visual_descriptor") or [], dtype=np.float32)
                        cv = np.array(cand.get("visual_descriptor") or [], dtype=np.float32)
                        img_s = _cosine_np(qv, cv) if qv.size and cv.size else 0.0
                    tot = max(w_image + w_clinical + w_metadata, 1e-6)
                    s = (w_image * img_s + w_clinical * clin + w_metadata * meta) / tot
                    if strat == "hybrid_plus_feedback":
                        s += feedback_map.get(cid, {}).get("adjustment", 0.0)
                else:
                    s = 0.0
                scored_cands.append((cid, s))

            scored_cands.sort(key=lambda x: x[1], reverse=True)
            latencies.append((time.perf_counter() - t0) * 1000.0)
            ranked_ids = [x[0] for x in scored_cands]
            m = _ir_metrics(ranked_ids, relevant)
            q_metrics.append(m)

            if strat == "hybrid_multimodal":
                per_query_records.append({
                    "query_id": q_id,
                    "label": q_label,
                    "relevant_count": len(relevant),
                    "top_3_ids": ranked_ids[:3],
                    **{k: round(v, 4) for k, v in m.items()},
                })

        agg = _aggregate_metrics(q_metrics, latencies)
        label_map = {
            "baseline_descriptor_only": "Image Baseline (Local Descriptor)" if not has_real_medsiglip else "Image-Only (Local Descriptor)",
            "medsiglip_image_only": "MedSigLIP (Real Embeddings)",
            "clip_image_only": "Standard CLIP (Real Embeddings)",
            "clinical_only": "Clinical Text & Findings Only",
            "hybrid_multimodal": "Hybrid Multimodal (Image + Clinical + Metadata)",
            "hybrid_plus_feedback": "Hybrid + Clinician Feedback Reranking",
        }
        results_by_strategy[strat] = {
            "display_name": label_map.get(strat, strat),
            "metrics": agg,
            "is_real_neural_embedding": strat in ("medsiglip_image_only", "clip_image_only"),
        }

    run_id = str(uuid.uuid4())
    now = utc_now_iso()
    config = {
        "weights": {"image": w_image, "clinical": w_clinical, "metadata": w_metadata},
        "has_real_medsiglip_embeddings": has_real_medsiglip,
        "has_real_clip_embeddings": has_real_clip,
        "evaluation_protocol": "leave_one_out_exact_label_match",
    }
    notes = (
        "Measured live on provided real MedSigLIP and CLIP embeddings."
        if (has_real_medsiglip and has_real_clip)
        else "Measured live on local labeled reference corpus. Live MedSigLIP vs CLIP neural embedding rows are "
             "omitted because real embeddings/encoders are not present — upload a labeled JSON with "
             "`medsiglip_embedding` and `clip_embedding` arrays to benchmark both models directly."
    )

    conn = get_conn()
    conn.execute(
        """
        INSERT INTO evaluation_runs
        (id, name, dataset_name, num_queries, num_corpus, encoder_status_json, metrics_json, per_query_json, config_json, notes, created_by, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            run_id,
            name,
            dataset_name,
            len(evaluable_queries),
            len(corpus),
            json.dumps(encoder_status),
            json.dumps(results_by_strategy),
            json.dumps(per_query_records),
            json.dumps(config),
            notes,
            created_by,
            now,
        ),
    )
    conn.commit()

    return {
        "id": run_id,
        "name": name,
        "dataset_name": dataset_name,
        "num_queries": len(evaluable_queries),
        "num_corpus": len(corpus),
        "encoder_status": encoder_status,
        "strategies": results_by_strategy,
        "per_query": per_query_records,
        "config": config,
        "notes": notes,
        "created_at": now,
    }


def list_evaluation_runs(limit: int = 20) -> list[dict[str, Any]]:
    conn = get_conn()
    rows = conn.execute(
        "SELECT * FROM evaluation_runs ORDER BY created_at DESC LIMIT ?",
        (limit,),
    ).fetchall()
    out = []
    for r in rows:
        d = dict(r)
        out.append({
            "id": d["id"],
            "name": d["name"],
            "dataset_name": d["dataset_name"],
            "num_queries": d["num_queries"],
            "num_corpus": d["num_corpus"],
            "encoder_status": parse_json_col(d["encoder_status_json"], {}),
            "strategies": parse_json_col(d["metrics_json"], {}),
            "per_query": parse_json_col(d["per_query_json"], []),
            "config": parse_json_col(d["config_json"], {}),
            "notes": d["notes"],
            "created_at": d["created_at"],
        })
    return out


def export_run_as_csv(run: dict[str, Any]) -> str:
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow([
        "run_id", "dataset", "strategy", "display_name", "real_neural_embedding",
        "precision_at_5", "recall_at_5", "precision_at_10", "recall_at_10",
        "mrr", "latency_mean_ms", "latency_p50_ms", "latency_p95_ms",
    ])
    for key, s in run.get("strategies", {}).items():
        m = s.get("metrics", {})
        writer.writerow([
            run.get("id"), run.get("dataset_name"), key, s.get("display_name"),
            s.get("is_real_neural_embedding", False),
            m.get("precision_at_5"), m.get("recall_at_5"),
            m.get("precision_at_10"), m.get("recall_at_10"),
            m.get("mrr"), m.get("latency_mean_ms"), m.get("latency_p50_ms"), m.get("latency_p95_ms"),
        ])
    return buf.getvalue()
