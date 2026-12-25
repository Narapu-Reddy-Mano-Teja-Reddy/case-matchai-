# CaseTwin 2.0 — B.Tech Final-Year Project Documentation

**Project Title:** CaseTwin 2.0 — Intelligent Medical Case Matching, Explainable AI & Hospital Referral Platform  
**Tagline:** *Intelligent Medical Case Matching | Explainable AI | Better Clinical Connections.*  
**Repository:** https://github.com/Narapu-Reddy-Mano-Teja-Reddy/case-matchai-

---

## 1. Abstract

Medical clinicians frequently rely on visual pattern recognition and prior clinical experience when evaluating complex chest radiographs. However, isolated image classification models often fail to account for patient context, lack transparent reasoning, omit image quality verification, and offer limited connectivity to local healthcare referral pathways.

**CaseTwin 2.0** upgrades the original CaseTwin prototype into a modular, research-oriented healthcare decision-support platform. It combines **multimodal hybrid case retrieval** (visual descriptors/embeddings + clinical findings + demographics + clinician feedback reranking), an **automated X-ray quality assessment gate**, **DICOM (`.dcm`) processing with PII de-identification**, **reproducible IR evaluation benchmarking** (`Precision@5/10`, `Recall@5/10`, `MRR`, latency), **genuine PyTorch Grad-CAM integration with strict non-fabrication safeguards**, **live medical research RAG** (Europe PMC & OpenAlex), **longitudinal patient scan timelines**, **role-based access control (RBAC) with encrypted PII & audit logging**, **India-specific hospital & government scheme discovery** (Andhra Pradesh & Telangana — PM-JAY and Aarogyasri), and a **multilingual patient voice assistant** (English, Telugu, Hindi, Tamil).

All AI outputs are designed strictly as **clinician-reviewed decision support**, never autonomous medical diagnoses or prescriptions.

---

## 2. Problem Statement

Existing student/research medical imaging prototypes commonly suffer from:
1. **Single-modality retrieval** — relying solely on image similarity without incorporating symptoms, comorbidities, age, sex, or radiographic view position.
2. **Opaque predictions & fabricated explainability** — showing unvalidated or synthetic heatmaps/bounding boxes as if they were real clinical localization.
3. **Lack of evaluation rigor** — omitting reproducible retrieval metrics (`P@K`, `R@K`, `MRR`, latency).
4. **No image quality or DICOM workflow** — failing to reject blurry/blank radiographs or handle medical `.dcm` files securely.
5. **Missing healthcare security & privacy** — no RBAC, consent management, PII encryption, or audit trail.
6. **Disconnect from real-world Indian healthcare** — no integration with Ayushman Bharat PM-JAY, AP/Telangana Aarogyasri, or structured referral tracking.
7. **Language barriers** — medical reports remain difficult for non-English-speaking patients to understand.

---

## 3. Objectives

1. Build a **multimodal hybrid case retrieval engine** with separate image, clinical, metadata, and feedback scores plus supporting/conflicting evidence explanations.
2. Implement a **reproducible model evaluation dashboard** capable of benchmarking image-only vs clinical-only vs hybrid vs feedback-reranked retrieval, plus MedSigLIP vs CLIP when real embeddings are supplied.
3. Enforce **scientific honesty & safety**: no fabricated metrics, no fake Grad-CAM heatmaps, no fake hospital bed/doctor availability, and no autonomous diagnoses.
4. Support **DICOM (`.dcm`) ingestion**, windowing, normalization, and PII tag stripping alongside automated X-ray quality checks.
5. Implement **secure clinical workflows**: JWT auth, RBAC, Fernet PII encryption, pseudonymization, consent tracking, longitudinal timelines, second opinions, and audit logs.
6. Provide **India-focused hospital & scheme discovery** with Leaflet mapping, OSRM routing, and referral status tracking.
7. Deliver a **multilingual patient explanation assistant** in English, Telugu, Hindi, and Tamil with Text-to-Speech.

---

## 4. System Architecture

