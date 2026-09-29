import {
  PatientProfile,
  ClinicianReviewCase,
  RiskScreeningInput,
  RiskScreeningResult,
  VitalReading,
  VitalTrend,
  LabReport,
  Medication,
  DrugInfo,
  SymptomIntelligence,
  RedFlagCheck,
  FHIRResourceSet,
} from "./healthcareTypes";

// Mock Patient Profile - Robert Chen (MRN: CT-992481)
export const samplePatientProfile: PatientProfile = {
  id: "pat-001",
  mrn: "CT-992481",
  name: "Robert Chen",
  age: 64,
  sex: "Male",
  bloodType: "A+",
  contactNumber: "+1 (555) 382-9102",
  emergencyContact: "Elena Chen (Wife) - +1 (555) 382-9109",
  primaryPhysician: "Dr. Sarah Jenkins, MD (Pulmonology)",
  medicalHistory: [
    "Hypertension (8 yrs)",
    "Type 2 Diabetes Mellitus (5 yrs)",
    "Moderate COPD (Gold II)",
    "Previous Pneumonia (2024)",
  ],
  allergies: ["Penicillin (Rash)", "Sulfa drugs"],
  lifestyle: {
    smoking: "Former smoker (15 pack-years, quit 3 yrs ago)",
    exercise: "Light walking 20 mins/day",
    diet: "Low sodium, diabetic controlled",
  },
  vitals: [
    {
      id: "v1",
      timestamp: "2026-09-29 08:30 AM",
      heartRate: 98,
      spO2: 91,
      systolicBp: 142,
      diastolicBp: 88,
      temperature: 101.2,
      respRate: 24,
      context: "Morning rounds - presenting dyspnea",
    },
    {
      id: "v2",
      timestamp: "2026-09-28 08:00 PM",
      heartRate: 92,
      spO2: 93,
      systolicBp: 138,
      diastolicBp: 85,
      temperature: 100.4,
      respRate: 22,
    },
    {
      id: "v3",
      timestamp: "2026-09-27 09:00 AM",
      heartRate: 88,
      spO2: 94,
      systolicBp: 135,
      diastolicBp: 84,
      temperature: 99.6,
      respRate: 20,
    },
    {
      id: "v4",
      timestamp: "2026-09-25 10:00 AM",
      heartRate: 82,
      spO2: 96,
      systolicBp: 130,
      diastolicBp: 82,
      temperature: 98.6,
      respRate: 18,
    },
    {
      id: "v5",
      timestamp: "2026-09-20 11:00 AM",
      heartRate: 76,
      spO2: 98,
      systolicBp: 126,
      diastolicBp: 80,
      temperature: 98.4,
      respRate: 16,
    },
  ],
  labReports: [
    {
      id: "lab-001",
      title: "Comprehensive Blood Count (CBC) & Inflammatory Markers",
      category: "CBC",
      date: "2026-09-29",
      status: "abnormal",
      orderingPhysician: "Dr. S. Jenkins",
      summary: "Elevated WBC and CRP consistent with active lower respiratory bacterial infection.",
      tests: [
        { name: "White Blood Cell Count (WBC)", value: 14.8, unit: "k/µL", referenceRange: "4.5 - 11.0", status: "high", commentary: "Leukocytosis with neutrophilic shift" },
        { name: "Hemoglobin", value: 13.5, unit: "g/dL", referenceRange: "13.5 - 17.5", status: "normal" },
        { name: "Platelet Count", value: 290, unit: "k/µL", referenceRange: "150 - 450", status: "normal" },
        { name: "C-Reactive Protein (CRP)", value: 48.2, unit: "mg/L", referenceRange: "< 5.0", status: "critical", commentary: "Markedly elevated inflammatory indicator" },
        { name: "Procalcitonin", value: 1.85, unit: "ng/mL", referenceRange: "< 0.15", status: "high", commentary: "Strongly indicates bacterial infection" },
      ],
    },
    {
      id: "lab-002",
      title: "Metabolic & Kidney Panel",
      category: "Kidney Function (KFT)",
      date: "2026-09-28",
      status: "abnormal",
      orderingPhysician: "Dr. S. Jenkins",
      summary: "Fasting glucose elevated; Mild acute prerenal elevation in BUN.",
      tests: [
        { name: "Fasting Serum Glucose", value: 168, unit: "mg/dL", referenceRange: "70 - 99", status: "high", commentary: "Hyperglycemia secondary to stress/infection" },
        { name: "HbA1c", value: 7.4, unit: "%", referenceRange: "< 5.7", status: "high", commentary: "Suboptimal glycemic control over 3 months" },
        { name: "Serum Creatinine", value: 1.1, unit: "mg/dL", referenceRange: "0.7 - 1.3", status: "normal" },
        { name: "Blood Urea Nitrogen (BUN)", value: 24, unit: "mg/dL", referenceRange: "7 - 20", status: "high", commentary: "Mild dehydration marker" },
        { name: "eGFR", value: 72, unit: "mL/min/1.73m²", referenceRange: "> 60", status: "normal" },
      ],
    },
    {
      id: "lab-003",
      title: "Lipid Profile Panel",
      category: "Lipid Profile",
      date: "2026-08-15",
      status: "normal",
      orderingPhysician: "Dr. M. Vance",
      summary: "Lipid goals met under Statin regimen.",
      tests: [
        { name: "Total Cholesterol", value: 165, unit: "mg/dL", referenceRange: "< 200", status: "normal" },
        { name: "LDL Cholesterol", value: 84, unit: "mg/dL", referenceRange: "< 100", status: "normal" },
        { name: "HDL Cholesterol", value: 48, unit: "mg/dL", referenceRange: "> 40", status: "normal" },
        { name: "Triglycerides", value: 140, unit: "mg/dL", referenceRange: "< 150", status: "normal" },
      ],
    },
  ],
  medications: [
    {
      id: "med-1",
      name: "Amoxicillin-Clavulanate (Augmentin)",
      dosage: "875 mg / 125 mg",
      frequency: "Twice daily with meals",
      duration: "10 days",
      startDate: "2026-09-29",
      isCurrent: true,
      prescriber: "Dr. Sarah Jenkins",
      indication: "Acute Bacterial Exacerbation of COPD / Pneumonia",
      sideEffects: ["Nausea", "Diarrhea", "Mild abdominal discomfort"],
      remindersEnabled: true,
      reminderTimes: ["08:00 AM", "08:00 PM"],
    },
    {
      id: "med-2",
      name: "Tiotropium Inhaler (Spiriva Respimat)",
      dosage: "2.5 mcg per puff",
      frequency: "2 puffs Once daily",
      duration: "Ongoing",
      startDate: "2024-03-10",
      isCurrent: true,
      prescriber: "Dr. Sarah Jenkins",
      indication: "Maintenance therapy for COPD",
      sideEffects: ["Dry mouth", "Mild throat irritation"],
      remindersEnabled: true,
      reminderTimes: ["09:00 AM"],
    },
    {
      id: "med-3",
      name: "Metformin ER",
      dosage: "1000 mg",
      frequency: "Once daily with evening meal",
      duration: "Ongoing",
      startDate: "2021-06-14",
      isCurrent: true,
      prescriber: "Dr. M. Vance",
      indication: "Type 2 Diabetes Mellitus",
      sideEffects: ["Flatulence", "Mild GI upset"],
      remindersEnabled: true,
      reminderTimes: ["07:00 PM"],
    },
    {
      id: "med-4",
      name: "Lisinopril",
      dosage: "10 mg",
      frequency: "Once daily in morning",
      duration: "Ongoing",
      startDate: "2018-11-02",
      isCurrent: true,
      prescriber: "Dr. M. Vance",
      indication: "Hypertension",
      sideEffects: ["Dry cough", "Dizziness"],
      remindersEnabled: true,
      reminderTimes: ["08:00 AM"],
    },
    {
      id: "med-5",
      name: "Levofloxacin (Discontinued)",
      dosage: "500 mg",
      frequency: "Once daily",
      duration: "7 days",
      startDate: "2024-02-10",
      endDate: "2024-02-17",
      isCurrent: false,
      prescriber: "Urgent Care Clinic",
      indication: "Prior pulmonary infection",
      sideEffects: ["Tendonitis warning"],
      remindersEnabled: false,
      reminderTimes: [],
    },
  ],
  timeline: [
    {
      id: "t-2026-curr",
      year: 2026,
      date: "Sep 29, 2026",
      title: "Current Acute Case: Bilateral Lower Lobe Pneumonia",
      type: "Current Case",
      summary: "Admitted with fever (101.2°F), purulent sputum, SpO2 91%. MedGemma matched 94% similarity with Mayo Clinic cohort.",
      details: "Chest X-ray shows right base consolidation with air bronchograms. Multimodal Analysis initiated.",
      comparativeDelta: "SpO2 decreased by 5% compared to July 2025 baseline (96%). WBC increased from 7.2 to 14.8 k/µL.",
    },
    {
      id: "t-2025-ref",
      year: 2025,
      date: "Nov 14, 2025",
      title: "Pulmonology Referral & Spirometry Review",
      type: "Referral",
      summary: "Referred to Mayo Clinic Pulmonology for COPD optimization.",
      details: "FEV1/FVC ratio 0.62. Adjusted inhaler regime to Tiotropium + Salmeterol.",
      comparativeDelta: "Stable FEV1 baseline without acute infectious infiltrates.",
    },
    {
      id: "t-2025-xray",
      year: 2025,
      date: "Jul 22, 2025",
      title: "Annual Chest Radiograph (Routine)",
      type: "X-ray",
      summary: "Clear lung fields, mild hyperinflation consistent with baseline COPD.",
      details: "No active focal consolidation or pleural effusion identified.",
    },
    {
      id: "t-2024-visit",
      year: 2024,
      date: "Feb 10, 2024",
      title: "Acute Bronchitis & Right Lower Lobe Infiltrate",
      type: "Visit",
      summary: "Treated for community-acquired bronchitis with oral macrolide.",
      details: "Resolved in 10 days without hospitalization.",
    },
  ],
  familyHistory: [
    {
      id: "fam-1",
      relation: "Father",
      ageOrAgeAtDeath: 72,
      conditions: ["Coronary Artery Disease", "Myocardial Infarction at age 68", "Hypertension"],
      notes: "Deceased at 72 due to acute stroke.",
      geneticRiskTags: ["Cardiovascular Risk", "Cerebrovascular Risk"],
    },
    {
      id: "fam-2",
      relation: "Mother",
      ageOrAgeAtDeath: 81,
      conditions: ["Type 2 Diabetes Mellitus", "Severe Asthma"],
      notes: "Deceased at 81. Required chronic bronchodilator therapy.",
      geneticRiskTags: ["Metabolic Risk", "Respiratory Intolerance"],
    },
    {
      id: "fam-3",
      relation: "Maternal Grandfather",
      ageOrAgeAtDeath: 69,
      conditions: ["COPD", "Heavy Smoker"],
      notes: "Chronic respiratory failure.",
      geneticRiskTags: ["Pulmonary Vulnerability"],
    },
    {
      id: "fam-4",
      relation: "Sibling",
      ageOrAgeAtDeath: 61,
      conditions: ["Hypertension", "Hyperlipidemia"],
      notes: "Living, undergoing active cardiac management.",
      geneticRiskTags: ["Hypertension Risk"],
    },
  ],
  appointments: [
    {
      id: "app-101",
      date: "2026-10-02",
      time: "10:30 AM",
      doctorName: "Dr. Sarah Jenkins",
      specialty: "Pulmonology & Critical Care",
      facility: "Mayo Clinic - Rochester Specialty Suite",
      type: "Initial Specialist Visit",
      status: "Scheduled",
      notes: "Post-referral evaluation for bilateral pneumonia & SpO2 monitoring.",
    },
    {
      id: "app-102",
      date: "2026-10-15",
      time: "02:00 PM",
      doctorName: "Dr. Marcus Vance",
      specialty: "Internal Medicine",
      facility: "City Health Pavilion",
      type: "Follow-up",
      status: "Scheduled",
      notes: "Diabetes & blood pressure review.",
    },
    {
      id: "app-103",
      date: "2026-09-15",
      time: "09:00 AM",
      doctorName: "Dr. Sarah Jenkins",
      specialty: "Pulmonology",
      facility: "Mayo Clinic",
      type: "Diagnostic Scan",
      status: "Completed",
      notes: "Chest HRCT complete.",
    },
  ],
  wellness: {
    date: "2026-09-29",
    sleepHours: 6.2,
    activitySteps: 3420,
    hydrationLiters: 1.8,
    nutritionScore: 78,
    weightKg: 82.5,
    vitalsScore: 68,
    wellnessScore: 72,
  },
};

