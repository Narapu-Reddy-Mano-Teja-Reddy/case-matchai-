import { Navigate, Route, Routes } from "react-router-dom";
import { AboutPage } from "@/pages/AboutPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { DoctorDashboardPage } from "@/pages/DoctorDashboardPage";
import { PatientPHRPage } from "@/pages/PatientPHRPage";
import { PatientHealthSuitePage } from "@/pages/PatientHealthSuitePage";

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<DashboardPage />} />
      <Route path="/doctor" element={<DoctorDashboardPage />} />
      <Route path="/patient-suite" element={<PatientHealthSuitePage />} />
      <Route path="/phr" element={<PatientPHRPage />} />
      <Route path="/about" element={<AboutPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
