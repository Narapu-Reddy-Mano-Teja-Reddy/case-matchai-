// Healthcare Domain Models for CaseTwin Expanded Platform

export type RiskLevel = 'low' | 'moderate' | 'high' | 'critical';

export interface RiskScreeningInput {
  age: number;
  sex: string;
  symptoms: string[];
  vitals: {
    heartRate: number;
    spO2: number;
    systolicBp: number;
    diastolicBp: number;
    temperature: number;
    respRate: number;
  };
  medicalHistory: string[];
  lifestyle: {
    smoking: string;
    exerciseLevel: string;
    alcoholUse: string;
    stressLevel: string;
  };
  labResults: {
    wbc?: number;
    fastingGlucose?: number;
    hba1c?: number;
    crp?: number;
  };
}

export interface RiskScreeningResult {
  riskLevel: RiskLevel;
  score: number; // 0-100
  categoryScores: {
    vitalsRisk: number;
    symptomSeverity: number;
    comorbidityRisk: number;
    lifestyleRisk: number;
  };
  topRiskFactors: string[];
  recommendations: string[];
  safetyDisclaimer: string;
}

export interface VitalReading {
  id: string;
  timestamp: string;
  heartRate: number; // bpm
  spO2: number; // %
  systolicBp: number; // mmHg
  diastolicBp: number; // mmHg
  temperature: number; // °F
  respRate: number; // breaths/min
  context?: string;
}

export interface VitalTrend {
  metric: string;
  currentValue: string;
  trendDirection: 'improving' | 'stable' | 'declining' | 'critical';
  commentary: string;
  isConcerning: boolean;
}

export interface TestItem {
  name: string;
  value: number | string;
  unit: string;
  referenceRange: string;
  status: 'normal' | 'high' | 'low' | 'critical';
  commentary?: string;
}

export interface LabReport {
  id: string;
  title: string;
  category: 'CBC' | 'Glucose/HbA1c' | 'Lipid Profile' | 'Kidney Function (KFT)' | 'Liver Function (LFT)' | 'Urine Analysis';
  date: string;
  status: 'normal' | 'abnormal' | 'critical';
  tests: TestItem[];
  summary: string;
  orderingPhysician: string;
}

export interface Medication {
  id: string;
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
  startDate: string;
  endDate?: string;
  isCurrent: boolean;
  prescriber: string;
  indication: string;
  sideEffects: string[];
  remindersEnabled: boolean;
  reminderTimes: string[];
}

export interface DrugInfo {
  name: string;
  class: string;
  indications: string[];
  sideEffects: string[];
  contraindications: string[];
  drugInteractions: string[];
  dosageGuidelines: string;
}

export interface SymptomIntelligence {
  rawText: string;
  structuredSymptoms: {
    symptom: string;
    duration: string;
    severity: 'Mild' | 'Moderate' | 'Severe' | 'Critical';
    bodySystem: string;
  }[];
  missingClinicianInfo: string[];
  suggestedFollowUpQuestions: string[];
}

export interface RedFlagCheck {
  isRedFlag: boolean;
  alertTitle: string;
  alertMessage: string;
  detectedFlags: string[];
  recommendedAction: string;
  triagePriority: 'Urgent' | 'Emergency' | 'Routine';
}

export interface TimelineEvent {
  id: string;
  year: number;
  date: string;
  title: string;
  type: 'Lab' | 'X-ray' | 'Visit' | 'Referral' | 'Current Case';
  summary: string;
  details: string;
  comparativeDelta?: string;
}

export interface FamilyMemberHistory {
  id: string;
  relation: 'Father' | 'Mother' | 'Paternal Grandfather' | 'Paternal Grandmother' | 'Maternal Grandfather' | 'Maternal Grandmother' | 'Sibling';
  ageOrAgeAtDeath?: number;
  conditions: string[];
  notes: string;
  geneticRiskTags: string[];
}

export interface Appointment {
  id: string;
  date: string;
  time: string;
  doctorName: string;
  specialty: string;
  facility: string;
  type: 'Initial Specialist Visit' | 'Follow-up' | 'Diagnostic Scan' | 'Lab Review';
  status: 'Scheduled' | 'Completed' | 'In-Progress' | 'Cancelled';
  notes?: string;
}

export interface WellnessData {
  date: string;
  sleepHours: number; // hrs
  activitySteps: number; // steps
  hydrationLiters: number; // L
  nutritionScore: number; // 0-100
  weightKg: number;
  vitalsScore: number; // 0-100
  wellnessScore: number; // 0-100
}

export interface PatientProfile {
  id: string;
  mrn: string;
  name: string;
  age: number;
  sex: 'Male' | 'Female' | 'Other';
  bloodType: string;
  contactNumber: string;
  emergencyContact: string;
  primaryPhysician: string;
  medicalHistory: string[];
  allergies: string[];
  lifestyle: {
    smoking: string;
    exercise: string;
    diet: string;
  };
  vitals: VitalReading[];
  labReports: LabReport[];
  medications: Medication[];
  timeline: TimelineEvent[];
  familyHistory: FamilyMemberHistory[];
  appointments: Appointment[];
  wellness: WellnessData;
}

export interface ClinicianReviewCase {
  id: string;
  patientId: string;
  patientName: string;
  age: number;
  sex: string;
  mrn: string;
  dateAdded: string;
  chiefComplaint: string;
  vitalSummary: string;
  priority: 'Critical' | 'High' | 'Moderate' | 'Routine';
  status: 'Pending AI Review' | 'Accepted' | 'Modified' | 'Rejected';
  aiRecommendation: {
    suggestedSpecialty: string;
    referralPriority: 'High' | 'Moderate' | 'Routine';
    similarityScore: number;
    topMatchedFacility: string;
    matchedCaseSummary: string;
    keyRiskFactors: string[];
  };
  xrayUrl?: string;
  xrayImpression?: string;
  labSummary?: string;
  reviewDecision?: {
    action: 'Accept' | 'Modify' | 'Reject';
    acceptedSpecialty: string;
    acceptedPriority: string;
    doctorNotes: string;
    reviewedBy: string;
    reviewedAt: string;
  };
}

export interface FHIRResourceSet {
  patient: Record<string, unknown>;
  observation: Record<string, unknown>[];
  diagnosticReport: Record<string, unknown>[];
  medicationRequest: Record<string, unknown>[];
  imagingStudy: Record<string, unknown>[];
  condition: Record<string, unknown>[];
  serviceRequest: Record<string, unknown>[];
}
