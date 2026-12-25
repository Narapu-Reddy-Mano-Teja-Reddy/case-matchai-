<div align="center">
  <img src="public/casetwin-logo.png" alt="CaseTwin 2.0 — Intelligent Medical Case Matching" width="460" />

  <h3>Intelligent Medical Case Matching | Explainable AI | Better Clinical Connections</h3>
  <p><em>A beginner-friendly, research-oriented medical AI platform that helps doctors compare chest X-rays with similar past cases, check research evidence, find suitable hospitals, and explain reports clearly to patients.</em></p>

  <p>
    <a href="https://case-matchai.vercel.app"><img src="https://img.shields.io/badge/Live%20Frontend-Vercel-000000?style=for-the-badge&logo=vercel" alt="Live Frontend" /></a>
    <a href="https://casetwin-backend.onrender.com/health"><img src="https://img.shields.io/badge/Live%20Backend-Render-46E3B7?style=for-the-badge&logo=render&logoColor=000" alt="Live Backend" /></a>
    <a href="https://casetwin-backend.onrender.com/docs"><img src="https://img.shields.io/badge/API%20Docs-Swagger-85EA2D?style=for-the-badge&logo=swagger&logoColor=000" alt="Swagger API Docs" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue?style=for-the-badge" alt="MIT License" /></a>
  </p>
</div>

> **Important Medical Disclaimer:** CaseTwin 2.0 is a **clinician-reviewed decision-support system** built for academic research and education. It does **NOT** give autonomous medical diagnoses or prescribe treatments. All clinical decisions must be made by a qualified doctor.

---

## Table of Contents