```mermaid
flowchart TB
    subgraph FE["Frontend — React 18 + TypeScript + Vite + Tailwind + Recharts + Leaflet"]
        UI1["/v2 Command Center"]
        UI2["/hybrid Retrieval, DICOM & Grad-CAM Lab"]
        UI3["/evaluation Benchmark & Feedback Center"]
        UI4["/patients Timeline & Consent"]
        UI5["/research-rag Literature RAG"]
        UI6["/india-hospitals Map & Referrals"]
        UI7["/multilingual EN/TE/HI/TA + TTS"]
        UI8["/settings-auth RBAC & Audit Logs"]
    end

    subgraph BE["Backend — FastAPI (Python 3.11)"]
        API["/api/v2/* Router + Preserved v1 Routes"]
        SEC["security.py (PBKDF2, JWT, Fernet, RBAC, Audit)"]
        QSVC["quality_service.py"]
        DSVC["dicom_service.py (pydicom)"]
        GSVC["gradcam_service.py (PyTorch Hook)"]
        RSVC["retrieval_service.py (Hybrid + Feedback)"]
        ESVC["evaluation_service.py (P@K, R@K, MRR)"]
        RAG["rag_service.py (Europe PMC / OpenAlex)"]
        HSVC["india_hospitals_service.py"]
        MSVC["multilingual_service.py"]
    end

    subgraph DATA["Storage & External APIs"]
        DB["SQLite (WAL) — casetwin.db"]
        FS["Secure UUID Storage (DICOM & Scans)"]
        EXT1["Optional: Qdrant Cloud + MedSigLIP / MedGemma / Gemini"]
        EXT2["Live Public APIs: Europe PMC, OpenAlex, OSRM"]
    end

    FE --> API
    API --> SEC
    API --> QSVC
    API --> DSVC
    API --> GSVC
    API --> RSVC
    API --> ESVC
    API --> RAG
    API --> HSVC
    API --> MSVC
    SEC --> DB
    DSVC --> FS
    RSVC --> DB
    RSVC --> EXT1
    RAG --> EXT2
    HSVC --> EXT2
```

---

## 5. Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, Zustand, React Router v6, Recharts, Leaflet / React-Leaflet, Lucide Icons, Web Speech API |
| **Backend** | Python 3.11, FastAPI, Uvicorn, Pydantic v2, httpx, NumPy, SciPy, Pillow, pydicom |
| **Security & Persistence** | SQLite (WAL mode), PBKDF2-HMAC-SHA256, PyJWT, Cryptography (Fernet) |
| **Optional Live AI / Cloud** | Qdrant Cloud, MedSigLIP-448, MedGemma, Gemini 2.5 Flash, CrewAI, LangSmith, PyTorch / torchvision |
| **External Public APIs** | Europe PMC, OpenAlex, OpenStreetMap, OSRM Routing |
| **Testing** | pytest, FastAPI TestClient, TypeScript (`tsc -b`), Vite Production Build |

---

## 6. Database Schema (`backend/casetwin.db`)

| Table | Purpose |
|---|---|
| `users` | Accounts with role (`admin`, `doctor`, `researcher`) and PBKDF2 password hashes |
| `audit_logs` | Append-only audit events (action, resource, user, role, IP, timestamp) |
| `patients` | Pseudonymized `patient_code`, Fernet-encrypted PII, demographics, consent status & scope |
| `patient_scans` | Longitudinal scan records, DICOM metadata JSON, quality report JSON, findings |
| `case_feedback` | Clinician 👍/👎 feedback with comments for bounded adaptive reranking |
| `case_comments` | Case collaboration comments and doctor-to-doctor second opinions |
| `referrals` | Hospital referral tracking lifecycle (`draft` to `completed`/`declined`) |
| `evaluation_runs` | Persisted benchmark experiments, IR metrics, per-query results, encoder status |
| `hospitals` | AP & Telangana hospitals with scheme tags, source links, and verification date |
| `medical_cases` | Local labeled reference corpus for fallback retrieval & leave-one-out benchmarks |
| `multilingual_summaries` | Generated simplified explanations linked to source text and language |

---

