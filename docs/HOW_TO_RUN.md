# CaseTwin 2.0 — How to Run (Step-by-Step)

Copy-paste these commands in **Windows PowerShell** to run the entire project cleanly.

---

## Step 1: Start the Backend Server (Terminal 1)

```powershell
cd C:\Users\tejan\OneDrive\Desktop\casetwin\case-matchai-\backend
python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

Wait until you see: `Uvicorn running on http://127.0.0.1:8000`

Check backend health in browser:
- http://127.0.0.1:8000/health
- Swagger API Docs: http://127.0.0.1:8000/docs

---

## Step 2: Start the Frontend Server (Terminal 2)

Open a **new** PowerShell window:

```powershell
cd C:\Users\tejan\OneDrive\Desktop\casetwin\case-matchai-
npx vite --host 127.0.0.1 --port 5173
```

Open in your browser:
- **CaseTwin 2.0 Home:** http://127.0.0.1:5173/v2
- **Classic Engine (v1):** http://127.0.0.1:5173/

---

## Step 3: Demo Login Accounts (for `/settings-auth` & `/patients`)

| Role | Email | Password |
|---|---|---|
| **Admin** | `admin@casetwin.local` | `Admin@12345` |
| **Doctor** | `doctor@casetwin.local` | `Doctor@12345` |
| **Researcher** | `researcher@casetwin.local` | `Research@12345` |

---

## Step 4: Quick College Demo Flow (5 Minutes)

1. **Home (`/v2`)** — Show the clean dashboard, real DB KPIs, and 3-step workflow.
2. **Analyze X-Ray (`/hybrid`)** — Upload a chest X-ray (`.png`/`.jpg`) or DICOM (`.dcm`), show Quality Score, Hybrid Match scores (Image/Clinical/Metadata), Supporting vs Conflicting evidence, 👍/👎 feedback, and report download.
3. **India Hospitals (`/india-hospitals`)** — Filter Andhra Pradesh / Telangana, `PM-JAY` or `Aarogyasri`, click a marker on Leaflet map, calculate OSRM route, and create a Referral.
4. **Patient Voice (`/multilingual`)** — Select **Telugu / Hindi / Tamil**, generate simplified summary, click **Listen** for Text-to-Speech.
5. **Research Papers (`/research-rag`)** — Search live **Europe PMC / OpenAlex** papers with citations.
6. **Benchmarks (`/evaluation`)** — Click **Run Benchmark** to generate live Precision@5, Recall@5, MRR, and latency charts + download CSV.
7. **Patients & Audit (`/patients` & `/settings-auth`)** — Show encrypted patient timeline, consent toggles, and Admin-only Audit Log.

---

## Step 5: Run Automated Tests & Build

### Backend pytest
```powershell
cd C:\Users\tejan\OneDrive\Desktop\casetwin\case-matchai-\backend
python -m pytest tests/test_casetwin_v2.py -v
```

### Frontend production build check
```powershell
cd C:\Users\tejan\OneDrive\Desktop\casetwin\case-matchai-
npm run build
```

---

## Step 6: How to Stop the Servers

Press **`Ctrl + C`** in each PowerShell terminal window.

---

## First-Time Install (Only Needed on a New Laptop)

```powershell
# Backend packages
cd C:\Users\tejan\OneDrive\Desktop\casetwin\case-matchai-\backend
python -m pip install -r requirements.txt

# Frontend packages
cd C:\Users\tejan\OneDrive\Desktop\casetwin\case-matchai-
npm install
```