// Clinician Cases Queue for Doctor Dashboard (#9 & #10)
export const clinicianCasesQueue: ClinicianReviewCase[] = [
  {
    id: "case-001",
    patientId: "pat-001",
    patientName: "Robert Chen",
    age: 64,
    sex: "Male",
    mrn: "CT-992481",
    dateAdded: "2026-09-29 08:30 AM",
    chiefComplaint: "Severe cough, fever (101.2°F), and progressive dyspnea for 5 days.",
    vitalSummary: "HR 98 | SpO2 91% | BP 142/88 | Temp 101.2°F | RR 24",
    priority: "High",
    status: "Pending AI Review",
    aiRecommendation: {
      suggestedSpecialty: "Pulmonology & Critical Care",
      referralPriority: "High",
      similarityScore: 94,
      topMatchedFacility: "Mayo Clinic - Rochester",
      matchedCaseSummary: "94% similarity with acute hypoxemic lower lobe consolidation cohort.",
      keyRiskFactors: [
        "SpO2 drop to 91% (Hypoxia flag)",
        "Pre-existing COPD & Diabetes",
        "WBC 14.8 & CRP 48.2 mg/L",
        "Bilateral infiltrates on Radiograph",
      ],
    },
    xrayUrl: "/PMC10034413_gr5_undivided_1_1.webp",
    xrayImpression: "Right lower lobe dense consolidation with surrounding ground-glass opacity.",
    labSummary: "WBC 14.8 k/µL (High), CRP 48.2 mg/L (Critical), Glucose 168 mg/dL.",
  },
  {
    id: "case-002",
    patientId: "pat-002",
    patientName: "Maria Garcia",
    age: 58,
    sex: "Female",
    mrn: "CT-810423",
    dateAdded: "2026-09-29 07:15 AM",
    chiefComplaint: "Acute retrosternal chest tightness radiating to left shoulder.",
    vitalSummary: "HR 110 | SpO2 94% | BP 168/98 | Temp 98.6°F | RR 22",
    priority: "Critical",
    status: "Pending AI Review",
    aiRecommendation: {
      suggestedSpecialty: "Interventional Cardiology",
      referralPriority: "High",
      similarityScore: 96,
      topMatchedFacility: "Cleveland Clinic Heart Center",
      matchedCaseSummary: "96% concordance with acute coronary syndrome presentation.",
      keyRiskFactors: [
        "Hypertensive surge (168/98 mmHg)",
        "Tachycardia (110 bpm)",
        "Elevated Troponin I (0.84 ng/mL)",
      ],
    },
    labSummary: "Troponin I 0.84 ng/mL (Critical), CK-MB 18 U/L.",
  },
  {
    id: "case-003",
    patientId: "pat-003",
    patientName: "David Kim",
    age: 47,
    sex: "Male",
    mrn: "CT-554219",
    dateAdded: "2026-09-28 04:45 PM",
    chiefComplaint: "Persistent hemoptysis and night sweats for 3 weeks.",
    vitalSummary: "HR 84 | SpO2 97% | BP 128/80 | Temp 99.8°F | RR 18",
    priority: "Moderate",
    status: "Accepted",
    aiRecommendation: {
      suggestedSpecialty: "Infectious Disease & Thoracic Medicine",
      referralPriority: "Moderate",
      similarityScore: 89,
      topMatchedFacility: "Johns Hopkins Hospital",
      matchedCaseSummary: "89% match with cavitary lesion profile / granulomatous process.",
      keyRiskFactors: [
        "Unexplained 6 kg weight loss",
        "Apical cavity on chest radiograph",
        "Immunocompromised travel history",
      ],
    },
    reviewDecision: {
      action: "Accept",
      acceptedSpecialty: "Infectious Disease & Thoracic Medicine",
      acceptedPriority: "High",
      doctorNotes: "Approved transfer to Johns Hopkins ID clinic for AFB sputum and QuantiFERON testing.",
      reviewedBy: "Dr. Sarah Jenkins, MD",
      reviewedAt: "2026-09-28 05:20 PM",
    },
  },
  {
    id: "case-004",
    patientId: "pat-004",
    patientName: "Eleanor Vance",
    age: 72,
    sex: "Female",
    mrn: "CT-339102",
    dateAdded: "2026-09-28 02:10 PM",
    chiefComplaint: "Bilateral lower extremity edema and orthopnea.",
    vitalSummary: "HR 88 | SpO2 93% | BP 150/90 | Temp 98.2°F | RR 20",
    priority: "Moderate",
    status: "Pending AI Review",
    aiRecommendation: {
      suggestedSpecialty: "Heart Failure Cardiology",
      referralPriority: "Moderate",
      similarityScore: 87,
      topMatchedFacility: "Mass General Brigham",
      matchedCaseSummary: "87% similarity with decompensated CHF presentation.",
      keyRiskFactors: [
        "BNP 940 pg/mL (Elevated)",
        "Cardiomegaly on imaging",
        "Fluid overload symptoms",
      ],
    },
  },
];