1. [What is CaseTwin 2.0? (Plain-English Overview)](#1-what-is-casetwin-20-plain-english-overview)
2. [Live Links & Demo Login Accounts](#2-live-links--demo-login-accounts)
3. [Who Is This For? (Use Cases)](#3-who-is-this-for-use-cases)
4. [Every Page Explained (Beginner Walkthrough)](#4-every-page-explained-beginner-walkthrough)
5. [How the System Works (Architecture Diagram)](#5-how-the-system-works-architecture-diagram)
6. [Core Technical Features](#6-core-technical-features)
7. [Honest AI & Safety Design](#7-honest-ai--safety-design)
8. [Project Folder Structure](#8-project-folder-structure)
9. [How to Run Locally (Step-by-Step)](#9-how-to-run-locally-step-by-step)
10. [How to Run Tests & Verify Everything](#10-how-to-run-tests--verify-everything)
11. [Deployment Guide (Render + Vercel)](#11-deployment-guide-render--vercel)
12. [Detailed Documentation Index (`docs/`)](#12-detailed-documentation-index-docs)
13. [Tech Stack](#13-tech-stack)
14. [License](#14-license)

---

## 1. What is CaseTwin 2.0? (Plain-English Overview)

Imagine a doctor in a small town or rural hospital looking at a patient's chest X-ray. They may want to ask:
- *"Is this X-ray clear enough to read, or is it blurry?"*
- *"Have doctors seen similar past cases with similar symptoms?"*
- *"What do published medical research papers say about this finding?"*
- *"Which nearby hospital accepts Ayushman Bharat PM-JAY or Aarogyasri?"*
- *"How can I explain this report to the patient in Telugu, Hindi, or Tamil?"*

**CaseTwin 2.0 puts all of those steps into one clean, easy-to-use web platform:**

```
1. Upload X-Ray / DICOM  →  2. Check Quality & Find Similar Cases  →  3. Check Research Papers
                                                                    →  4. Find Hospital & Create Referral
                                                                    →  5. Explain to Patient in Local Language
```

---

## 2. Live Links & Demo Login Accounts

| Service | URL | What It Is |
|---|---|---|
| **Live Web App (Vercel)** | https://case-matchai.vercel.app | Open this link to use CaseTwin 2.0 |
| **Live Backend Health (Render)** | https://casetwin-backend.onrender.com/health | Checks if the API server is running (`"status": "ok"`) |
| **Interactive API Docs (Swagger)** | https://casetwin-backend.onrender.com/docs | Test all backend API endpoints in your browser |
| **GitHub Repository** | https://github.com/Narapu-Reddy-Mano-Teja-Reddy/case-matchai- | Full source code & documentation |

> **Tip for First Load:** The backend runs on Render's free tier, so if nobody has opened it for 15 minutes, the first request may take **30–50 seconds** to wake up. Opening `/health` once before a demo warms it right up!

### Pre-Seeded Demo Accounts (Click `Sign In` in the bottom-left sidebar)

| Role | Email | Password | What This Role Can Do |
|---|---|---|---|
| **Doctor** | `doctor@casetwin.local` | `Doctor@12345` | Manage patients, consent, scans, comments & second opinions |
| **Admin** | `admin@casetwin.local` | `Admin@12345` | Everything a Doctor can do + view immutable security **Audit Logs** |
| **Researcher** | `researcher@casetwin.local` | `Research@12345` | View pseudonymized patient data & run IR evaluation benchmarks |

You can also create your own **Doctor** or **Researcher** account on the **Register** tab (`/settings-auth`). *(Self-registration as Admin is blocked for security.)*

---

## 3. Who Is This For? (Use Cases)

- **Doctors & Clinicians:** Compare new X-rays against similar historical cases, see supporting vs. conflicting evidence, record second opinions, and initiate hospital referrals.
- **Patients & Families:** Hear and read simplified explanations of complex medical terms in **English, Telugu, Hindi, or Tamil** while keeping the original doctor's report untouched.
- **Students & AI Researchers:** Run reproducible retrieval experiments (`Precision@5/10`, `Recall@5/10`, `MRR`, latency), export CSV/JSON reports, and inspect honest encoder availability.
- **Hospital / Platform Admins:** Track security events, login activity, patient consent updates, and DICOM uploads in the immutable Audit Log.

---

## 4. Every Page Explained (Beginner Walkthrough)

When you open https://case-matchai.vercel.app, the **left sidebar** organizes every feature into 3 clear groups:

### Clinical
| Sidebar Name | URL | Simple Explanation |
|---|---|---|
| **Home** | `/` or `/v2` | Welcome dashboard showing the 3-step workflow, real database counts (patients, reference cases, scans, referrals), quick tool cards, and live integration status. |
| **Analyze X-Ray** | `/hybrid` | **Main AI screen.** Upload a PNG/JPG X-ray or hospital `.dcm` DICOM file. Automatically checks image quality, strips personal info from DICOM, runs hybrid matching (Image + Clinical + Metadata sliders), shows Top 5/10 matches with supporting/conflicting evidence, lets doctors rate matches (👍/👎), compares differential findings, checks Grad-CAM availability, and downloads a summary report. |
| **Patients** | `/patients` | *(Login required.)* Register patients with encrypted personal details and pseudonymized IDs (`CT-XXXXXXXXXX`), manage consent (`granted` / `pending` / `revoked`), upload follow-up scans to a chronological **Timeline**, compare documented changes over time, and post **Comments / Second Opinions**. |

### Care & Research
| Sidebar Name | URL | Simple Explanation |
|---|---|---|
| **India Hospitals** | `/india-hospitals` | Search major **Andhra Pradesh & Telangana** government and private hospitals. Filter by **Ayushman Bharat PM-JAY**, **AP Aarogyasri**, and **Telangana Aarogyasri**. View markers on an interactive **Leaflet map**, calculate **OSRM driving routes**, open official verification portals, and track **Referrals** (`draft` → `submitted` → `accepted` → `completed`). |
| **Patient Voice** | `/multilingual` | Paste a clinical report and convert it into simple, calm language in **English**, **Telugu (తెలుగు)**, **Hindi (हिन्दी)**, or **Tamil (தமிழ்)**. Keeps the **Original Clinical Report** separate, explains hard medical words in a glossary, and includes **Listen / Pause / Resume / Stop** Text-to-Speech plus transcript download. |
| **Research Papers** | `/research-rag` | Searches **live Europe PMC & OpenAlex** medical paper databases (free, no API key needed). Shows clickable links, DOIs, PMIDs, citations, and clearly separates verbatim **Research Evidence** from the **AI / Extractive Summary**. |
| **Benchmarks** | `/evaluation` | Research dashboard! Click **Run Benchmark** to compute real leave-one-out metrics (**Precision@5, Recall@5, Precision@10, Recall@10, MRR, Latency**) with **Recharts** bar charts. Also lets you upload a labeled JSON dataset with real `medsiglip_embedding` and `clip_embedding` arrays, download **CSV/JSON**, and view **Doctor Feedback Analytics**. |

### Legacy & Account
| Sidebar Name | URL | Simple Explanation |
|---|---|---|
| **Classic Engine** | `/classic` | Preserves the original CaseTwin 1.0 workflow (Upload → Matches → Route → Memo + Clinical Copilot) without breaking any existing features. |
| **Sign In / Role Card** | `/settings-auth` | Login, Register, Logout, and (for **Admin** only) inspect the live immutable **Audit Log**. |

---

## 5. How the System Works (Architecture Diagram)

```mermaid
flowchart TB
    subgraph FE["Frontend — React 18 + TypeScript + Vite (Hosted on Vercel)"]
        UI1["Home (/)"]
        UI2["Analyze X-Ray (/hybrid)"]
        UI3["Patients & Timeline (/patients)"]
        UI4["India Hospitals & Referrals (/india-hospitals)"]
        UI5["Patient Voice EN/TE/HI/TA (/multilingual)"]
        UI6["Research Papers RAG (/research-rag)"]
        UI7["Benchmarks & Feedback (/evaluation)"]
        UI8["Auth & Audit Logs (/settings-auth)"]
    end

    subgraph BE["Backend — FastAPI + Python 3.11 (Hosted on Render Docker)"]
        API["REST API (/api/v2/* + v1 compatible routes)"]
        SEC["security.py — PBKDF2, JWT, Fernet, RBAC, Audit"]
        QUAL["quality_service.py — Blur, Contrast, Brightness, Orientation"]
        DCM["dicom_service.py — pydicom, Windowing, PII Stripping"]
        XAI["gradcam_service.py — PyTorch Grad-CAM Hook"]
        RET["retrieval_service.py — Hybrid Matching & Feedback Rerank"]
        EVAL["evaluation_service.py — P@5/10, R@5/10, MRR, Latency"]
        RAG["rag_service.py — Europe PMC & OpenAlex"]
        HOSP["india_hospitals_service.py — AP/TS + Schemes"]
        ML["multilingual_service.py — EN/TE/HI/TA Glossary"]
    end

    subgraph DATA["Data & External Services"]
        DB["SQLite (WAL Mode) — casetwin.db"]
        STORE["Secure UUID File Storage (DICOM & Scans)"]
        PUB["Live Public APIs: Europe PMC · OpenAlex · OpenStreetMap · OSRM"]
        OPT["Optional Cloud AI (.env): Qdrant · MedSigLIP · MedGemma · Gemini"]
    end

    FE -->|"HTTPS JSON / FormData"| API
    API --> SEC & QUAL & DCM & XAI & RET & EVAL & RAG & HOSP & ML
    SEC & RET & EVAL & HOSP & ML --> DB
    DCM --> STORE
    RAG & HOSP --> PUB
    RET -.-> OPT
```

---

## 6. Core Technical Features

- **Multimodal Hybrid Retrieval:** Combines visual similarity, structured clinical findings (`consolidation`, `edema`, `effusion`, `cardiomegaly`, `pneumothorax`, `atelectasis`), symptom/HPI overlap, comorbidities, age, sex, modality, and view position (`PA`/`AP`/`Lateral`).
- **Adaptive Feedback Safeguard:** Individual doctor thumbs-up/down ratings are never treated as absolute truth. Reranking adjusts scores only after **at least 3 ratings (`n >= 3`)** on a case, and the boost/penalty is capped at **`±0.12`**.
- **DICOM Privacy & Processing:** Reads `.dcm` / `.dicom` files (up to 50 MB), applies rescale slope/intercept, Window Center/Width, `MONOCHROME1` inversion, converts to PNG, and strips PII tags (`PatientName`, `PatientID`, `PatientBirthDate`, `PatientAddress`, `InstitutionName`, `ReferringPhysicianName`, etc.).
- **Automated X-Ray Quality Gate:** Flags or blocks blurry (Laplacian variance), blank, low-contrast, over/underexposed, low-resolution, color-annotated, or unusually oriented images before retrieval.
- **Reproducible Evaluation:** Calculates real leave-one-out IR metrics and exports downloadable CSV/JSON reports.
- **Security by Design:** PBKDF2-HMAC-SHA256 salted password hashes, JWT bearer tokens, Fernet symmetric encryption for patient PII, pseudonymized IDs, role-based API checks, and append-only audit logs.
- **Synthetic Demo Seeding:** When `ALLOW_DEMO_SEED=true`, the app boots with 3 clearly marked demo patients, 3 longitudinal scan entries, 5 feedback ratings, 3 referrals, 2 comments, and 1 auto-computed baseline benchmark so first-time visitors can explore immediately.

---

## 7. Honest AI & Safety Design

A core principle of CaseTwin 2.0 is **never fabricating medical data or AI results**:

| Situation | How CaseTwin 2.0 Handles It |
|---|---|
| External `QDRANT_URL` / `MEDSIGLIP_ENDPOINT` not configured | Clearly displays `local_hybrid_fallback` mode and matches against the built-in reference corpus. |
| PyTorch or domain-trained chest X-ray weights not installed | Reports `gradcam_available: false` with exact setup instructions — **never draws fake heatmaps**. |
| `MEDGEMMA_ENDPOINT` cannot return bounding boxes | Returns `localization_available: false` — **never draws random/hash boxes**. |
| Live `MedSigLIP` / `CLIP` encoders not present | Omits synthetic MedSigLIP/CLIP rows until real embeddings are uploaded or configured. |
| Hospital bed counts / live scheme empanelment | Never invents bed or doctor availability — links straight to official **PM-JAY** and **Aarogyasri** portals. |
| Translated patient summaries | Clearly separated from the original official clinical report. |

---

## 8. Project Folder Structure

```text
case-matchai-/
├── public/
│   ├── casetwin-logo.png          # Transparent horizontal logo
│   └── casetwin-icon.png          # Square icon mark / favicon
├── src/                           # React + TypeScript Frontend
│   ├── components/
│   │   └── AppShell.tsx           # Clean left-sidebar layout & dark mode toggle
│   ├── lib/
│   │   └── v2Api.ts               # Typed API client for /api/v2/*
│   ├── store/
│   │   └── authStore.ts           # Zustand auth & theme store
│   ├── pages/
│   │   ├── OverviewV2Page.tsx     # Home dashboard (/, /v2)
│   │   ├── HybridLabPage.tsx      # Analyze X-Ray, DICOM, Quality & Grad-CAM (/hybrid)
│   │   ├── PatientsTimelinePage.tsx # Encrypted patients, consent & timeline (/patients)
│   │   ├── IndiaHospitalsPage.tsx # AP/TS hospitals, schemes, map & referrals (/india-hospitals)
│   │   ├── MultilingualPage.tsx   # EN/TE/HI/TA summaries + TTS (/multilingual)
│   │   ├── MedicalRagPage.tsx     # Live Europe PMC & OpenAlex RAG (/research-rag)
│   │   ├── EvaluationPage.tsx     # Benchmarks, charts & feedback (/evaluation)
│   │   ├── AuthAuditPage.tsx      # Login, register & admin audit log (/settings-auth)
│   │   └── DashboardPage.tsx      # Preserved Classic CaseTwin 1.0 (/classic)
│   └── routes.tsx                 # App routing table
├── backend/                       # FastAPI + Python Backend
│   ├── main.py                    # App entry point, lifespan seeding & v1 routes
│   ├── db.py                      # SQLite schema & connection helper
│   ├── security.py                # Password hashing, JWT, Fernet PII encryption, RBAC, audit
│   ├── qdrant_service.py          # Qdrant integration (nested + flat schema fixed)
│   ├── embedding_service.py       # MedSigLIP / MedGemma HTTP inference client
│   ├── agents.py                  # CrewAI specialist lookup agents
│   ├── routers/
│   │   └── v2_router.py           # All /api/v2/* REST endpoints
│   ├── services/
│   │   ├── quality_service.py     # X-ray quality assessment
│   │   ├── dicom_service.py       # DICOM parsing, windowing & PII stripping
│   │   ├── gradcam_service.py     # Genuine PyTorch Grad-CAM hook
│   │   ├── retrieval_service.py   # Hybrid matching, evidence & differential
│   │   ├── evaluation_service.py  # P@5/10, R@5/10, MRR, latency & CSV export
│   │   ├── rag_service.py         # Europe PMC & OpenAlex live retrieval
│   │   ├── india_hospitals_service.py # AP/TS directory & scheme portals
│   │   ├── multilingual_service.py    # EN/TE/HI/TA templates & glossary
│   │   └── demo_seed_service.py   # Synthetic demo data seeder
│   ├── tests/
│   │   └── test_casetwin_v2.py    # Unit & integration test suite (pytest)
│   ├── Dockerfile                 # Backend container for Render / Cloud Run
│   └── requirements.txt           # Python dependencies
├── docs/                          # Complete college-submission documentation
├── Dockerfile                     # Frontend nginx container
├── vercel.json                    # Single-app Vite SPA config for Vercel
└── package.json                   # Frontend dependencies & scripts
```

---

## 9. How to Run Locally (Step-by-Step)

### Prerequisites
- **Python** 3.10+ (`python --version`)
- **Node.js** 18+ (`node -v`)
- **Git**

### Step 1 — Clone the repository
```powershell
git clone https://github.com/Narapu-Reddy-Mano-Teja-Reddy/case-matchai-.git
cd case-matchai-
```

### Step 2 — Start the Backend (Terminal 1)
```powershell
cd backend
python -m pip install -r requirements.txt
python -m uvicorn main:app --host 127.0.0.1 --port 8000
```
Open **http://127.0.0.1:8000/health** — you should see `{"status":"ok","version":"2.0.0",...}`.

### Step 3 — Start the Frontend (Terminal 2)
Open a **new terminal** inside `case-matchai-`:
```powershell
npm install
npx vite --host 127.0.0.1 --port 5173
```
Open **http://127.0.0.1:5173/** in your browser!

> All external AI API keys (`QDRANT_URL`, `MEDSIGLIP_ENDPOINT`, `MEDGEMMA_ENDPOINT`, `GEMINI_API_KEY`, etc.) are **100% optional**. The app runs completely out of the box using honest local fallbacks and live free public APIs (Europe PMC, OpenAlex, OpenStreetMap, OSRM). See [`docs/SETUP.md`](docs/SETUP.md) for optional `.env` variables.

---

## 10. How to Run Tests & Verify Everything

```powershell
# Backend unit & integration tests (8/8 passing)
cd backend
python -m pytest tests/test_casetwin_v2.py -v

# Frontend TypeScript check & production build
cd ..
npm run build
```

Tested modules:
- Health & live analytics overview
- Auth, JWT, RBAC & Admin-only audit logs
- X-ray quality assessment gate (sharp vs blank rejection)
- DICOM `.dcm` parsing, windowing & PII stripping
- Nested-schema hybrid retrieval & differential comparison
- Honest Grad-CAM unavailability reporting
- Leave-one-out IR evaluation & CSV export
- Patients, longitudinal timeline, feedback, referrals, India hospital filters & Telugu multilingual glossary

---

## 11. Deployment Guide (Render + Vercel)

- **Backend (Render):** Docker web service with **Root Directory = `backend`** → set `ALLOWED_ORIGINS=https://case-matchai.vercel.app` and `ALLOW_DEMO_SEED=true`.
- **Frontend (Vercel):** Uses [`vercel.json`](vercel.json) (Vite SPA) → set `VITE_API_URL=https://casetwin-backend.onrender.com`.
- Full env var reference: [`docs/DEPLOY_ENV.md`](docs/DEPLOY_ENV.md).

---

## 12. Detailed Documentation Index (`docs/`)

| File | Description |
|---|---|
| [`docs/HOW_TO_RUN.md`](docs/HOW_TO_RUN.md) | Copy-paste run commands & 5-minute college demo script |
| [`docs/FEATURES.md`](docs/FEATURES.md) | Complete specification of every CaseTwin 2.0 feature |
| [`docs/DOCUMENT.md`](docs/DOCUMENT.md) | Full B.Tech final-year project report (Abstract, Problem Statement, Objectives, Schema, Conclusion) |
| [`docs/PATIENT.md`](docs/PATIENT.md) | Patient privacy, encryption, consent, multilingual voice & India scheme guide |
| [`docs/SETUP.md`](docs/SETUP.md) | Detailed installation, `.env` variables & troubleshooting |
| [`docs/DEPLOY_ENV.md`](docs/DEPLOY_ENV.md) | Deployment environment variables for Render & Vercel |
| [`docs/LIVE_URLS.md`](docs/LIVE_URLS.md) | All live URLs, routes & official government portal links |
| [`docs/CASETWIN_2_0.md`](docs/CASETWIN_2_0.md) | CaseTwin 1.0 → 2.0 audit & implementation log |

---

## 13. Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, Zustand, React Router v6, Recharts, Leaflet / React-Leaflet, Lucide Icons, Web Speech API |
| **Backend** | Python 3.11, FastAPI, Uvicorn, Pydantic, httpx, NumPy, SciPy, Pillow, pydicom |
| **Security & DB** | SQLite (WAL mode), PBKDF2-HMAC-SHA256, PyJWT, Cryptography (Fernet) |
| **Public APIs** | Europe PMC, OpenAlex, OpenStreetMap, OSRM |
| **Optional AI/Cloud** | Qdrant Cloud, MedSigLIP-448, MedGemma, Gemini 2.5 Flash, CrewAI, LangSmith, PyTorch (Grad-CAM) |

---

## 14. License

Released under the [MIT License](LICENSE).
