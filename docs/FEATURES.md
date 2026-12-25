# CaseTwin 2.0 — Complete Features Specification

**Project Title:** CaseTwin 2.0 — Intelligent Medical Case Matching & Hospital Referral Platform  
**Tagline:** *Intelligent Medical Case Matching | Explainable AI | Better Clinical Connections.*

> **Important Clinical Disclaimer:** CaseTwin 2.0 is a **clinician-reviewed decision support system**, not an autonomous diagnostic or prescribing tool. All outputs must be reviewed by a qualified medical professional.

---

## 1. Core AI & Medical Imaging Features

### A. Multimodal Hybrid Case Retrieval (`/hybrid`)
- Combines **chest X-ray image similarity**, **structured clinical findings**, **symptoms/HPI**, **comorbidities**, and **patient metadata** (age, sex, modality, view position).
- Supports configurable ranking weights (**Image / Clinical / Metadata**) via interactive sliders.
- Displays **Top 5 or Top 10** historical matches with separate score breakdowns:
  - `Hybrid Score (%)`
  - `Image Score (%)`
  - `Clinical Score (%)`
  - `Metadata Score (%)`
  - `Feedback Adjustment (%)`
- Explains **Supporting Evidence** (aligned findings, comorbidities, age/sex, view position) and **Conflicting Evidence** (label mismatch, missing findings, large age gap, view mismatch) for every match.
- Works with live **Qdrant Cloud + MedSigLIP-448** when configured, and transparently falls back to a local SQLite reference corpus when external keys are unavailable.

### B. Model Evaluation & Research Dashboard (`/evaluation`)
- Reproducible **leave-one-out information retrieval benchmarks**.
- Calculates and visualizes:
  - **Precision@5**, **Recall@5**
  - **Precision@10**, **Recall@10**
  - **MRR (Mean Reciprocal Rank)**
  - **Retrieval Latency** (`mean`, `p50`, `p95` in milliseconds)
- Interactive **Recharts** comparison charts and saved experiment history.
- Supports uploading a custom **labeled JSON dataset** containing real `medsiglip_embedding` and `clip_embedding` vectors to compare **MedSigLIP vs Standard CLIP** honestly.
- One-click **CSV and JSON** report downloads.
- **No fabrication guarantee:** Never displays fake MedSigLIP/CLIP scores when live encoders or real embeddings are absent.

### C. Explainable AI — Grad-CAM (`/hybrid` & `/api/v2/xai/gradcam`)
- Implements genuine **PyTorch Grad-CAM** forward/backward hook computation for compatible vision models (DenseNet-121 / ResNet-50).
- Supports side-by-side **Original / Heatmap / Overlay** display when a validated chest X-ray checkpoint (`CASETWIN_GRADCAM_WEIGHTS`) is configured.
- **No fake heatmaps:** Transparently reports unavailability, model limitations, and setup steps when PyTorch or domain-trained weights are missing.

### D. X-ray Quality Assessment Gate (`/api/v2/imaging/quality`)
- Automatically inspects uploaded X-rays before retrieval using NumPy and SciPy:
  - **Blur detection** (Laplacian variance)
  - **Contrast** (standard deviation & dynamic range `p99 - p1`)
  - **Brightness / exposure** and dark/bright clipping ratios
  - **Resolution & aspect ratio / orientation** check
  - **Chroma check** (flags heavily colored photos/screenshots)
- Assigns a quality score (`0–100`) and status: `PASS`, `WARNING`, or `REJECT` (with explicit clinician override option).

### E. Doctor Feedback & Adaptive Reranking (`/hybrid` & `/evaluation`)
- **Thumbs Up (👍) / Thumbs Down (👎)** feedback with optional clinician comments on matched cases.
- Stores feedback persistently in SQLite (`case_feedback`).
- **Safety safeguards:**
  - Adaptive reranking activates only after a minimum threshold (`n >= 3` ratings per case).
  - Adjustment is strictly bounded (`±0.12`) so individual feedback never overrides medical evidence.
- Live **Feedback Analytics Center** showing per-case ratings and active reranking status.

### F. Differential Finding Comparison (`/hybrid`)
- Aggregates top retrieved cases into possible findings with:
  - Supporting case count
  - Average and max hybrid score
  - Uncertainty level (`moderate_similarity`, `high_uncertainty`, `very_high_uncertainty`)
  - Consolidated supporting and conflicting evidence
- Includes clear non-diagnostic disclaimer.