// Drug Database for Medication Intelligence (#5)
export const drugDatabase: Record<string, DrugInfo> = {
  amoxicillin: {
    name: "Amoxicillin-Clavulanate (Augmentin)",
    class: "Aminopenicillin + Beta-lactamase Inhibitor",
    indications: ["Community-Acquired Pneumonia", "COPD Bacterial Exacerbation", "Sinusitis", "Otitis Media"],
    sideEffects: ["Diarrhea", "Nausea", "Vomiting", "Skin Rash", "Candidiasis"],
    contraindications: ["Penicillin allergy history", "Severe hepatic impairment"],
    drugInteractions: ["Allopurinol (Increased rash risk)", "Oral Anticoagulants (May increase INR)", "Methotrexate"],
    dosageGuidelines: "875/125 mg orally every 12 hours for 7 to 10 days.",
  },
  tiotropium: {
    name: "Tiotropium Bromide (Spiriva)",
    class: "Long-Acting Muscarinic Antagonist (LAMA)",
    indications: ["Maintenance therapy for COPD", "Severe Asthma addon"],
    sideEffects: ["Dry Mouth", "Constipation", "Urinary Retention", "Tachycardia"],
    contraindications: ["Hypersensitivity to atropine derivatives", "Narrow-angle glaucoma"],
    drugInteractions: ["Other Anticholinergic drugs (Additive effect)"],
    dosageGuidelines: "2.5 mcg per actuation (2 puffs once daily).",
  },
  lisinopril: {
    name: "Lisinopril (Zestril / Prinivil)",
    class: "ACE Inhibitor",
    indications: ["Hypertension", "Heart Failure", "Post-Myocardial Infarction", "Diabetic Nephropathy"],
    sideEffects: ["Dry persistent cough", "Hyperkalemia", "Dizziness", "Angioedema (Rare)"],
    contraindications: ["History of ACEi angioedema", "Pregnancy (Black Box Warning)", "Bilateral Renal Artery Stenosis"],
    drugInteractions: ["NSAIDs (Reduced antihypertensive effect)", "Potassium supplements / Spironolactone", "Lithium"],
    dosageGuidelines: "10 mg to 40 mg orally once daily.",
  },
  metformin: {
    name: "Metformin ER (Glucophage XR)",
    class: "Biguanide Antidiabetic Agent",
    indications: ["Type 2 Diabetes Mellitus", "PCOS"],
    sideEffects: ["GI upset", "Diarrhea", "Lactic Acidosis (Rare)", "Vitamin B12 Deficiency"],
    contraindications: ["Severe Renal Impairment (eGFR < 30 mL/min)", "Acute Metabolic Acidosis"],
    drugInteractions: ["Iodinated Radiocontrast Media (Hold 48h)", "Alcohol (Increases lactic acidosis risk)"],
    dosageGuidelines: "500 mg to 2000 mg daily with evening meal.",
  },
};

