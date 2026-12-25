# CaseTwin 2.0 — Live URLs & Important Links

## Production Deployment URLs

| Service | URL | Notes |
|---|---|---|
| **Backend API (Render)** | https://casetwin-backend.onrender.com | FastAPI v2.0.0 running in Docker |
| **Backend Health Check** | https://casetwin-backend.onrender.com/health | Returns `{"status":"ok","version":"2.0.0",...}` |
| **Interactive API Docs (Swagger UI)** | https://casetwin-backend.onrender.com/docs | Test all `/api/v2/*` endpoints |
| **Backend Overview API** | https://casetwin-backend.onrender.com/api/v2/analytics/overview | Real SQLite counts & integration flags |
| **India Hospitals API** | https://casetwin-backend.onrender.com/api/v2/hospitals/india | AP & Telangana hospitals + schemes |
| **Frontend (Vercel)** | `https://<your-vercel-app>.vercel.app` | Replace with your deployed Vercel domain |
| **GitHub Repository** | https://github.com/Narapu-Reddy-Mano-Teja-Reddy/case-matchai- | `main` branch |

## Application Routes (Frontend)

| Route | Module |
|---|---|
| `/` or `/v2` | CaseTwin 2.0 Home (Clean Dashboard & 3-Step Workflow) |
| `/hybrid` | Analyze X-Ray (Hybrid Retrieval, DICOM, Quality Gate, Grad-CAM, Differential) |
| `/patients` | Longitudinal Patient Timeline, Consent & Second Opinions |
| `/india-hospitals` | AP & Telangana Hospitals, PM-JAY / Aarogyasri, Leaflet Map, OSRM & Referrals |
| `/multilingual` | Patient Voice Assistant (English, Telugu, Hindi, Tamil + TTS) |
| `/research-rag` | Medical Research RAG (Live Europe PMC & OpenAlex) |
| `/evaluation` | Model Evaluation Benchmarks (`P@5/10`, `R@5/10`, `MRR`, Latency) & Feedback |
| `/settings-auth` | Login / Register, RBAC & Admin Audit Logs |
| `/classic` | Preserved CaseTwin 1.0 Engine |

## Local Development URLs

| Service | URL |
|---|---|
| **Frontend (Vite)** | http://127.0.0.1:5173/ |
| **Backend (FastAPI)** | http://127.0.0.1:8000 |
| **Local Health Check** | http://127.0.0.1:8000/health |
| **Local Swagger UI** | http://127.0.0.1:8000/docs |

## Official Government Health Scheme Verification Portals (India)

| Scheme | Scope | Portal | Helpline |
|---|---|---|---|
| **Ayushman Bharat PM-JAY** | National | https://hospitals.pmjay.gov.in/ | `14555` |
| **AP Aarogyasri (Dr. NTR Vaidya Seva)** | Andhra Pradesh | https://www.ysraarogyasri.ap.gov.in/ | `104` |
| **Telangana Aarogyasri (Rajiv Aarogyasri)** | Telangana | https://www.aarogyasri.telangana.gov.in/ | `104` |

## Seeded Local / Demo Login Accounts (when `ALLOW_DEMO_SEED=true`)

| Role | Email | Password |
|---|---|---|
| **Admin** | `admin@casetwin.local` | `Admin@12345` |
| **Doctor** | `doctor@casetwin.local` | `Doctor@12345` |
| **Researcher** | `researcher@casetwin.local` | `Research@12345` |
