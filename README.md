<div align="center">
  <img src="public/casetwin-logo.png" alt="CaseTwin 2.0 — Intelligent Medical Case Matching" width="460" />

  <h3>Intelligent Medical Case Matching | Explainable AI | Better Clinical Connections</h3>

  <p>
    <a href="https://case-matchai.vercel.app"><img src="https://img.shields.io/badge/Live%20Frontend-Vercel-000000?style=for-the-badge&logo=vercel" alt="Live Frontend" /></a>
    <a href="https://casetwin-backend.onrender.com/health"><img src="https://img.shields.io/badge/Live%20Backend-Render-46E3B7?style=for-the-badge&logo=render&logoColor=000" alt="Live Backend" /></a>
    <a href="https://casetwin-backend.onrender.com/docs"><img src="https://img.shields.io/badge/API%20Docs-Swagger-85EA2D?style=for-the-badge&logo=swagger&logoColor=000" alt="Swagger API Docs" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue?style=for-the-badge" alt="MIT License" /></a>
  </p>
</div>

> **Clinical Disclaimer:** CaseTwin 2.0 is a **clinician-reviewed decision-support platform** for research and educational use only. It does **not** perform autonomous diagnoses or prescribe treatments.

---

## Live Demo

| Service | Link |
|---|---|
| **Frontend (Vercel)** | https://case-matchai.vercel.app |
| **Backend Health (Render)** | https://casetwin-backend.onrender.com/health |
| **Interactive API Docs (Swagger)** | https://casetwin-backend.onrender.com/docs |

*(Free Render backend may take ~30–50 seconds to wake up on first request after inactivity.)*

### Demo Accounts
| Role | Email | Password |
|---|---|---|
| **Admin** | `admin@casetwin.local` | `Admin@12345` |
| **Doctor** | `doctor@casetwin.local` | `Doctor@12345` |
| **Researcher** | `researcher@casetwin.local` | `Research@12345` |

---

## Key Features (CaseTwin 2.0)

- **Multimodal Hybrid Case Retrieval (`/hybrid`)** — Combines chest X-ray similarity, clinical findings, symptoms, comorbidities, and metadata with separate scores, supporting/conflicting evidence, and Top 5/10 results.
- **DICOM Support & PII De-identification** — Parses `.dcm` files via `pydicom`, applies rescale/windowing, handles `MONOCHROME1`, strips identifying tags (`PatientName`, `PatientID`, etc.), and stores originals under UUID filenames.
- **X-Ray Quality Assessment Gate** — Detects blur (Laplacian variance), contrast, brightness/clipping, resolution, orientation, and chroma issues before retrieval.
- **Explainable AI (Grad-CAM)** — Genuine PyTorch Grad-CAM hook integration for compatible vision models; honestly reports unavailability rather than fabricating synthetic heatmaps.
- **Model Evaluation & Feedback Center (`/evaluation`)** — Reproducible leave-one-out benchmarks (`Precision@5/10`, `Recall@5/10`, `MRR`, latency), custom labeled JSON upload for MedSigLIP vs CLIP, CSV/JSON export, and clinician feedback reranking with `n >= 3` safeguard.
- **Differential Finding Comparison** — Aggregates candidate findings across matched twins with uncertainty indicators and conflicting evidence.
- **Medical Research RAG (`/research-rag`)** — Live **Europe PMC** & **OpenAlex** peer-reviewed literature retrieval, strictly separating verbatim research evidence from AI-generated/extractive summaries.
- **Longitudinal Patient Timeline (`/patients`)** — Pseudonymized patient codes, Fernet-encrypted PII, consent tracking, sequential scan comparisons, and doctor-to-doctor second opinions.
- **India-Specific Hospital Intelligence (`/india-hospitals`)** — Andhra Pradesh & Telangana government/private hospitals with **Ayushman Bharat PM-JAY**, **AP Aarogyasri**, and **Telangana Aarogyasri** filters, Leaflet maps, OSRM driving routes, official portal links, and referral status tracking.
- **Multilingual Patient Voice Assistant (`/multilingual`)** — Simplified patient-friendly summaries and terminology glossaries in **English**, **Telugu (తెలుగు)**, **Hindi (हिन्दी)**, and **Tamil (தமிழ்)** with Web Speech API Text-to-Speech.
- **RBAC Security & Audit Logs (`/settings-auth`)** — PBKDF2-HMAC-SHA256 password hashing, JWT authentication, role-based API access, and admin-only immutable audit logs.
- **Preserved Classic Engine (`/classic`)** — Original CaseTwin 1.0 workflow retained intact.

---

## Documentation (`docs/`)

| Document | Contents |
|---|---|
| [`docs/HOW_TO_RUN.md`](docs/HOW_TO_RUN.md) | Step-by-step PowerShell run guide & 5-minute demo flow |
| [`docs/FEATURES.md`](docs/FEATURES.md) | Complete CaseTwin 2.0 feature specification |
| [`docs/DOCUMENT.md`](docs/DOCUMENT.md) | Full B.Tech project report with Mermaid architecture diagram |
| [`docs/PATIENT.md`](docs/PATIENT.md) | Patient privacy, consent, timeline, multilingual & schemes guide |
| [`docs/SETUP.md`](docs/SETUP.md) | Detailed installation, `.env` variables & troubleshooting |
| [`docs/DEPLOY_ENV.md`](docs/DEPLOY_ENV.md) | Render & Vercel deployment environment variables |
| [`docs/LIVE_URLS.md`](docs/LIVE_URLS.md) | Live URLs, routes & official government scheme portals |
| [`docs/CASETWIN_2_0.md`](docs/CASETWIN_2_0.md) | Upgrade audit & implementation log |

---

## Quick Start (Local)

### Backend
```powershell
cd backend
python -m pip install -r requirements.txt
python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

### Frontend
```powershell
npm install
npx vite --host 127.0.0.1 --port 5173
```

### Verification
```powershell
# Backend tests (8/8 passing)
cd backend
python -m pytest tests/test_casetwin_v2.py -v

# Frontend TypeScript check & production build
cd ..
npm run build
```

---

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Zustand, Recharts, Leaflet, React Router v6, Web Speech API
- **Backend:** FastAPI, Python 3.11, SQLite (WAL), pydicom, NumPy, SciPy, Pillow, PyJWT, Cryptography (Fernet)
- **AI & Search Integrations (configurable via `.env`):** MedSigLIP-448, MedGemma, Qdrant Cloud, Gemini 2.5 Flash, CrewAI, LangSmith, PyTorch (Grad-CAM)
- **Public APIs:** Europe PMC, OpenAlex, OpenStreetMap, OSRM

---

## License

Released under the [MIT License](LICENSE).