// 1. AI Health Risk Screening Calculator Engine (#1)
export function calculateRiskScreening(input: RiskScreeningInput): RiskScreeningResult {
  let score = 20; // Base score
  const topFactors: string[] = [];
  const recommendations: string[] = [];

  // Age factor
  if (input.age >= 65) {
    score += 15;
    topFactors.push(`Advanced Age (${input.age} yrs) increases baseline physiological vulnerability`);
  } else if (input.age >= 50) {
    score += 10;
  }

  // Vitals evaluation
  let vitalsRiskScore = 0;
  if (input.vitals.spO2 < 92) {
    vitalsRiskScore += 30;
    score += 25;
    topFactors.push(`Hypoxia Alert: SpO₂ at ${input.vitals.spO2}% (Below 92% safe threshold)`);
    recommendations.push("Initiate supplemental oxygen evaluation and pulse oximetry tracking");
  } else if (input.vitals.spO2 < 95) {
    vitalsRiskScore += 15;
    score += 10;
    topFactors.push(`Borderline SpO₂ level (${input.vitals.spO2}%)`);
  }

  if (input.vitals.temperature >= 101.0) {
    vitalsRiskScore += 20;
    score += 15;
    topFactors.push(`Significant Pyrexia: Temperature ${input.vitals.temperature}°F`);
    recommendations.push("Collect blood & sputum cultures prior to systemic antimicrobial therapy");
  }

  if (input.vitals.systolicBp >= 140 || input.vitals.diastolicBp >= 90) {
    vitalsRiskScore += 15;
    score += 10;
    topFactors.push(`Elevated Blood Pressure (${input.vitals.systolicBp}/${input.vitals.diastolicBp} mmHg)`);
  }

  if (input.vitals.respRate >= 22) {
    vitalsRiskScore += 15;
    score += 10;
    topFactors.push(`Tachypnea: Respiratory Rate ${input.vitals.respRate} breaths/min`);
  }

  // Symptoms severity
  let symptomSeverityScore = 0;
  const lowerSymptoms = input.symptoms.map(s => s.toLowerCase());
  if (lowerSymptoms.some(s => s.includes("chest pain") || s.includes("shortness of breath") || s.includes("dyspnea"))) {
    symptomSeverityScore += 25;
    score += 20;
    topFactors.push("High-risk respiratory / cardiovascular symptoms present");
  }
  if (lowerSymptoms.some(s => s.includes("fever") || s.includes("chills") || s.includes("cough"))) {
    symptomSeverityScore += 15;
    score += 10;
  }

  // Medical History comorbidities
  let comorbidityScore = 0;
  if (input.medicalHistory.length > 0) {
    comorbidityScore += input.medicalHistory.length * 8;
    score += input.medicalHistory.length * 8;
    topFactors.push(`Pre-existing conditions: ${input.medicalHistory.join(", ")}`);
  }

  // Lab Results
  if (input.labResults.wbc && input.labResults.wbc > 11.0) {
    score += 15;
    topFactors.push(`Leukocytosis: WBC count ${input.labResults.wbc} k/µL`);
  }

  // Cap score
  score = Math.min(Math.max(score, 5), 98);

  let riskLevel: 'low' | 'moderate' | 'high' | 'critical' = 'low';
  if (score >= 80) riskLevel = 'critical';
  else if (score >= 60) riskLevel = 'high';
  else if (score >= 35) riskLevel = 'moderate';

  if (riskLevel === 'critical' || riskLevel === 'high') {
    recommendations.push("Prompt clinical evaluation by Specialist / Emergency Physician");
    recommendations.push("Perform multimodal diagnostic chest radiograph & lab battery");
  } else {
    recommendations.push("Maintain routine vital signs logging and outpatient monitoring");
  }

  return {
    riskLevel,
    score,
    categoryScores: {
      vitalsRisk: Math.min(vitalsRiskScore, 100),
      symptomSeverity: Math.min(symptomSeverityScore, 100),
      comorbidityRisk: Math.min(comorbidityScore, 100),
      lifestyleRisk: 25,
    },
    topRiskFactors: topFactors.length > 0 ? topFactors : ["No critical risk factors identified"],
    recommendations,
    safetyDisclaimer: "⚠️ AI Health Risk Screening provides a statistical risk indicator based on input parameters. It does NOT constitute a clinical diagnosis or replace professional medical assessment.",
  };
}