### G. Medical Research RAG (`/research-rag`)
- Queries **live peer-reviewed public APIs**: **Europe PMC** and **OpenAlex**.
- Deduplicates papers by DOI/title, scores relevance, and returns clickable source links, DOIs, PMIDs, journals, years, and citation counts.
- Clearly separates **AI-Generated / Extractive Summary** from **Retrieved Research Evidence**.
- Uses **Gemini 2.5 Flash** when `GEMINI_API_KEY` is configured, or falls back to honest extractive abstract summaries.

---

## 2. DICOM Support (`/api/v2/imaging/dicom`)

- Upload and process `.dcm` / `.dicom` files (up to 50 MB) using **pydicom**.
- Extracts safe technical metadata (`Modality`, `ViewPosition`, `Rows`, `Columns`, `BitsStored`, `PhotometricInterpretation`, `WindowCenter`, `WindowWidth`, `RescaleSlope`, `RescaleIntercept`, `StudyDate`).
- **Privacy & PII protection:** Detects and strips patient-identifying tags (`PatientName`, `PatientID`, `PatientBirthDate`, `PatientAddress`, `InstitutionName`, `ReferringPhysicianName`, etc.) and generates a pseudonymized ID.
- Applies rescale slope/intercept, custom/tag **Window Center & Window Width**, `MONOCHROME1` inversion, and 8-bit PNG conversion.
- Stores original `.dcm` files securely under UUID filenames (prevents path traversal).

---

## 3. Healthcare Platform, Security & Collaboration

- **Authentication & RBAC (`/settings-auth`):**
  - Secure login, registration, and logout.
  - PBKDF2-HMAC-SHA256 password hashing with random salt.
  - JWT bearer tokens.
  - Roles: **Admin**, **Doctor**, **Researcher**.
- **Data Protection:**
  - Pseudonymized patient codes (`CT-XXXXXXXXXX`).
  - Fernet symmetric encryption for sensitive patient PII fields.
- **Immutable Audit Logs (`/api/v2/audit`):** Admin-only log tracking logins, patient creation, consent updates, scan/DICOM uploads, feedback, referrals, and evaluation runs.
- **Consent Management:** Track and update consent status (`granted`, `pending`, `revoked`) and scope.
- **Longitudinal Patient Timeline (`/patients`):** Sequential scan history, quality trends, and documented interval comparisons.
- **Collaboration & Second Opinions:** Case comments and second-opinion threads per patient/case.
- **Medical Report Generation:** Downloadable structured `.txt` clinical matching summary report with clinician sign-off block.

---

## 4. India-Specific Hospital Intelligence & Referrals (`/india-hospitals`)

- Focuses on **Andhra Pradesh** and **Telangana** major government and private hospitals (e.g., AIIMS Mangalagiri, KGH Visakhapatnam, GGH Vijayawada, GGH Guntur, SVIMS Tirupati, NIMS Hyderabad, Gandhi Hospital, Osmania General Hospital, MGM Warangal, Apollo, Yashoda, KIMS, CARE, Manipal).
- Scheme filtering:
  - **Ayushman Bharat PM-JAY** (`https://hospitals.pmjay.gov.in/`, Helpline `14555`)
  - **AP Aarogyasri / Dr. NTR Vaidya Seva** (`https://www.ysraarogyasri.ap.gov.in/`, Helpline `104`)
  - **Telangana Aarogyasri / Rajiv Aarogyasri** (`https://www.aarogyasri.telangana.gov.in/`, Helpline `104`)
- Interactive **Leaflet map**, optional browser-location distance sorting, and **OSRM driving route** visualization.
- Every record shows **source name**, **official source link**, **last-updated date**, and **verification notice** (never fabricates live bed availability or doctor duty rosters).
- Built-in **Referral Status Tracker** (`draft` → `submitted` → `under_review` → `accepted` → `scheduled` → `completed` / `declined`).

---

## 5. Multilingual Patient Voice Assistant (`/multilingual`)

- Generates simplified patient-friendly explanations in:
  - **English (`en-IN`)**
  - **Telugu — తెలుగు (`te-IN`)**
  - **Hindi — हिन्दी (`hi-IN`)**
  - **Tamil — தமிழ் (`ta-IN`)**
- Preserves the **Original Clinical Report** unchanged and clearly separated from the simplified translation.
- Includes a plain-language **Medical Terminology Glossary** (consolidation, pleural effusion, cardiomegaly, pneumothorax, edema, atelectasis, pneumonia, hypertension, dyspnea).
- Built-in **Text-to-Speech (Web Speech API)** with **Play / Pause / Resume / Stop** controls and downloadable transcript (`.txt`).

---

## 6. Preserved CaseTwin 1.0 Modules
- `/` — Classic Case Twin Engine
- `/doctor` — Doctor Review Queue
- `/patient-suite` — Healthcare Suite
- `/phr` — Personal Health Record & FHIR viewer
- `/about` — Project Overview