## 7. Key API Endpoints Summary

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/health` | Service version and live integration flags |
| `POST` | `/api/v2/auth/login` · `/register` · `/logout` | Authentication lifecycle |
| `GET` | `/api/v2/audit` | Admin-only immutable audit log |
| `GET` | `/api/v2/analytics/overview` | Real SQLite counts & integration status |
| `GET/POST` | `/api/v2/patients` | List/create pseudonymized encrypted patients |
| `PATCH` | `/api/v2/patients/{id}/consent` | Update consent status & scopes |
| `POST/GET` | `/api/v2/patients/{id}/scans` · `/timeline` | Upload scans (PNG/JPG/DICOM) & compare timeline |
| `POST` | `/api/v2/imaging/quality` | Technical X-ray quality assessment |
| `POST` | `/api/v2/imaging/dicom` | Parse `.dcm`, strip PII, window & convert to PNG |
| `POST` | `/api/v2/retrieval/hybrid` | Hybrid matching + evidence + differential |
| `POST` | `/api/v2/xai/gradcam` | Genuine PyTorch Grad-CAM (or honest unavailable) |
| `POST/GET` | `/api/v2/evaluation/run` · `/runs` | Run/list benchmarks & export CSV/JSON |
| `POST/GET` | `/api/v2/feedback` · `/analytics` | Submit/analyze clinician feedback |
| `GET/POST` | `/api/v2/cases/{id}/comments` | Case comments & second opinions |
| `GET/POST/PATCH` | `/api/v2/referrals` | Referral status lifecycle management |
| `POST` | `/api/v2/rag/search` | Live Europe PMC & OpenAlex research RAG |
| `GET` | `/api/v2/hospitals/india` · `/route` | AP/TS hospital filter & OSRM driving route |
| `POST` | `/api/v2/multilingual/explain` | EN/TE/HI/TA simplified report + glossary |
| `POST` | `/api/v2/reports/generate` | Downloadable clinician-reviewed text report |

---

## 8. Key Bug Fixes from CaseTwin 1.0

1. **Nested Schema Bug (`qdrant_service.py`):** Fixed context scoring that previously checked flat keys instead of nested `patient`/`assessment`/`findings` objects.
2. **Simulated Bounding Boxes (`main.py`):** Removed deterministic hash-based fake boxes from `/compare_insights`.
3. **DICOM Upload Rejection (`main.py`):** Enabled `.dcm`/`.dicom` ingestion via `pydicom` with PII stripping.
4. **Hardcoded LangSmith Tracing:** Guarded `LANGCHAIN_TRACING_V2` so it activates only when `LANGCHAIN_API_KEY` is provided.
5. **Unconfigured Startup Crashes:** Guarded optional `qdrant-client` imports and added honest local fallbacks.

---

## 9. Verification & Testing Results

| Check | Command | Result |
|---|---|---|
| Backend Unit & Integration Tests | `python -m pytest tests/test_casetwin_v2.py -v` | **8 passed, 0 failed** |
| Frontend TypeScript + Vite Build | `npm run build` | **Built cleanly (exit code 0)** |
| Live Backend Health Check | `GET http://127.0.0.1:8000/health` | `{"status":"ok","version":"2.0.0"}` |
| Live Frontend Check | `GET http://127.0.0.1:5173/v2` | **HTTP 200 OK** |

---

## 10. Limitations & Future Scope

- **Live Neural Encoders:** Benchmarking live `MedSigLIP-448` vs `CLIP` requires configuring `MEDSIGLIP_ENDPOINT` and installing `open-clip-torch` + `torch`, or uploading real precomputed embeddings.
- **Grad-CAM Weights:** Genuine clinical Grad-CAM requires loading a domain-trained chest X-ray PyTorch checkpoint (e.g., DenseNet-121 trained on CheXpert / NIH ChestX-ray14).
- **Live Hospital Data:** Real-time bed counts, doctor duty rosters, and live scheme empanelment must be confirmed through official government portals (`PM-JAY`, `AP Aarogyasri`, `Telangana Aarogyasri`) or hospital desks.
- **Future Work:** FHIR R4 server synchronization, ABDM/ABHA health ID integration, multi-center federated evaluation, and server-side neural TTS audio export.

---

## 11. Conclusion

CaseTwin 2.0 demonstrates how modern medical AI systems can unite **multimodal case retrieval**, **explainability honesty**, **DICOM privacy**, **reproducible evaluation**, **evidence-grounded research RAG**, **local Indian healthcare scheme awareness**, and **multilingual patient accessibility** inside a cohesive, tested, full-stack web platform.