// 2 & 3. Health Trend Analyzer Engine (#2 & #3)
export function analyzeHealthTrends(vitals: VitalReading[]): VitalTrend[] {
  if (vitals.length < 2) {
    return [
      {
        metric: "SpO2 Baseline",
        currentValue: `${vitals[0]?.spO2 ?? 98}%`,
        trendDirection: "stable",
        commentary: "Insufficient historical data points to establish a multi-day longitudinal trend.",
        isConcerning: false,
      }
    ];
  }

  const trends: VitalTrend[] = [];
  const latest = vitals[0];
  const oldest = vitals[vitals.length - 1];

  // SpO2 trend
  const spO2Diff = latest.spO2 - oldest.spO2;
  if (spO2Diff <= -4) {
    trends.push({
      metric: "Oxygen Saturation (SpO₂)",
      currentValue: `${latest.spO2}% (down from ${oldest.spO2}%)`,
      trendDirection: "declining",
      commentary: `SpO₂ has gradually decreased across the last ${vitals.length} recorded measurements (${oldest.spO2}% → ${latest.spO2}%).`,
      isConcerning: true,
    });
  } else if (latest.spO2 >= 95) {
    trends.push({
      metric: "Oxygen Saturation (SpO₂)",
      currentValue: `${latest.spO2}%`,
      trendDirection: "improving",
      commentary: "SpO₂ remains within healthy baseline limits (> 95%).",
      isConcerning: false,
    });
  }

  // Temperature trend
  const tempDiff = latest.temperature - oldest.temperature;
  if (latest.temperature >= 100.4) {
    trends.push({
      metric: "Body Temperature",
      currentValue: `${latest.temperature}°F (+${tempDiff.toFixed(1)}°F rise)`,
      trendDirection: "critical",
      commentary: `Fever spike detected. Temperature increased by ${tempDiff.toFixed(1)}°F over the monitoring period.`,
      isConcerning: true,
    });
  } else {
    trends.push({
      metric: "Body Temperature",
      currentValue: `${latest.temperature}°F`,
      trendDirection: "stable",
      commentary: "Apyrexial state maintained.",
      isConcerning: false,
    });
  }

  // Blood pressure trend
  const bpDiff = latest.systolicBp - oldest.systolicBp;
  if (bpDiff >= 10) {
    trends.push({
      metric: "Systolic Blood Pressure",
      currentValue: `${latest.systolicBp} mmHg (+${bpDiff} mmHg)`,
      trendDirection: "declining",
      commentary: `Systolic BP has steadily climbed across recent readings (${oldest.systolicBp} → ${latest.systolicBp} mmHg).`,
      isConcerning: true,
    });
  } else {
    trends.push({
      metric: "Blood Pressure",
      currentValue: `${latest.systolicBp}/${latest.diastolicBp} mmHg`,
      trendDirection: "stable",
      commentary: "Blood pressure trends are stable within managed baseline.",
      isConcerning: false,
    });
  }

  // Heart Rate trend
  trends.push({
    metric: "Heart Rate",
    currentValue: `${latest.heartRate} bpm`,
    trendDirection: latest.heartRate > 90 ? "declining" : "stable",
    commentary: latest.heartRate > 90 ? "Tachycardic trend noted during acute symptoms." : "Heart rate within normal range.",
    isConcerning: latest.heartRate > 95,
  });

  return trends;
}

