import { Navigate, Route, Routes } from "react-router-dom";
import { AboutPage } from "@/pages/AboutPage";
import { AuthAuditPage } from "@/pages/AuthAuditPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { DoctorDashboardPage } from "@/pages/DoctorDashboardPage";
import { EvaluationPage } from "@/pages/EvaluationPage";
import { HospitalInboxPage } from "@/pages/HospitalInboxPage";
import { HybridLabPage } from "@/pages/HybridLabPage";
import { IndiaHospitalsPage } from "@/pages/IndiaHospitalsPage";
import { MatchesPage } from "@/pages/MatchesPage";
import { MedicalRagPage } from "@/pages/MedicalRagPage";
import { MemoPage } from "@/pages/MemoPage";
import { MultilingualPage } from "@/pages/MultilingualPage";
import { OverviewV2Page } from "@/pages/OverviewV2Page";
import { PatientHealthSuitePage } from "@/pages/PatientHealthSuitePage";
import { PatientPHRPage } from "@/pages/PatientPHRPage";
import { PatientsTimelinePage } from "@/pages/PatientsTimelinePage";

export function AppRoutes() {
  return (
    <Routes>
      {/* CaseTwin 2.0 Routes (Default Home) */}
      <Route path="/" element={<OverviewV2Page />} />
      <Route path="/v2" element={<OverviewV2Page />} />
      <Route path="/hybrid" element={<HybridLabPage />} />
      <Route path="/matches" element={<MatchesPage />} />
      <Route path="/memo" element={<MemoPage />} />
      <Route path="/evaluation" element={<EvaluationPage />} />
      <Route path="/patients" element={<PatientsTimelinePage />} />
      <Route path="/research-rag" element={<MedicalRagPage />} />
      <Route path="/india-hospitals" element={<IndiaHospitalsPage />} />
      <Route path="/hospital-inbox" element={<HospitalInboxPage />} />
      <Route path="/multilingual" element={<MultilingualPage />} />
      <Route path="/settings-auth" element={<AuthAuditPage />} />

      {/* Preserved CaseTwin 1.0 Routes */}
      <Route path="/classic" element={<DashboardPage />} />
      <Route path="/doctor" element={<DoctorDashboardPage />} />
      <Route path="/patient-suite" element={<PatientHealthSuitePage />} />
      <Route path="/phr" element={<PatientPHRPage />} />
      <Route path="/about" element={<AboutPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
