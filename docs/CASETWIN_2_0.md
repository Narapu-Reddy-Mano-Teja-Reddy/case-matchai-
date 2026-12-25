# CaseTwin 2.0 — Implementation Log & Setup Guide

**Tagline:** Intelligent Medical Case Matching | Explainable AI | Better Clinical Connections.

> **Safety Notice:** All AI outputs in CaseTwin 2.0 are clinician-reviewed decision support only — never autonomous diagnoses or treatment prescriptions.

## 1. Repository Audit Summary (CaseTwin 1.0 → 2.0)

| Area | CaseTwin 1.0 Status | CaseTwin 2.0 Upgrade |
|---|---|---|
| Nested Qdrant schema scoring | Bug: flat keys read instead of nested `patient/assessment/findings` | Fixed via `services/retrieval_service.py` supporting both nested & flat payloads |
| `/compare_insights` bounding boxes | Simulated deterministic hash-based boxes on failure | Removed fake boxes; honestly returns `localization_available: false` |
| `/search` file formats | Rejected `.dcm` DICOM files | Full `pydicom` support with PII tag stripping & windowing |
| Auth / RBAC / Audit / Consent | Missing | PBKDF2-HMAC-SHA256 auth, JWT, `admin`/`doctor`/`researcher` RBAC, Fernet PII encryption, immutable SQLite audit logs |
| Hybrid Retrieval & Feedback | Visual-only score displayed | Separate Image / Clinical / Metadata / Feedback scores, supporting & conflicting evidence, `n >= 3` bounded feedback safeguard |
| Evaluation Dashboard | Missing | Leave-one-out IR benchmarks (P@5, R@5, P@10, R@10, MRR, latency), custom labeled dataset upload, CSV/JSON export |
| Grad-CAM Explainability | Missing | Genuine PyTorch Grad-CAM hook (`CASETWIN_GRADCAM_WEIGHTS`); never fabricates heatmaps when unavailable |
| X-ray Quality Assessment | Missing | Blur (Laplacian variance), contrast, brightness, clipping, resolution, orientation & chroma gate |
| Longitudinal Timeline | Missing | Encrypted patient records, sequential scan uploads, interval change comparison, comments & second opinions |
| Medical Research RAG | Missing | Live **Europe PMC** & **OpenAlex** API retrieval; separates research evidence from AI-generated summaries |
| India Hospital Intelligence | US-oriented You.com search | Curated AP & Telangana directory with PM-JAY, AP Aarogyasri, TS Aarogyasri filters, official portal links, Leaflet map, OSRM routing & referral tracker |
| Multilingual Voice Assistant | Missing | English, Telugu, Hindi & Tamil simplified reports, medical glossary, Web Speech API TTS (Play/Pause/Stop) & transcript download |

## 2. Architecture

### Backend (`backend/`)
- `db.py` — SQLite (WAL mode) schema for users, audit_logs, patients, patient_scans, case_feedback, case_comments, referrals, evaluation_runs, hospitals, medical_cases, multilingual_summaries.
- `security.py` — Password hashing, JWT tokens, Fernet PII encryption, pseudonymization, RBAC dependencies, audit logging.
- `services/quality_service.py` — Objective X-ray quality checks (NumPy + SciPy).
- `services/dicom_service.py` — DICOM parsing, rescale/windowing, MONOCHROME1 inversion, PII tag stripping (`pydicom`).
- `services/gradcam_service.py` — Genuine PyTorch Grad-CAM with honest unavailability fallback.
- `services/retrieval_service.py` — Hybrid retrieval, evidence explanations, feedback reranking, differential comparison.
- `services/evaluation_service.py` — Reproducible benchmarks & CSV/JSON export.
- `services/rag_service.py` — Live Europe PMC & OpenAlex retrieval.
- `services/india_hospitals_service.py` — AP/Telangana hospitals & official scheme portals.
- `services/multilingual_service.py` — EN/TE/HI/TA patient-friendly explanations & glossary.
- `routers/v2_router.py` — All `/api/v2/*` routes.
- `main.py` — Preserves all v1 routes (`/health`, `/search`, `/compare_insights`, `/search_hospitals`, `/chat_twin`, `/enhance_profile`, `/explain_selection`, `/extract`, `/analyze_hospital_page`) and mounts `v2_router`.

### Frontend (`src/`)
- `/v2` — `OverviewV2Page.tsx` (Command center & real DB KPIs)
- `/hybrid` — `HybridLabPage.tsx` (Upload, DICOM, quality gate, hybrid search, feedback, differential, Grad-CAM, report download)
- `/evaluation` — `EvaluationPage.tsx` (Benchmark charts, custom JSON upload, CSV/JSON export, feedback analytics)
- `/patients` — `PatientsTimelinePage.tsx` (Encrypted patients, consent, scan timeline, second opinions)
- `/research-rag` — `MedicalRagPage.tsx` (Live literature RAG)
- `/india-hospitals` — `IndiaHospitalsPage.tsx` (AP/TS hospitals, schemes, Leaflet map, OSRM routing, referral tracker)
- `/multilingual` — `MultilingualPage.tsx` (EN/TE/HI/TA + TTS)
- `/settings-auth` — `AuthAuditPage.tsx` (Login/Register, RBAC, Admin audit logs)
- Existing v1 routes preserved: `/`, `/doctor`, `/patient-suite`, `/phr`, `/about`.

## 3. Running Locally

### Backend
```powershell
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### Frontend
```powershell
npm install
npm run dev
```

Open `http://localhost:5173/v2` for the CaseTwin 2.0 Command Center.

### Seeded Local Dev Accounts (when `ALLOW_DEMO_SEED=true`, default)
- **Admin:** `admin@casetwin.local` / `Admin@12345`
- **Doctor:** `doctor@casetwin.local` / `Doctor@12345`
- **Researcher:** `researcher@casetwin.local` / `Research@12345`

## 4. Environment Variables (Optional Live External Integrations)
| Variable | Purpose | Behavior When Unset |
|---|---|---|
| `QDRANT_URL`, `QDRANT_API_KEY` | Qdrant Cloud vector DB | Falls back transparently to local SQLite reference corpus |
| `MEDSIGLIP_ENDPOINT`, `HF_TOKEN` | MedSigLIP-448 inference endpoint | Falls back to local visual descriptor (never claimed as MedSigLIP) |
| `MEDGEMMA_ENDPOINT` | MedGemma VLM endpoint | Reports unavailability; never generates fake bounding boxes |
| `GEMINI_API_KEY` | Gemini synthesis for RAG & multilingual | Uses extractive summary / structured EN-TE-HI-TA glossary templates |
| `YDC_API_KEY` | You.com Search API for v1 hospital routing | v2 India hospital directory works offline with official links |
| `CASETWIN_GRADCAM_WEIGHTS` | Path to fine-tuned PyTorch CXR checkpoint (`.pt`) | Honest `gradcam_available: false` with setup instructions |
| `CASETWIN_JWT_SECRET`, `CASETWIN_ENCRYPTION_KEY` | Prod secrets | Auto-generated locally in `.casetwin_local_secrets.json` |
| `LANGCHAIN_API_KEY` | LangSmith tracing | Tracing disabled cleanly |

## 5. Verification Tests
```powershell
cd backend
python -m pytest tests/test_casetwin_v2.py -v
```
Frontend build:
```powershell
npm run build
```