// 6. AI Symptom Intelligence Engine (#6)
export function parseNaturalLanguageSymptoms(text: string): SymptomIntelligence {
  const lower = text.toLowerCase();
  const symptoms: SymptomIntelligence["structuredSymptoms"] = [];
  const missingInfo: string[] = [];
  const followUps: string[] = [];

  // Parse duration if present
  let duration = "Not specified";
  const durationMatch = lower.match(/(\d+|five|four|three|two|one|several|a few)\s*(days|day|weeks|week|hours|hrs)/);
  if (durationMatch) {
    duration = durationMatch[0];
  } else {
    missingInfo.push("Exact symptom onset & duration (e.g. 3 days vs 3 weeks)");
    followUps.push("When did the symptoms first start?");
  }

  if (lower.includes("cough")) {
    symptoms.push({
      symptom: "Cough",
      duration: duration,
      severity: lower.includes("severe") || lower.includes("terrible") ? "Severe" : "Moderate",
      bodySystem: "Respiratory",
    });
    missingInfo.push("Sputum production (dry vs productive, sputum color)");
    followUps.push("Is the cough producing green or yellow phlegm, or is it dry?");
  }

  if (lower.includes("fever") || lower.includes("chills") || lower.includes("temperature")) {
    symptoms.push({
      symptom: "Fever / Pyrexia",
      duration: duration,
      severity: lower.includes("high") || lower.includes("101") || lower.includes("102") ? "Severe" : "Moderate",
      bodySystem: "Systemic / Infectious",
    });
    missingInfo.push("Highest recorded oral temperature with thermometer");
    followUps.push("Have you measured your temperature with a thermometer?");
  }

  if (lower.includes("shortness of breath") || lower.includes("breathless") || lower.includes("difficulty breathing") || lower.includes("dyspnea")) {
    symptoms.push({
      symptom: "Dyspnea (Shortness of breath)",
      duration: duration,
      severity: "Severe",
      bodySystem: "Cardiopulmonary",
    });
    missingInfo.push("Pulse oximetry SpO2 saturation");
    missingInfo.push("Dyspnea at rest vs on exertion");
    followUps.push("Are you short of breath while sitting still, or only when walking?");
  }

  if (lower.includes("chest pain") || lower.includes("pressure") || lower.includes("tightness")) {
    symptoms.push({
      symptom: "Chest Pain / Pressure",
      duration: duration,
      severity: "Critical",
      bodySystem: "Cardiovascular / Pleural",
    });
    missingInfo.push("Pleuritic nature (does pain worsen on deep inspiration?)");
    missingInfo.push("Radiation to left arm, jaw, or back");
    followUps.push("Does the pain get sharper when taking a deep breath?");
  }

  if (symptoms.length === 0) {
    symptoms.push({
      symptom: text.slice(0, 40) + "...",
      duration: duration,
      severity: "Mild",
      bodySystem: "General",
    });
    missingInfo.push("Detailed symptom onset, severity scale (1-10), and location");
    followUps.push("Could you describe your main discomfort and when it started?");
  }

  return {
    rawText: text,
    structuredSymptoms: symptoms,
    missingClinicianInfo: missingInfo,
    suggestedFollowUpQuestions: followUps,
  };
}

