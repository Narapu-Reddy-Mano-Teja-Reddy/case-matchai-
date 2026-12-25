# CaseTwin 2.0 — Deployment Environment Variables

> **Important:** Do **NOT** upload a PDF to Render or GitHub. Copy-paste these **Key = Value** pairs directly into the **Environment** tab of Render (Backend) and Vercel (Frontend).

---

## 1. Backend Environment Variables (Render)

### Required (Minimum to Run Live)
| Key | Value | Purpose |
|---|---|---|
| `ALLOWED_ORIGINS` | `https://YOUR-VERCEL-APP.vercel.app` | Allows your live frontend to call the backend API (use `*` temporarily during testing) |
| `ALLOW_DEMO_SEED` | `true` | Creates demo accounts (`admin@casetwin.local`, `doctor@casetwin.local`, `researcher@casetwin.local`) for college demo |

### Recommended Security Variables (for Real Production)
| Key | Value | Purpose |
|---|---|---|
| `CASETWIN_JWT_SECRET` | *(generate a 48+ char random string)* | Signs login JWT tokens |
| `CASETWIN_ENCRYPTION_KEY` | *(generate via Python Fernet.generate_key())* | Encrypts patient PII fields in SQLite |

Generate both quickly in PowerShell:
```powershell
python -c "import secrets; from cryptography.fernet import Fernet; print('CASETWIN_JWT_SECRET=' + secrets.token_urlsafe(48)); print('CASETWIN_ENCRYPTION_KEY=' + Fernet.generate_key().decode())"
```

### Optional Live AI / Cloud Integrations
| Key | Value | Behavior When Missing |
|---|---|---|
| `QDRANT_URL` | `https://your-cluster.qdrant.io` | Uses local SQLite reference corpus |
| `QDRANT_API_KEY` | `your_qdrant_api_key` | Uses local SQLite reference corpus |
| `COLLECTION_NAME` | `chest_xrays` | Default collection name |
| `HF_TOKEN` | `hf_...` | Needed for remote HF endpoints |
| `MEDSIGLIP_ENDPOINT` | `https://your-medsiglip-endpoint` | Uses local visual descriptor fallback |
| `MEDGEMMA_ENDPOINT` | `https://your-medgemma-endpoint` | Reports unavailability; never fabricates boxes |
| `GEMINI_API_KEY` | `AIza...` | Uses extractive summary / template glossary |
| `YDC_API_KEY` | `your_you_com_key` | v2 India hospital directory works offline |
| `LANGCHAIN_API_KEY` | `lsv2_...` | Tracing cleanly disabled |
| `LANGCHAIN_PROJECT` | `casetwin` | LangSmith project name |
| `CASETWIN_GRADCAM_WEIGHTS` | `/path/to/chexpert_densenet121.pt` | Honestly reports Grad-CAM unavailable |
| `CASETWIN_GRADCAM_ARCH` | `densenet121` | Target architecture (`densenet121` or `resnet50`) |
| `CASETWIN_MIN_FEEDBACK_COUNT` | `3` | Minimum clinician ratings before reranking activates |

---

## 2. Frontend Environment Variables (Vercel)

| Key | Value | Purpose |
|---|---|---|
| `VITE_API_URL` | `https://casetwin-backend.onrender.com` | Points React frontend to live FastAPI backend (**no trailing slash**) |

---

## 3. Quick Checklist
1. Render → `casetwin-backend` → **Settings** → **Root Directory** = **`backend`**.
2. Render → **Environment** → add `ALLOWED_ORIGINS` and `ALLOW_DEMO_SEED` (and optional keys if you have them).
3. Verify `https://casetwin-backend.onrender.com/health` returns JSON: `{"status":"ok","version":"2.0.0",...}`.
4. Vercel → Import `case-matchai-` → **Environment Variables** → add `VITE_API_URL` = `https://casetwin-backend.onrender.com`.
5. Deploy Vercel → copy your live Vercel URL → paste it back into Render `ALLOWED_ORIGINS`.
