# CaseTwin 2.0 — Installation & Setup Guide

This guide explains how to install, configure, run, and test **CaseTwin 2.0** locally on **Windows (PowerShell)**, macOS, or Linux.

---

## 1. Prerequisites

| Requirement | Recommended Version |
|---|---|
| Python | 3.10 or 3.11+ |
| Node.js | 18+ or 22+ |
| npm | 9+ |
| Git | Latest |

Verify installed versions:
```powershell
python --version
node -v
npm -v
```

---

## 2. Clone the Repository

```powershell
git clone https://github.com/Narapu-Reddy-Mano-Teja-Reddy/case-matchai-.git
cd case-matchai-
```

---

## 3. Backend Setup (FastAPI + SQLite)

```powershell
cd backend
python -m pip install -r requirements.txt
```

### Start Backend Server
```powershell
python -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```

Verify backend is running:
- Health check: `http://127.0.0.1:8000/health`
- Interactive Swagger API docs: `http://127.0.0.1:8000/docs`

> On first startup, CaseTwin 2.0 automatically creates `backend/casetwin.db` (SQLite), initializes all tables, seeds the reference medical cases, seeds the Andhra Pradesh & Telangana hospital directory, and creates local dev login accounts (when `ALLOW_DEMO_SEED=true`).

---

## 4. Frontend Setup (React + TypeScript + Vite)

Open a **second terminal** in the project root (`case-matchai-`):

```powershell
npm install
npx vite --host 127.0.0.1 --port 5173
```

Open in your browser:
- **CaseTwin 2.0 Command Center:** `http://127.0.0.1:5173/v2`
- **Classic CaseTwin 1.0 Engine:** `http://127.0.0.1:5173/`

---

## 5. Default Seeded Local Dev Accounts

Use these accounts on **`http://127.0.0.1:5173/settings-auth`** for testing and college project demonstrations:

| Role | Email | Password | Permissions |
|---|---|---|---|
| **Admin** | `admin@casetwin.local` | `Admin@12345` | Full access including Audit Logs & User List |
| **Doctor** | `doctor@casetwin.local` | `Doctor@12345` | Patients, Consent, Scans, Comments, Second Opinions |
| **Researcher** | `researcher@casetwin.local` | `Research@12345` | Pseudonymized Patient Views, Evaluation Benchmarks |

> For production deployment, set `ALLOW_DEMO_SEED=false` in `backend/.env` and configure strong `CASETWIN_JWT_SECRET` and `CASETWIN_ENCRYPTION_KEY` values.

---

## 6. Optional Environment Variables (`backend/.env`)

CaseTwin 2.0 runs **out of the box** with zero paid API keys. To enable live external AI models or cloud vector search, create `backend/.env`:

```env
# Optional: Qdrant Cloud Vector Database
QDRANT_URL=https://your-cluster.qdrant.io
QDRANT_API_KEY=your_qdrant_api_key
COLLECTION_NAME=chest_xrays

# Optional: Hugging Face Endpoints
HF_TOKEN=your_hf_token
MEDSIGLIP_ENDPOINT=https://your-medsiglip-endpoint
MEDGEMMA_ENDPOINT=https://your-medgemma-endpoint

# Optional: Gemini API (for live RAG & Multilingual LLM synthesis)
GEMINI_API_KEY=your_gemini_api_key

# Optional: You.com Search API (for v1 hospital routing)
YDC_API_KEY=your_you_api_key

# Optional: LangSmith Observability
LANGCHAIN_API_KEY=your_langsmith_key
LANGCHAIN_PROJECT=casetwin

# Optional: Genuine PyTorch Grad-CAM checkpoint (requires torch + torchvision)
CASETWIN_GRADCAM_WEIGHTS=/path/to/chexpert_densenet121.pt
CASETWIN_GRADCAM_ARCH=densenet121

# Security
ALLOW_DEMO_SEED=true
CASETWIN_MIN_FEEDBACK_COUNT=3
ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

### Frontend Environment Variable (optional `.env` in root)
```env
VITE_API_URL=http://127.0.0.1:8000
```

---

## 7. Running Automated Tests & Production Build

### Backend Unit & Integration Tests (pytest)
```powershell
cd backend
python -m pytest tests/test_casetwin_v2.py -v
```

### Frontend TypeScript Check & Production Build
```powershell
npm run build
```

---

## 8. Troubleshooting

| Issue | Solution |
|---|---|
| Frontend shows "Backend connection issue" | Confirm `uvicorn` is running on `http://127.0.0.1:8000/health`. |
| `npm run dev -- --host 127.0.0.1` fails in PowerShell | Run `npx vite --host 127.0.0.1 --port 5173` directly. |
| Grad-CAM says "Unavailable" | Intentional honesty guard — install `torch` + `torchvision` and set `CASETWIN_GRADCAM_WEIGHTS` to a domain-trained chest X-ray checkpoint. |
| Audit Logs page says "Access Denied" | Sign in with the **Admin** role (`admin@casetwin.local`). |
| Telugu / Hindi / Tamil voice sounds robotic or silent | Browser Text-to-Speech depends on OS-installed language voice packs (Edge/Chrome on Windows support `te-IN`, `hi-IN`, `ta-IN`). |