// 7. Emergency Red-Flag Detection Engine (#7)
export function checkRedFlags(vitals: VitalReading, symptoms: string[]): RedFlagCheck {
  const flags: string[] = [];
  const sLower = symptoms.map(s => s.toLowerCase());

  if (vitals.spO2 < 90) {
    flags.push(`Severe Hypoxia Alert: Pulse Oximetry SpO₂ is ${vitals.spO2}% (Critical < 90%)`);
  }
  if (vitals.systolicBp >= 180 || vitals.diastolicBp >= 110) {
    flags.push(`Hypertensive Crisis Alert: Blood Pressure ${vitals.systolicBp}/${vitals.diastolicBp} mmHg`);
  }
  if (vitals.respRate >= 28) {
    flags.push(`Severe Tachypnea Alert: Respiratory Rate ${vitals.respRate} bpm`);
  }
  if (sLower.some(s => s.includes("chest pain") || s.includes("pressure")) && sLower.some(s => s.includes("breath") || s.includes("sweat"))) {
    flags.push("Acute Coronary / Pulmonary Embolism Red-Flag: Chest pressure accompanied by dyspnea/diaphoresis");
  }

  const isRedFlag = flags.length > 0;

  return {
    isRedFlag,
    alertTitle: isRedFlag ? "⚠️ POTENTIAL RED-FLAG INDICATORS DETECTED" : "No Emergency Red-Flags Active",
    alertMessage: isRedFlag
      ? "Warning: One or more critical physiological or clinical markers exceed safe outpatient thresholds. Seek immediate medical evaluation."
      : "Current vitals and symptoms do not trigger acute emergency red-flag safety protocols.",
    detectedFlags: flags,
    recommendedAction: isRedFlag
      ? "Direct patient to nearest Emergency Department or activate EMS / Urgent Care triage."
      : "Continue standard clinical intake and specialist consultation.",
    triagePriority: isRedFlag ? (vitals.spO2 < 88 || vitals.systolicBp > 180 ? "Emergency" : "Urgent") : "Routine",
  };
}

