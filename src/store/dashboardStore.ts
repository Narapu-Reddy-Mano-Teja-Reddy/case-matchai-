import { create } from 'zustand';
import { type CaseProfile } from '@/lib/caseProfileTypes';
import { type OrchestratorState, createInitialState } from '@/lib/agenticOrchestrator';
import { PatientProfile, ClinicianReviewCase, RedFlagCheck } from '@/lib/healthcareTypes';
import { samplePatientProfile, clinicianCasesQueue, checkRedFlags } from '@/lib/healthcareData';

export interface Specialist {
    name: string;
    specialty: string;
    credentials?: string;
    context: string;
    url?: string;
    phone?: string;
}

interface DashboardStore {
    // Left panel state
    profile: CaseProfile | null;
    setProfile: (profile: CaseProfile | null) => void;

    // Right panel (Copilot) state
    orchestratorState: OrchestratorState;
    setOrchestratorState: (state: OrchestratorState | ((prev: OrchestratorState) => OrchestratorState)) => void;

    // Route page specialists state (persists across tab switches)
    extractedSpecialists: Record<string, Specialist[]>;
    setExtractedSpecialists: (hospitalName: string, specialists: Specialist[]) => void;

    // Expanded Healthcare Platform State
    patientProfile: PatientProfile;
    updatePatientProfile: (fn: (prev: PatientProfile) => PatientProfile) => void;

    clinicianCases: ClinicianReviewCase[];
    updateClinicianCase: (caseId: string, decision: NonNullable<ClinicianReviewCase['reviewDecision']>) => void;

    activeRedFlag: RedFlagCheck;
    setActiveRedFlag: (check: RedFlagCheck) => void;

    // Reset function
    resetStore: () => void;
}

const initialRedFlag = checkRedFlags(
    samplePatientProfile.vitals[0],
    ["cough", "fever", "shortness of breath"]
);

export const useDashboardStore = create<DashboardStore>((set) => ({
    profile: null,
    setProfile: (profile) => set({ profile }),

    orchestratorState: createInitialState(),
    setOrchestratorState: (state) => set((prev) => ({
        orchestratorState: typeof state === 'function' ? state(prev.orchestratorState) : state
    })),

    extractedSpecialists: {},
    setExtractedSpecialists: (hospitalName, specialists) => set((prev) => ({
        extractedSpecialists: {
            ...prev.extractedSpecialists,
            [hospitalName]: specialists
        }
    })),

    // Healthcare Extensions
    patientProfile: samplePatientProfile,
    updatePatientProfile: (fn) => set((prev) => ({ patientProfile: fn(prev.patientProfile) })),

    clinicianCases: clinicianCasesQueue,
    updateClinicianCase: (caseId, decision) => set((prev) => ({
        clinicianCases: prev.clinicianCases.map((c) => {
            if (c.id !== caseId) return c;
            const newStatus = decision.action === 'Accept' ? 'Accepted' : decision.action === 'Modify' ? 'Modified' : 'Rejected';
            return {
                ...c,
                status: newStatus,
                reviewDecision: decision,
            };
        })
    })),

    activeRedFlag: initialRedFlag,
    setActiveRedFlag: (check) => set({ activeRedFlag: check }),

    resetStore: () => set({
        profile: null,
        orchestratorState: createInitialState(),
        extractedSpecialists: {},
        patientProfile: samplePatientProfile,
        clinicianCases: clinicianCasesQueue,
        activeRedFlag: initialRedFlag,
    })
}));
