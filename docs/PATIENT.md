# CaseTwin 2.0 — Patient Module, Privacy & Multilingual Guide

This document explains every **patient-facing, privacy, consent, longitudinal tracking, hospital referral, and multilingual communication** feature inside CaseTwin 2.0.

> **Important Note for Patients:** CaseTwin 2.0 helps doctors review similar past medical cases and helps you understand your report in simpler language. It **cannot** diagnose diseases or prescribe medicines on its own. Always follow your qualified doctor's advice.

---

## 1. Patient Privacy, Encryption & Consent

CaseTwin 2.0 protects patient information using defense-in-depth safeguards:

1. **Pseudonymization:** Every registered patient receives a non-identifying code (e.g., `CT-4A91F82C10`). Researchers only see the pseudonymized code, never the patient's real name or phone number.
2. **PII Encryption at Rest:** Sensitive fields (`full_name`, `external_id`, `phone`) are encrypted with **Fernet symmetric encryption** before saving to SQLite.
3. **DICOM De-identification:** When a `.dcm` X-ray is uploaded, CaseTwin automatically detects and strips identifying tags (`PatientName`, `PatientID`, `PatientBirthDate`, `PatientAddress`, `InstitutionName`, `ReferringPhysicianName`, `AccessionNumber`, etc.).
4. **Secure File Storage:** Uploaded images and original DICOM files are saved under random UUID filenames (never original patient filenames).
5. **Consent Management:** Doctors and Admins record and update each patient's consent status:
   - `granted` — active consent (e.g., `clinical_review`, `case_matching`)
   - `pending` — awaiting explicit consent
   - `revoked` — consent withdrawn
6. **Role-Based Access Control (RBAC):** Only authorized `doctor` and `admin` roles can create patients, update consent, or view decrypted display names. All sensitive actions are recorded in the immutable **Audit Log**.

---

## 2. Longitudinal Patient Scan Timeline (`/patients`)

Patients often require follow-up X-rays over weeks or months. CaseTwin 2.0 tracks:
- **Chronological scan gallery** (supporting PNG, JPG, WEBP, and DICOM `.dcm`).
- **Automated quality score** for every uploaded scan.
- **Documented findings and clinical notes** attached to each study date.
- **Interval comparisons** highlighting whether the documented finding changed between sequential scans (e.g., `"Right lower lobe consolidation"` → `"Resolving consolidation"`).
- **Doctor-to-doctor collaboration:** Clinicians can post **Clinical Comments** or **Second Opinion** requests directly on a patient case timeline.

---

## 3. Multilingual Patient Voice Assistant (`/multilingual`)

To bridge language barriers for patients across India, CaseTwin 2.0 provides simplified explanations in **4 languages**:

| Language | Script | Speech Locale |
|---|---|---|
| **English** | English | `en-IN` |
| **Telugu** | తెలుగు | `te-IN` |
| **Hindi** | हिन्दी | `hi-IN` |
| **Tamil** | தமிழ் | `ta-IN` |

### Key Safety Features
- **Strict Separation:** The **Original Clinical Report** is displayed unchanged alongside the **Simplified Explanation** so official documentation is never altered or lost.
- **Medical Terminology Glossary:** Key clinical words found in the report (e.g., *Consolidation*, *Pleural Effusion*, *Cardiomegaly*, *Pneumothorax*, *Pulmonary Edema*, *Atelectasis*, *Pneumonia*, *Hypertension*, *Dyspnea*) are explained in plain language.
- **Text-to-Speech Controls:** Patients can **Listen**, **Pause**, **Resume**, or **Stop** audio playback via the browser's built-in Web Speech API.
- **Downloadable Summary:** Patients can save a `.txt` copy containing both the simplified explanation and the preserved original report to share with family or doctors.

---

## 4. India Hospital Discovery & Government Health Schemes (`/india-hospitals`)

Patients and clinicians in **Andhra Pradesh** and **Telangana** can search and filter major government and private hospitals:

### Supported Filters
- **State:** Andhra Pradesh / Telangana
- **Hospital Type:** Government / Private
- **Government Health Scheme:**
  - **Ayushman Bharat PM-JAY** — [Official Portal](https://hospitals.pmjay.gov.in/) | Helpline: **14555**
  - **AP Aarogyasri (Dr. NTR Vaidya Seva)** — [Official Portal](https://www.ysraarogyasri.ap.gov.in/) | Helpline: **104**
  - **Telangana Aarogyasri (Rajiv Aarogyasri)** — [Official Portal](https://www.aarogyasri.telangana.gov.in/) | Helpline: **104**
- **Distance Sorting:** Optional browser geolocation sorts hospitals by distance (`km`).
- **Interactive Map & Navigation:** Built-in **Leaflet map** with **OSRM driving route** estimates.

### Referral Tracking Lifecycle
When a referral is created for a patient, its status can be tracked transparently from start to finish:

```
draft → submitted → under_review → accepted → scheduled → completed
                                            ↘ declined
```

> **Verification Reminder:** Always confirm current scheme empanelment, procedure coverage, bed availability, and doctor appointment timings directly with the hospital or official government portal before traveling.

---

## 5. Emergency Warning Signs

Patients should **seek urgent medical care immediately** (call **108** in India or visit the nearest emergency department) if they experience:
- Severe shortness of breath or trouble speaking
- Chest pain or pressure
- High persistent fever
- Sudden confusion, fainting, or bluish lips/fingers