// 15. FHIR R4 Standard Generator (#15)
export function generateFHIRResources(profile: PatientProfile): FHIRResourceSet {
  const patientFHIR = {
    resourceType: "Patient",
    id: profile.id,
    identifier: [
      {
        use: "official",
        system: "urn:oid:2.16.840.1.113883.4.1",
        value: profile.mrn,
      },
    ],
    active: true,
    name: [
      {
        use: "official",
        family: profile.name.split(" ")[1] ?? "Chen",
        given: [profile.name.split(" ")[0] ?? "Robert"],
      },
    ],
    gender: profile.sex.toLowerCase(),
    birthDate: "1962-04-12",
    telecom: [
      { system: "phone", value: profile.contactNumber, use: "mobile" },
    ],
    generalPractitioner: [
      { display: profile.primaryPhysician },
    ],
  };

  const observationsFHIR = profile.vitals.map(v => ({
    resourceType: "Observation",
    id: `obs-${v.id}`,
    status: "final",
    category: [
      {
        coding: [
          { system: "http://terminology.hl7.org/CodeSystem/observation-category", code: "vital-signs", display: "Vital Signs" },
        ],
      },
    ],
    code: {
      coding: [
        { system: "http://loinc.org", code: "2708-6", display: "Oxygen saturation in Arterial blood by Pulse oximetry" },
      ],
      text: "SpO2 Saturation",
    },
    subject: { reference: `Patient/${profile.id}` },
    effectiveDateTime: v.timestamp,
    valueQuantity: {
      value: v.spO2,
      unit: "%",
      system: "http://unitsofmeasure.org",
      code: "%",
    },
  }));

  const diagnosticReportFHIR = profile.labReports.map(lab => ({
    resourceType: "DiagnosticReport",
    id: lab.id,
    status: "final",
    category: [
      {
        coding: [
          { system: "http://terminology.hl7.org/CodeSystem/v2-0074", code: "LAB", display: "Laboratory" },
        ],
      },
    ],
    code: { text: lab.title },
    subject: { reference: `Patient/${profile.id}` },
    effectiveDateTime: lab.date,
    conclusion: lab.summary,
    result: lab.tests.map(t => ({
      display: `${t.name}: ${t.value} ${t.unit} (Ref: ${t.referenceRange}) - Status: ${t.status}`,
    })),
  }));

  const medicationRequestFHIR = profile.medications.map(m => ({
    resourceType: "MedicationRequest",
    id: m.id,
    status: m.isCurrent ? "active" : "completed",
    intent: "order",
    medicationCodeableConcept: { text: m.name },
    subject: { reference: `Patient/${profile.id}` },
    dosageInstruction: [
      {
        text: `${m.dosage}, ${m.frequency} for ${m.duration}`,
      },
    ],
    requester: { display: m.prescriber },
  }));

  const imagingStudyFHIR = [
    {
      resourceType: "ImagingStudy",
      id: "img-cxr-2026",
      status: "available",
      subject: { reference: `Patient/${profile.id}` },
      started: "2026-09-29T08:00:00Z",
      modality: [{ system: "http://dicom.nema.org/resources/ontology/DCM", code: "DX", display: "Digital Radiography" }],
      description: "Chest Radiograph AP View - Acute Consolidation Evaluation",
      numberOfSeries: 1,
      numberOfInstances: 1,
    },
  ];

  const conditionFHIR = profile.medicalHistory.map((cond, idx) => ({
    resourceType: "Condition",
    id: `cond-00${idx + 1}`,
    clinicalStatus: {
      coding: [{ system: "http://terminology.hl7.org/CodeSystem/condition-clinical", code: "active" }],
    },
    code: { text: cond },
    subject: { reference: `Patient/${profile.id}` },
  }));

  const serviceRequestFHIR = [
    {
      resourceType: "ServiceRequest",
      id: "sr-pulm-001",
      status: "active",
      intent: "referral",
      category: [{ text: "Specialist Referral" }],
      code: { text: "Pulmonology & Critical Care Consult" },
      subject: { reference: `Patient/${profile.id}` },
      occurrenceDateTime: "2026-10-02T10:30:00Z",
      performer: [{ display: "Mayo Clinic - Rochester Specialty Suite" }],
    },
  ];

  return {
    patient: patientFHIR,
    observation: observationsFHIR,
    diagnosticReport: diagnosticReportFHIR,
    medicationRequest: medicationRequestFHIR,
    imagingStudy: imagingStudyFHIR,
    condition: conditionFHIR,
    serviceRequest: serviceRequestFHIR,
  };
}
