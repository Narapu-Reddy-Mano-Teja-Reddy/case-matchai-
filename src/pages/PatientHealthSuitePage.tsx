import { useState } from "react";
import { useDashboardStore } from "@/store/dashboardStore";
import { AppShell } from "@/components/AppShell";
import {
  calculateRiskScreening,
  analyzeHealthTrends,
  parseNaturalLanguageSymptoms,
  drugDatabase,
  checkRedFlags,
} from "@/lib/healthcareData";
import {
  RiskScreeningInput,
  VitalReading,
  LabReport,
  Medication,
} from "@/lib/healthcareTypes";
import {
  Activity,
  HeartPulse,
  Thermometer,
  Wind,
  Gauge,
  AlertTriangle,
  Microscope,
  Pill,
  MessageSquareText,
  ShieldAlert,
  Sparkles,
  Calendar,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  TrendingDown,
  TrendingUp,
  FileSpreadsheet,
  Moon,
  Footprints,
  Droplets,
  Apple,
  Weight,
  UserCheck,
  ChevronRight,
  Bell,
  Check,
} from "lucide-react";
import { cn } from "@/lib/utils";

export function PatientHealthSuitePage() {
  const { patientProfile, updatePatientProfile, activeRedFlag, setActiveRedFlag } = useDashboardStore();

  const [activeTab, setActiveTab] = useState<
    "risk" | "vitals" | "labs" | "meds" | "symptoms" | "wellness" | "appointments"
  >("risk");

  // --- 1. Risk Screening Form State ---
  const [riskInput, setRiskInput] = useState<RiskScreeningInput>({
    age: patientProfile.age,
    sex: patientProfile.sex,
    symptoms: ["cough", "fever", "shortness of breath"],
    vitals: {
      heartRate: patientProfile.vitals[0]?.heartRate ?? 98,
      spO2: patientProfile.vitals[0]?.spO2 ?? 91,
      systolicBp: patientProfile.vitals[0]?.systolicBp ?? 142,
      diastolicBp: patientProfile.vitals[0]?.diastolicBp ?? 88,
      temperature: patientProfile.vitals[0]?.temperature ?? 101.2,
      respRate: patientProfile.vitals[0]?.respRate ?? 24,
    },
    medicalHistory: patientProfile.medicalHistory,
    lifestyle: {
      smoking: "Former smoker",
      exerciseLevel: "Light walking",
      alcoholUse: "Occasional",
      stressLevel: "Moderate",
    },
    labResults: {
      wbc: 14.8,
      fastingGlucose: 168,
      hba1c: 7.4,
      crp: 48.2,
    },
  });

  const riskResult = calculateRiskScreening(riskInput);

  // --- 2. Vitals Form State & Trend Period ---
  const [trendPeriod, setTrendPeriod] = useState<"daily" | "weekly" | "monthly">("weekly");
  const [newHeartRate, setNewHeartRate] = useState<number>(85);
  const [newSpO2, setNewSpO2] = useState<number>(95);
  const [newSystolic, setNewSystolic] = useState<number>(130);
  const [newDiastolic, setNewDiastolic] = useState<number>(82);
  const [newTemp, setNewTemp] = useState<number>(98.6);
  const [newRespRate, setNewRespRate] = useState<number>(18);
  const [showLogVitalModal, setShowLogVitalModal] = useState<boolean>(false);

  const vitalsTrends = analyzeHealthTrends(patientProfile.vitals);

  const handleLogVital = () => {
    const newReading: VitalReading = {
      id: `v-${Date.now()}`,
      timestamp: new Date().toLocaleString("en-US", { dateStyle: "short", timeStyle: "short" }),
      heartRate: newHeartRate,
      spO2: newSpO2,
      systolicBp: newSystolic,
      diastolicBp: newDiastolic,
      temperature: newTemp,
      respRate: newRespRate,
      context: "User logged entry via Patient Health Suite",
    };

    updatePatientProfile((prev) => {
      const updatedVitals = [newReading, ...prev.vitals];
      // Update red flag state dynamically
      const redCheck = checkRedFlags(newReading, riskInput.symptoms);
      setActiveRedFlag(redCheck);
      return {
        ...prev,
        vitals: updatedVitals,
      };
    });

    setShowLogVitalModal(false);
  };

  // --- 4. Lab Upload / Add Form State ---
  const [selectedLabCategory, setSelectedLabCategory] = useState<string>("All");
  const [newLabTitle, setNewLabTitle] = useState<string>("");
  const [newTestName, setNewTestName] = useState<string>("");
  const [newTestValue, setNewTestValue] = useState<string>("");
  const [newTestUnit, setNewTestUnit] = useState<string>("");
  const [showAddLabModal, setShowAddLabModal] = useState<boolean>(false);

  const handleAddLabReport = () => {
    if (!newLabTitle || !newTestName) return;

    const valNum = parseFloat(newTestValue);
    const newReport: LabReport = {
      id: `lab-${Date.now()}`,
      title: newLabTitle,
      category: "CBC",
      date: new Date().toISOString().split("T")[0],
      status: valNum > 100 || valNum < 5 ? "abnormal" : "normal",
      orderingPhysician: "Dr. S. Jenkins",
      summary: `Patient recorded ${newTestName}: ${newTestValue} ${newTestUnit}`,
      tests: [
        {
          name: newTestName,
          value: isNaN(valNum) ? newTestValue : valNum,
          unit: newTestUnit || "units",
          referenceRange: "Standard Range",
          status: "normal",
          commentary: "User entered result",
        },
      ],
    };

    updatePatientProfile((prev) => ({
      ...prev,
      labReports: [newReport, ...prev.labReports],
    }));

    setNewLabTitle("");
    setNewTestName("");
    setNewTestValue("");
    setNewTestUnit("");
    setShowAddLabModal(false);
  };

  // --- 5. Medication Intelligence Search ---
  const [medQuery, setMedQuery] = useState<string>("");
  const [selectedDrug, setSelectedDrug] = useState<string>("amoxicillin");

  // --- 6. AI Symptom Intelligence State ---
  const [symptomText, setSymptomText] = useState<string>("I've had cough and fever for five days.");
  const symptomIntel = parseNaturalLanguageSymptoms(symptomText);

  // --- 14. Appointments Manager State ---
  const [newApptDoctor, setNewApptDoctor] = useState<string>("");
  const [newApptSpecialty, setNewApptSpecialty] = useState<string>("Pulmonology");
  const [newApptDate, setNewApptDate] = useState<string>("");
  const [showScheduleApptModal, setShowScheduleApptModal] = useState<boolean>(false);

  const handleScheduleAppt = () => {
    if (!newApptDoctor || !newApptDate) return;
    updatePatientProfile((prev) => ({
      ...prev,
      appointments: [
        ...prev.appointments,
        {
          id: `app-${Date.now()}`,
          date: newApptDate,
          time: "11:00 AM",
          doctorName: newApptDoctor,
          specialty: newApptSpecialty,
          facility: "Mayo Clinic Specialty Suite",
          type: "Follow-up",
          status: "Scheduled",
          notes: "Specialist consultation scheduled via CaseTwin Health Suite.",
        },
      ],
    }));
    setNewApptDoctor("");
    setShowScheduleApptModal(false);
  };

  const filteredLabs =
    selectedLabCategory === "All"
      ? patientProfile.labReports
      : patientProfile.labReports.filter((l) => l.category === selectedLabCategory);

  return (
    <AppShell breadcrumb="Expanded Healthcare Features Suite">
      <div className="space-y-8">
        {/* TOP RED-FLAG EMERGENCY SAFETY TRIAGE BANNER (#7 Feature) */}
        {activeRedFlag.isRedFlag && (
          <div className="bg-gradient-to-r from-rose-950 via-rose-900 to-red-950 p-6 rounded-2xl border-2 border-rose-500 shadow-2xl text-white flex flex-col md:flex-row md:items-center justify-between gap-5 animate-pulse">
            <div className="flex items-start gap-4">
              <div className="h-12 w-12 rounded-xl bg-rose-500/30 border border-rose-400 flex items-center justify-center text-rose-300 shrink-0">
                <ShieldAlert className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-500 text-white uppercase tracking-wider">
                    {activeRedFlag.triagePriority} Priority Safety Warning
                  </span>
                  <span className="text-xs font-bold text-rose-200">{activeRedFlag.alertTitle}</span>
                </div>
                <p className="text-xs text-rose-100 font-medium leading-relaxed">
                  {activeRedFlag.alertMessage}
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {activeRedFlag.detectedFlags.map((flag, idx) => (
                    <span key={idx} className="px-2.5 py-1 rounded bg-rose-900/80 border border-rose-700 text-[11px] font-semibold text-rose-200">
                      • {flag}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="shrink-0 flex flex-col gap-2">
              <a
                href="tel:911"
                className="px-5 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-lg transition-transform active:scale-95"
              >
                <AlertTriangle className="w-4 h-4" /> Urgent Care / Call Emergency
              </a>
              <span className="text-[10px] text-rose-300 text-center italic">
                {activeRedFlag.recommendedAction}
              </span>
            </div>
          </div>
        )}

        {/* SUITE HEADER */}
        <div className="bg-gradient-to-r from-zinc-900 via-zinc-800 to-teal-950 p-6 sm:p-8 rounded-2xl text-white shadow-xl flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 text-teal-400 text-xs font-semibold uppercase tracking-wider">
              <Sparkles className="w-4 h-4" /> Integrated Patient & Clinical Modules
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white mt-1">
              CaseTwin Healthcare Intelligence Suite
            </h1>
            <p className="text-xs text-zinc-300 mt-1 max-w-2xl">
              Longitudinal vital trends, AI risk screening, lab diagnostic extraction, drug intelligence, symptom parsing, and continuous follow-up care.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="bg-white/10 backdrop-blur-md px-4 py-2.5 rounded-xl border border-white/10 text-xs">
              <div className="text-zinc-400 text-[10px] uppercase font-semibold">Active Patient</div>
              <div className="font-bold text-white text-sm">{patientProfile.name}</div>
              <div className="text-[11px] text-teal-300 font-mono">MRN: {patientProfile.mrn}</div>
            </div>
          </div>
        </div>

        {/* MAIN FEATURE TABS NAVIGATION (Features #1, #2, #4, #5, #6, #12, #14) */}
        <div className="flex border-b border-zinc-200/80 space-x-1 sm:space-x-3 overflow-x-auto pb-1">
          <button
            onClick={() => setActiveTab("risk")}
            className={cn(
              "px-4 py-2.5 text-xs font-bold rounded-xl transition-all flex items-center gap-2 shrink-0",
              activeTab === "risk" ? "bg-zinc-900 text-white shadow-md" : "text-zinc-600 hover:bg-zinc-100"
            )}
          >
            <Gauge className="w-4 h-4 text-teal-400" /> 1. Risk Screening
          </button>
          <button
            onClick={() => setActiveTab("vitals")}
            className={cn(
              "px-4 py-2.5 text-xs font-bold rounded-xl transition-all flex items-center gap-2 shrink-0",
              activeTab === "vitals" ? "bg-zinc-900 text-white shadow-md" : "text-zinc-600 hover:bg-zinc-100"
            )}
          >
            <Activity className="w-4 h-4 text-teal-400" /> 2 & 3. Vitals & Trends
          </button>
          <button
            onClick={() => setActiveTab("labs")}
            className={cn(
              "px-4 py-2.5 text-xs font-bold rounded-xl transition-all flex items-center gap-2 shrink-0",
              activeTab === "labs" ? "bg-zinc-900 text-white shadow-md" : "text-zinc-600 hover:bg-zinc-100"
            )}
          >
            <Microscope className="w-4 h-4 text-teal-400" /> 4. Lab Analyzer
          </button>
          <button
            onClick={() => setActiveTab("meds")}
            className={cn(
              "px-4 py-2.5 text-xs font-bold rounded-xl transition-all flex items-center gap-2 shrink-0",
              activeTab === "meds" ? "bg-zinc-900 text-white shadow-md" : "text-zinc-600 hover:bg-zinc-100"
            )}
          >
            <Pill className="w-4 h-4 text-teal-400" /> 5. Medications & Lookup
          </button>
          <button
            onClick={() => setActiveTab("symptoms")}
            className={cn(
              "px-4 py-2.5 text-xs font-bold rounded-xl transition-all flex items-center gap-2 shrink-0",
              activeTab === "symptoms" ? "bg-zinc-900 text-white shadow-md" : "text-zinc-600 hover:bg-zinc-100"
            )}
          >
            <MessageSquareText className="w-4 h-4 text-teal-400" /> 6. Symptom AI
          </button>
          <button
            onClick={() => setActiveTab("wellness")}
            className={cn(
              "px-4 py-2.5 text-xs font-bold rounded-xl transition-all flex items-center gap-2 shrink-0",
              activeTab === "wellness" ? "bg-zinc-900 text-white shadow-md" : "text-zinc-600 hover:bg-zinc-100"
            )}
          >
            <Footprints className="w-4 h-4 text-teal-400" /> 12. Wellness
          </button>
          <button
            onClick={() => setActiveTab("appointments")}
            className={cn(
              "px-4 py-2.5 text-xs font-bold rounded-xl transition-all flex items-center gap-2 shrink-0",
              activeTab === "appointments" ? "bg-zinc-900 text-white shadow-md" : "text-zinc-600 hover:bg-zinc-100"
            )}
          >
            <Calendar className="w-4 h-4 text-teal-400" /> 14. Appointments
          </button>
        </div>

        {/* ==================================================================== */}
        {/* MODULE 1: AI HEALTH RISK SCREENING (#1 Feature) */}
        {/* ==================================================================== */}
        {activeTab === "risk" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left: Interactive Input Panel */}
            <div className="bg-white p-6 rounded-2xl border border-zinc-200/80 shadow-sm space-y-5">
              <h3 className="text-base font-bold text-zinc-900 border-b border-zinc-100 pb-3 flex items-center gap-2">
                <Gauge className="w-4 h-4 text-teal-600" /> Health Risk Screening Parameters
              </h3>

              <div className="space-y-4 text-xs">
                <div>
                  <label className="block font-semibold text-zinc-700 mb-1">Patient Age</label>
                  <input
                    type="number"
                    value={riskInput.age}
                    onChange={(e) => setRiskInput({ ...riskInput, age: parseInt(e.target.value) || 0 })}
                    className="w-full border border-zinc-200 rounded-lg p-2 text-xs"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-zinc-700 mb-1">SpO₂ (%)</label>
                    <input
                      type="number"
                      value={riskInput.vitals.spO2}
                      onChange={(e) =>
                        setRiskInput({
                          ...riskInput,
                          vitals: { ...riskInput.vitals, spO2: parseFloat(e.target.value) || 0 },
                        })
                      }
                      className="w-full border border-zinc-200 rounded-lg p-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-zinc-700 mb-1">Temp (°F)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={riskInput.vitals.temperature}
                      onChange={(e) =>
                        setRiskInput({
                          ...riskInput,
                          vitals: { ...riskInput.vitals, temperature: parseFloat(e.target.value) || 0 },
                        })
                      }
                      className="w-full border border-zinc-200 rounded-lg p-2 text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-zinc-700 mb-1">Heart Rate (bpm)</label>
                    <input
                      type="number"
                      value={riskInput.vitals.heartRate}
                      onChange={(e) =>
                        setRiskInput({
                          ...riskInput,
                          vitals: { ...riskInput.vitals, heartRate: parseInt(e.target.value) || 0 },
                        })
                      }
                      className="w-full border border-zinc-200 rounded-lg p-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-zinc-700 mb-1">Resp Rate (bpm)</label>
                    <input
                      type="number"
                      value={riskInput.vitals.respRate}
                      onChange={(e) =>
                        setRiskInput({
                          ...riskInput,
                          vitals: { ...riskInput.vitals, respRate: parseInt(e.target.value) || 0 },
                        })
                      }
                      className="w-full border border-zinc-200 rounded-lg p-2 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-zinc-700 mb-1">WBC Count (k/µL)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={riskInput.labResults.wbc ?? 10}
                    onChange={(e) =>
                      setRiskInput({
                        ...riskInput,
                        labResults: { ...riskInput.labResults, wbc: parseFloat(e.target.value) || 0 },
                      })
                    }
                    className="w-full border border-zinc-200 rounded-lg p-2 text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Right: AI Output Panel (Score, Risk Level, Factors, Recommendations) */}
            <div className="lg:col-span-2 space-y-6">
              <div className="bg-gradient-to-br from-zinc-900 via-zinc-800 to-teal-950 p-6 sm:p-8 rounded-2xl text-white shadow-xl border border-teal-500/30 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-white/10 pb-4">
                  <div>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-teal-500/20 text-teal-300 border border-teal-400/30 uppercase tracking-wider">
                      Statistical Risk Indicator Engine
                    </span>
                    <h3 className="text-xl font-bold text-white mt-1">Multi-Factor Clinical Health Risk Profile</h3>
                  </div>

                  {/* Risk Level Badge */}
                  <div
                    className={cn(
                      "px-5 py-2.5 rounded-xl font-extrabold text-sm uppercase tracking-wider text-center border shadow-lg",
                      riskResult.riskLevel === "critical"
                        ? "bg-rose-500 text-white border-rose-400"
                        : riskResult.riskLevel === "high"
                        ? "bg-amber-500 text-zinc-950 border-amber-400"
                        : "bg-emerald-500 text-white border-emerald-400"
                    )}
                  >
                    {riskResult.riskLevel} Risk ({riskResult.score}/100)
                  </div>
                </div>

                {/* Score Breakdown Progress Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-white/10 p-3.5 rounded-xl border border-white/10 text-xs">
                    <div className="text-zinc-400 text-[10px] font-semibold uppercase">Vitals Risk</div>
                    <div className="text-lg font-bold text-teal-300 mt-1">{riskResult.categoryScores.vitalsRisk}%</div>
                  </div>
                  <div className="bg-white/10 p-3.5 rounded-xl border border-white/10 text-xs">
                    <div className="text-zinc-400 text-[10px] font-semibold uppercase">Symptom Severity</div>
                    <div className="text-lg font-bold text-amber-300 mt-1">{riskResult.categoryScores.symptomSeverity}%</div>
                  </div>
                  <div className="bg-white/10 p-3.5 rounded-xl border border-white/10 text-xs">
                    <div className="text-zinc-400 text-[10px] font-semibold uppercase">Comorbidity Impact</div>
                    <div className="text-lg font-bold text-rose-300 mt-1">{riskResult.categoryScores.comorbidityRisk}%</div>
                  </div>
                  <div className="bg-white/10 p-3.5 rounded-xl border border-white/10 text-xs">
                    <div className="text-zinc-400 text-[10px] font-semibold uppercase">Lifestyle Risk</div>
                    <div className="text-lg font-bold text-white mt-1">{riskResult.categoryScores.lifestyleRisk}%</div>
                  </div>
                </div>

                {/* Top Identified Risk Factors */}
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-teal-300 uppercase tracking-wider">
                    Key Risk Factors Identified:
                  </h4>
                  <div className="space-y-1.5">
                    {riskResult.topRiskFactors.map((factor, idx) => (
                      <div key={idx} className="bg-white/10 px-3 py-2 rounded-lg text-xs text-zinc-200 flex items-center gap-2">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span>{factor}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Clinical Recommendations */}
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-teal-300 uppercase tracking-wider">
                    Actionable Clinical Recommendations:
                  </h4>
                  <div className="space-y-1.5">
                    {riskResult.recommendations.map((rec, idx) => (
                      <div key={idx} className="bg-teal-950/60 px-3 py-2 rounded-lg text-xs text-teal-200 border border-teal-500/30 flex items-center gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                        <span>{rec}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Disclaimer (#1 Rule: Risk Indicator, NOT Diagnosis) */}
                <div className="bg-amber-950/40 p-3 rounded-xl border border-amber-500/30 text-[11px] text-amber-200 italic">
                  {riskResult.safetyDisclaimer}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==================================================================== */}
        {/* MODULE 2 & 3: VITAL SIGNS MONITORING & TREND ANALYZER (#2 & #3) */}
        {/* ==================================================================== */}
        {activeTab === "vitals" && (
          <div className="space-y-6">
            {/* Top Toolbar & Period Selector */}
            <div className="bg-white p-4 rounded-2xl border border-zinc-200/80 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-zinc-900 flex items-center gap-2">
                  <Activity className="w-4 h-4 text-teal-600" /> Longitudinal Vital Signs & Trend Analyzer
                </h3>
                <p className="text-xs text-zinc-500">
                  Track physiological parameters over time and detect gradual clinical changes.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <div className="bg-zinc-100 p-1 rounded-xl flex gap-1 text-xs font-semibold">
                  {(["daily", "weekly", "monthly"] as const).map((period) => (
                    <button
                      key={period}
                      onClick={() => setTrendPeriod(period)}
                      className={cn(
                        "px-3 py-1.5 rounded-lg capitalize transition-all",
                        trendPeriod === period ? "bg-zinc-900 text-white shadow-sm" : "text-zinc-600 hover:text-zinc-900"
                      )}
                    >
                      {period}
                    </button>
                  ))}
                </div>

                <button
                  onClick={() => setShowLogVitalModal(true)}
                  className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" /> Log Vital Reading
                </button>
              </div>
            </div>

            {/* AI LONGITUDINAL TREND ANALYZER BANNER (#3 Feature) */}
            <div className="bg-gradient-to-r from-teal-950 via-zinc-900 to-zinc-900 p-6 rounded-2xl border border-teal-500/30 text-white shadow-lg space-y-4">
              <div className="flex items-center gap-2 text-teal-300 text-xs font-bold uppercase tracking-wider">
                <Sparkles className="w-4 h-4" /> Longitudinal AI Trend Detection Engine
              </div>
              <h4 className="text-base font-bold text-white">Detected Clinical Changes Over Time</h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {vitalsTrends.map((trend, idx) => (
                  <div key={idx} className="bg-white/10 p-4 rounded-xl border border-white/10 text-xs space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-zinc-400 font-semibold">{trend.metric}</span>
                      <span
                        className={cn(
                          "px-2 py-0.5 rounded text-[10px] font-extrabold uppercase",
                          trend.trendDirection === "declining" || trend.trendDirection === "critical"
                            ? "bg-rose-500/20 text-rose-300 border border-rose-400/30"
                            : "bg-emerald-500/20 text-emerald-300 border border-emerald-400/30"
                        )}
                      >
                        {trend.trendDirection}
                      </span>
                    </div>
                    <div className="text-base font-bold text-white">{trend.currentValue}</div>
                    <p className="text-[11px] text-zinc-300 leading-tight">{trend.commentary}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Vitals Grid Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="bg-white p-5 rounded-2xl border border-zinc-200/80 shadow-sm space-y-2">
                <div className="flex items-center justify-between text-zinc-500 text-xs font-semibold">
                  <span>Heart Rate</span>
                  <HeartPulse className="w-4 h-4 text-rose-500" />
                </div>
                <div className="text-2xl font-extrabold text-zinc-900">
                  {patientProfile.vitals[0]?.heartRate} <span className="text-xs font-normal text-zinc-500">bpm</span>
                </div>
                <div className="text-[11px] text-zinc-500">Normal Range: 60 - 100 bpm</div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-rose-200 shadow-sm space-y-2 bg-rose-50/20">
                <div className="flex items-center justify-between text-rose-700 text-xs font-semibold">
                  <span>Oxygen Saturation</span>
                  <Wind className="w-4 h-4 text-teal-600" />
                </div>
                <div className="text-2xl font-extrabold text-rose-900">
                  {patientProfile.vitals[0]?.spO2} <span className="text-xs font-normal text-rose-600">%</span>
                </div>
                <div className="text-[11px] text-rose-700 font-medium">⚠️ SpO2 decreased by 5% over 5 days</div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-zinc-200/80 shadow-sm space-y-2">
                <div className="flex items-center justify-between text-zinc-500 text-xs font-semibold">
                  <span>Blood Pressure</span>
                  <Gauge className="w-4 h-4 text-amber-500" />
                </div>
                <div className="text-2xl font-extrabold text-zinc-900">
                  {patientProfile.vitals[0]?.systolicBp}/{patientProfile.vitals[0]?.diastolicBp}{" "}
                  <span className="text-xs font-normal text-zinc-500">mmHg</span>
                </div>
                <div className="text-[11px] text-zinc-500">Stage 1 Hypertension</div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-zinc-200/80 shadow-sm space-y-2">
                <div className="flex items-center justify-between text-zinc-500 text-xs font-semibold">
                  <span>Body Temp</span>
                  <Thermometer className="w-4 h-4 text-amber-600" />
                </div>
                <div className="text-2xl font-extrabold text-zinc-900">
                  {patientProfile.vitals[0]?.temperature} <span className="text-xs font-normal text-zinc-500">°F</span>
                </div>
                <div className="text-[11px] text-amber-700 font-medium">Pyrexial State (101.2°F)</div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-zinc-200/80 shadow-sm space-y-2">
                <div className="flex items-center justify-between text-zinc-500 text-xs font-semibold">
                  <span>Respiratory Rate</span>
                  <Activity className="w-4 h-4 text-teal-500" />
                </div>
                <div className="text-2xl font-extrabold text-zinc-900">
                  {patientProfile.vitals[0]?.respRate} <span className="text-xs font-normal text-zinc-500">bpm</span>
                </div>
                <div className="text-[11px] text-zinc-500">Elevated tachypnea</div>
              </div>
            </div>

            {/* Vital Readings Table */}
            <div className="bg-white rounded-2xl border border-zinc-200/80 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-zinc-100 font-bold text-sm text-zinc-900">
                Recorded Longitudinal Vitals History
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-500 uppercase font-semibold text-[10px]">
                    <tr>
                      <th className="py-3 px-6">Timestamp</th>
                      <th className="py-3 px-6">Heart Rate</th>
                      <th className="py-3 px-6">SpO₂</th>
                      <th className="py-3 px-6">Blood Pressure</th>
                      <th className="py-3 px-6">Temperature</th>
                      <th className="py-3 px-6">Resp Rate</th>
                      <th className="py-3 px-6">Context</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 font-medium">
                    {patientProfile.vitals.map((v) => (
                      <tr key={v.id} className="hover:bg-zinc-50">
                        <td className="py-3 px-6 font-mono text-zinc-500">{v.timestamp}</td>
                        <td className="py-3 px-6 text-zinc-900 font-bold">{v.heartRate} bpm</td>
                        <td className="py-3 px-6 font-bold text-rose-600">{v.spO2}%</td>
                        <td className="py-3 px-6 text-zinc-800">{v.systolicBp}/{v.diastolicBp} mmHg</td>
                        <td className="py-3 px-6 text-amber-700 font-bold">{v.temperature}°F</td>
                        <td className="py-3 px-6 text-zinc-800">{v.respRate} bpm</td>
                        <td className="py-3 px-6 text-zinc-500 italic">{v.context || "Routine check"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Log Vital Modal */}
            {showLogVitalModal && (
              <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
                <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
                  <h3 className="text-base font-bold text-zinc-900">Log New Vital Reading</h3>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block text-zinc-600 mb-1">Heart Rate (bpm)</label>
                      <input
                        type="number"
                        value={newHeartRate}
                        onChange={(e) => setNewHeartRate(parseInt(e.target.value) || 0)}
                        className="w-full border p-2 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-zinc-600 mb-1">SpO₂ (%)</label>
                      <input
                        type="number"
                        value={newSpO2}
                        onChange={(e) => setNewSpO2(parseInt(e.target.value) || 0)}
                        className="w-full border p-2 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-zinc-600 mb-1">Systolic BP</label>
                      <input
                        type="number"
                        value={newSystolic}
                        onChange={(e) => setNewSystolic(parseInt(e.target.value) || 0)}
                        className="w-full border p-2 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-zinc-600 mb-1">Diastolic BP</label>
                      <input
                        type="number"
                        value={newDiastolic}
                        onChange={(e) => setNewDiastolic(parseInt(e.target.value) || 0)}
                        className="w-full border p-2 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-zinc-600 mb-1">Temp (°F)</label>
                      <input
                        type="number"
                        step="0.1"
                        value={newTemp}
                        onChange={(e) => setNewTemp(parseFloat(e.target.value) || 0)}
                        className="w-full border p-2 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-zinc-600 mb-1">Resp Rate</label>
                      <input
                        type="number"
                        value={newRespRate}
                        onChange={(e) => setNewRespRate(parseInt(e.target.value) || 0)}
                        className="w-full border p-2 rounded-lg"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      onClick={() => setShowLogVitalModal(false)}
                      className="px-4 py-2 bg-zinc-100 text-zinc-700 text-xs font-bold rounded-xl"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleLogVital}
                      className="px-4 py-2 bg-teal-600 text-white text-xs font-bold rounded-xl"
                    >
                      Save Vital Entry
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ==================================================================== */}
        {/* MODULE 4: AI LAB REPORT ANALYZER (#4 Feature) */}
        {/* ==================================================================== */}
        {activeTab === "labs" && (
          <div className="space-y-6">
            <div className="bg-white p-4 rounded-2xl border border-zinc-200/80 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-zinc-900 flex items-center gap-2">
                  <Microscope className="w-4 h-4 text-teal-600" /> AI Diagnostic Lab Report Analyzer
                </h3>
                <p className="text-xs text-zinc-500">
                  Upload & extract values from CBC, Glucose/HbA1c, Lipid profile, KFT, LFT, Urine reports.
                </p>
              </div>

              <button
                onClick={() => setShowAddLabModal(true)}
                className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> Add Lab Report
              </button>
            </div>

            {/* Category Filter Pills */}
            <div className="flex gap-2 overflow-x-auto pb-1 text-xs">
              {["All", "CBC", "Glucose/HbA1c", "Lipid Profile", "Kidney Function (KFT)"].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedLabCategory(cat)}
                  className={cn(
                    "px-3.5 py-1.5 rounded-xl font-bold transition-all",
                    selectedLabCategory === cat
                      ? "bg-zinc-900 text-white shadow-sm"
                      : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
                  )}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Lab Reports Cards */}
            <div className="space-y-6">
              {filteredLabs.map((report) => (
                <div key={report.id} className="bg-white p-6 rounded-2xl border border-zinc-200/80 shadow-sm space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-100 pb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded text-[10px] font-extrabold bg-teal-50 text-teal-700 border border-teal-200 uppercase">
                          {report.category}
                        </span>
                        <h4 className="text-base font-bold text-zinc-900">{report.title}</h4>
                      </div>
                      <p className="text-xs text-zinc-500 mt-0.5">
                        Ordered by {report.orderingPhysician} on <span className="font-mono">{report.date}</span>
                      </p>
                    </div>

                    <span
                      className={cn(
                        "px-3 py-1 rounded-full text-xs font-bold uppercase border self-start sm:self-auto",
                        report.status === "critical" || report.status === "abnormal"
                          ? "bg-amber-50 text-amber-700 border-amber-200"
                          : "bg-emerald-50 text-emerald-700 border-emerald-200"
                      )}
                    >
                      {report.status}
                    </span>
                  </div>

                  {/* Summary Box */}
                  <div className="bg-zinc-50 p-3 rounded-xl border border-zinc-200/80 text-xs text-zinc-800 font-medium">
                    <span className="font-bold text-teal-800">AI Summary: </span>
                    {report.summary}
                  </div>

                  {/* Extracted Tests Table */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-zinc-50 text-zinc-500 uppercase font-semibold text-[10px]">
                        <tr>
                          <th className="py-2.5 px-4">Test Name</th>
                          <th className="py-2.5 px-4">Result Value</th>
                          <th className="py-2.5 px-4">Reference Range</th>
                          <th className="py-2.5 px-4">Status</th>
                          <th className="py-2.5 px-4">Clinical Commentary</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100 font-medium">
                        {report.tests.map((t, idx) => (
                          <tr key={idx} className="hover:bg-zinc-50/80">
                            <td className="py-3 px-4 font-bold text-zinc-900">{t.name}</td>
                            <td className="py-3 px-4 font-mono font-bold text-zinc-800">
                              {t.value} {t.unit}
                            </td>
                            <td className="py-3 px-4 font-mono text-zinc-500">{t.referenceRange}</td>
                            <td className="py-3 px-4">
                              <span
                                className={cn(
                                  "px-2 py-0.5 rounded text-[10px] font-extrabold uppercase",
                                  t.status === "critical"
                                    ? "bg-rose-100 text-rose-800"
                                    : t.status === "high" || t.status === "low"
                                    ? "bg-amber-100 text-amber-800"
                                    : "bg-emerald-100 text-emerald-800"
                                )}
                              >
                                {t.status}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-zinc-600 text-[11px] italic">
                              {t.commentary || "Within expected parameters"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>

            {/* Add Lab Modal */}
            {showAddLabModal && (
              <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
                <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl text-xs">
                  <h3 className="text-base font-bold text-zinc-900">Add Lab Test Entry</h3>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-zinc-600 mb-1">Report Title</label>
                      <input
                        type="text"
                        placeholder="e.g. CBC & Inflammatory Panel"
                        value={newLabTitle}
                        onChange={(e) => setNewLabTitle(e.target.value)}
                        className="w-full border p-2 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-zinc-600 mb-1">Test Name</label>
                      <input
                        type="text"
                        placeholder="e.g. White Blood Cell Count"
                        value={newTestName}
                        onChange={(e) => setNewTestName(e.target.value)}
                        className="w-full border p-2 rounded-lg"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-zinc-600 mb-1">Value</label>
                        <input
                          type="text"
                          placeholder="e.g. 14.8"
                          value={newTestValue}
                          onChange={(e) => setNewTestValue(e.target.value)}
                          className="w-full border p-2 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-zinc-600 mb-1">Unit</label>
                        <input
                          type="text"
                          placeholder="e.g. k/µL"
                          value={newTestUnit}
                          onChange={(e) => setNewTestUnit(e.target.value)}
                          className="w-full border p-2 rounded-lg"
                        />
                      </div>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      onClick={() => setShowAddLabModal(false)}
                      className="px-4 py-2 bg-zinc-100 text-zinc-700 text-xs font-bold rounded-xl"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleAddLabReport}
                      className="px-4 py-2 bg-teal-600 text-white text-xs font-bold rounded-xl"
                    >
                      Save Lab Report
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ==================================================================== */}
        {/* MODULE 5: MEDICATION INTELLIGENCE & DRUG LOOKUP (#5 Feature) */}
        {/* ==================================================================== */}
        {activeTab === "meds" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left: Active Medications List & Reminders */}
            <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-zinc-200/80 shadow-sm space-y-5">
              <h3 className="text-base font-bold text-zinc-900 border-b border-zinc-100 pb-3 flex items-center gap-2">
                <Pill className="w-4 h-4 text-teal-600" /> Active & Past Medications Management
              </h3>

              <div className="space-y-4">
                {patientProfile.medications.map((med) => (
                  <div key={med.id} className="bg-zinc-50 p-5 rounded-xl border border-zinc-200/80 text-xs space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-sm text-zinc-900">{med.name}</span>
                        <span
                          className={cn(
                            "px-2 py-0.5 rounded text-[10px] font-bold uppercase",
                            med.isCurrent ? "bg-emerald-100 text-emerald-800" : "bg-zinc-200 text-zinc-600"
                          )}
                        >
                          {med.isCurrent ? "Active" : "Discontinued"}
                        </span>
                      </div>

                      <button
                        onClick={() =>
                          updatePatientProfile((prev) => ({
                            ...prev,
                            medications: prev.medications.map((m) =>
                              m.id === med.id ? { ...m, remindersEnabled: !m.remindersEnabled } : m
                            ),
                          }))
                        }
                        className={cn(
                          "px-3 py-1 rounded-lg font-bold flex items-center gap-1.5 transition-all text-[11px]",
                          med.remindersEnabled
                            ? "bg-teal-600 text-white"
                            : "bg-zinc-200 text-zinc-700 hover:bg-zinc-300"
                        )}
                      >
                        <Bell className="w-3.5 h-3.5" /> Reminders: {med.remindersEnabled ? "ON" : "OFF"}
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-zinc-700 font-mono text-[11px]">
                      <div>
                        <span className="text-zinc-400 block text-[10px]">Dosage</span>
                        <strong>{med.dosage}</strong>
                      </div>
                      <div>
                        <span className="text-zinc-400 block text-[10px]">Frequency</span>
                        <strong>{med.frequency}</strong>
                      </div>
                      <div>
                        <span className="text-zinc-400 block text-[10px]">Duration</span>
                        <strong>{med.duration}</strong>
                      </div>
                      <div>
                        <span className="text-zinc-400 block text-[10px]">Prescriber</span>
                        <strong>{med.prescriber}</strong>
                      </div>
                    </div>

                    <div className="text-zinc-600">
                      <span className="font-semibold text-zinc-900">Indication: </span>
                      {med.indication}
                    </div>

                    {med.reminderTimes.length > 0 && (
                      <div className="flex items-center gap-2 pt-1">
                        <span className="text-zinc-400 text-[10px] uppercase font-semibold">Scheduled Alarm Times:</span>
                        {med.reminderTimes.map((t, idx) => (
                          <span key={idx} className="px-2 py-0.5 rounded bg-teal-50 text-teal-800 font-mono text-[10px] font-bold border border-teal-200">
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Right: Drug Information Lookup Tool */}
            <div className="bg-white p-6 rounded-2xl border border-zinc-200/80 shadow-sm space-y-4">
              <h3 className="text-base font-bold text-zinc-900 border-b border-zinc-100 pb-3 flex items-center gap-2">
                <Search className="w-4 h-4 text-teal-600" /> Drug Information Lookup Engine
              </h3>

              <div className="space-y-3 text-xs">
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
                  <input
                    type="text"
                    placeholder="Search medication (e.g., Augmentin, Spiriva)..."
                    value={medQuery}
                    onChange={(e) => setMedQuery(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 border rounded-xl"
                  />
                </div>

                <div className="flex gap-1.5 flex-wrap">
                  {Object.keys(drugDatabase).map((key) => (
                    <button
                      key={key}
                      onClick={() => setSelectedDrug(key)}
                      className={cn(
                        "px-2.5 py-1 rounded-lg capitalize font-bold text-[11px] transition-all",
                        selectedDrug === key
                          ? "bg-zinc-900 text-white"
                          : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200"
                      )}
                    >
                      {key}
                    </button>
                  ))}
                </div>

                {drugDatabase[selectedDrug] && (
                  <div className="bg-zinc-50 p-4 rounded-xl border border-zinc-200 space-y-3">
                    <div className="font-bold text-sm text-zinc-900">
                      {drugDatabase[selectedDrug].name}
                    </div>
                    <div className="text-[11px] font-semibold text-teal-700">
                      Class: {drugDatabase[selectedDrug].class}
                    </div>

                    <div className="space-y-1">
                      <div className="font-semibold text-zinc-900 text-[11px]">Indications:</div>
                      <div className="flex flex-wrap gap-1">
                        {drugDatabase[selectedDrug].indications.map((ind, i) => (
                          <span key={i} className="px-2 py-0.5 rounded bg-teal-50 text-teal-800 text-[10px]">
                            {ind}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="font-semibold text-rose-900 text-[11px]">Contraindications:</div>
                      <div className="text-rose-700 text-[11px]">
                        {drugDatabase[selectedDrug].contraindications.join(", ")}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="font-semibold text-zinc-900 text-[11px]">Common Side Effects:</div>
                      <div className="text-zinc-600 text-[11px]">
                        {drugDatabase[selectedDrug].sideEffects.join(", ")}
                      </div>
                    </div>

                    <div className="space-y-1 border-t border-zinc-200 pt-2">
                      <div className="font-semibold text-zinc-900 text-[11px]">Dosage Guidelines:</div>
                      <div className="text-zinc-700 text-[11px] italic">
                        {drugDatabase[selectedDrug].dosageGuidelines}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ==================================================================== */}
        {/* MODULE 6: AI SYMPTOM INTELLIGENCE (#6 Feature) */}
        {/* ==================================================================== */}
        {activeTab === "symptoms" && (
          <div className="bg-white p-6 sm:p-8 rounded-2xl border border-zinc-200/80 shadow-sm space-y-6">
            <div>
              <h3 className="text-base font-bold text-zinc-900 flex items-center gap-2">
                <MessageSquareText className="w-4 h-4 text-teal-600" /> AI Natural Language Symptom Converter
              </h3>
              <p className="text-xs text-zinc-500 mt-0.5">
                Type patient symptoms in natural plain text. CaseTwin converts it into structured clinical data and recommends missing clinician questions.
              </p>
            </div>

            {/* Natural Language Input */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-zinc-800">Natural Language Patient Complaint:</label>
              <textarea
                rows={3}
                value={symptomText}
                onChange={(e) => setSymptomText(e.target.value)}
                placeholder='e.g., "I have had severe cough and fever for five days with chest tightness."'
                className="w-full border border-zinc-300 rounded-xl p-3 text-xs focus:ring-2 focus:ring-zinc-900"
              />
            </div>

            {/* Live Structured Output Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Structured Symptoms Table */}
              <div className="bg-zinc-50 p-5 rounded-xl border border-zinc-200 space-y-3 text-xs">
                <h4 className="font-bold text-zinc-900 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-teal-600" /> Extracted Structured Symptoms
                </h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="bg-zinc-200/70 text-zinc-700 uppercase font-semibold text-[10px]">
                      <tr>
                        <th className="py-2 px-3">Symptom</th>
                        <th className="py-2 px-3">Duration</th>
                        <th className="py-2 px-3">Severity</th>
                        <th className="py-2 px-3">Body System</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 font-medium">
                      {symptomIntel.structuredSymptoms.map((st, idx) => (
                        <tr key={idx}>
                          <td className="py-2.5 px-3 font-bold text-zinc-900">{st.symptom}</td>
                          <td className="py-2.5 px-3 text-teal-700 font-semibold">{st.duration}</td>
                          <td className="py-2.5 px-3">
                            <span
                              className={cn(
                                "px-2 py-0.5 rounded text-[10px] font-extrabold uppercase",
                                st.severity === "Critical" || st.severity === "Severe"
                                  ? "bg-rose-100 text-rose-800"
                                  : "bg-amber-100 text-amber-800"
                              )}
                            >
                              {st.severity}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-zinc-600">{st.bodySystem}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Missing Clinician Info & Follow-up Questions */}
              <div className="bg-amber-50/60 p-5 rounded-xl border border-amber-200 space-y-3 text-xs">
                <h4 className="font-bold text-amber-900 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600" /> Useful Additional Clinician Information
                </h4>
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-amber-900 uppercase">Missing Clinical Parameters:</div>
                  {symptomIntel.missingClinicianInfo.map((info, idx) => (
                    <div key={idx} className="bg-white p-2 rounded border border-amber-200 text-amber-900 font-medium">
                      • {info}
                    </div>
                  ))}
                </div>

                <div className="space-y-1.5 pt-2">
                  <div className="text-[11px] font-semibold text-amber-900 uppercase">Suggested Doctor Follow-up Questions:</div>
                  {symptomIntel.suggestedFollowUpQuestions.map((q, idx) => (
                    <div key={idx} className="bg-amber-100/80 p-2 rounded text-amber-950 font-semibold">
                      💬 "{q}"
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==================================================================== */}
        {/* MODULE 12: HEALTH WELLNESS DASHBOARD (#12 Feature) */}
        {/* ==================================================================== */}
        {activeTab === "wellness" && (
          <div className="bg-white p-6 sm:p-8 rounded-2xl border border-zinc-200/80 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-zinc-100 pb-4">
              <div>
                <h3 className="text-base font-bold text-zinc-900 flex items-center gap-2">
                  <Footprints className="w-4 h-4 text-teal-600" /> Patient Health & Wellness Dashboard
                </h3>
                <p className="text-xs text-zinc-500">
                  Tracks general wellness, lifestyle metrics, activity, and sleep parameters (non-diagnostic).
                </p>
              </div>

              <div className="bg-teal-50 px-4 py-2 rounded-xl border border-teal-200 text-teal-900 font-bold text-xs">
                Overall Wellness Score: {patientProfile.wellness.wellnessScore} / 100
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              <div className="bg-zinc-50 p-5 rounded-2xl border border-zinc-200 space-y-2">
                <div className="flex items-center justify-between font-semibold text-xs text-zinc-600">
                  <span>Sleep Duration</span>
                  <Moon className="w-4 h-4 text-indigo-600" />
                </div>
                <div className="text-2xl font-extrabold text-zinc-900">{patientProfile.wellness.sleepHours} hrs</div>
                <div className="text-[11px] text-zinc-500">Goal: 7-8 hrs nightly</div>
              </div>

              <div className="bg-zinc-50 p-5 rounded-2xl border border-zinc-200 space-y-2">
                <div className="flex items-center justify-between font-semibold text-xs text-zinc-600">
                  <span>Daily Activity</span>
                  <Footprints className="w-4 h-4 text-teal-600" />
                </div>
                <div className="text-2xl font-extrabold text-zinc-900">
                  {patientProfile.wellness.activitySteps.toLocaleString()} steps
                </div>
                <div className="text-[11px] text-zinc-500">Light walking goal: 5,000 steps</div>
              </div>

              <div className="bg-zinc-50 p-5 rounded-2xl border border-zinc-200 space-y-2">
                <div className="flex items-center justify-between font-semibold text-xs text-zinc-600">
                  <span>Hydration</span>
                  <Droplets className="w-4 h-4 text-blue-600" />
                </div>
                <div className="text-2xl font-extrabold text-zinc-900">{patientProfile.wellness.hydrationLiters} L</div>
                <div className="text-[11px] text-zinc-500">Daily target: 2.5 Liters</div>
              </div>

              <div className="bg-zinc-50 p-5 rounded-2xl border border-zinc-200 space-y-2">
                <div className="flex items-center justify-between font-semibold text-xs text-zinc-600">
                  <span>Nutrition Score</span>
                  <Apple className="w-4 h-4 text-emerald-600" />
                </div>
                <div className="text-2xl font-extrabold text-zinc-900">{patientProfile.wellness.nutritionScore} / 100</div>
                <div className="text-[11px] text-zinc-500">Controlled sodium & diabetic regime</div>
              </div>

              <div className="bg-zinc-50 p-5 rounded-2xl border border-zinc-200 space-y-2">
                <div className="flex items-center justify-between font-semibold text-xs text-zinc-600">
                  <span>Current Weight</span>
                  <Weight className="w-4 h-4 text-purple-600" />
                </div>
                <div className="text-2xl font-extrabold text-zinc-900">{patientProfile.wellness.weightKg} kg</div>
                <div className="text-[11px] text-zinc-500">Stable weight trend</div>
              </div>

              <div className="bg-zinc-50 p-5 rounded-2xl border border-zinc-200 space-y-2">
                <div className="flex items-center justify-between font-semibold text-xs text-zinc-600">
                  <span>Vitals Wellness Score</span>
                  <Activity className="w-4 h-4 text-rose-600" />
                </div>
                <div className="text-2xl font-extrabold text-zinc-900">{patientProfile.wellness.vitalsScore} / 100</div>
                <div className="text-[11px] text-zinc-500">Calculated from historical vital bounds</div>
              </div>
            </div>
          </div>
        )}

        {/* ==================================================================== */}
        {/* MODULE 14: APPOINTMENT & FOLLOW-UP MANAGER (#14 Feature) */}
        {/* ==================================================================== */}
        {activeTab === "appointments" && (
          <div className="bg-white p-6 sm:p-8 rounded-2xl border border-zinc-200/80 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-zinc-100 pb-4">
              <div>
                <h3 className="text-base font-bold text-zinc-900 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-teal-600" /> Appointment & Follow-Up Continuous Workflow
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Workflow sequence: Referral → Specialist Visit → Follow-up → New Reports → Updated Patient Timeline.
                </p>
              </div>

              <button
                onClick={() => setShowScheduleApptModal(true)}
                className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold rounded-xl flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> Schedule Specialist Follow-Up
              </button>
            </div>

            {/* Workflow Stepper Diagram (#14) */}
            <div className="bg-zinc-50 p-4 rounded-xl border border-zinc-200 flex flex-wrap items-center justify-between text-xs font-bold text-zinc-700 gap-2">
              <div className="flex items-center gap-1.5 text-teal-700">
                <CheckCircle2 className="w-4 h-4" /> 1. Referral Created
              </div>
              <ChevronRight className="w-4 h-4 text-zinc-400" />
              <div className="flex items-center gap-1.5 text-teal-700">
                <UserCheck className="w-4 h-4" /> 2. Specialist Visit
              </div>
              <ChevronRight className="w-4 h-4 text-zinc-400" />
              <div className="flex items-center gap-1.5 text-amber-700">
                <Clock className="w-4 h-4" /> 3. Scheduled Follow-up
              </div>
              <ChevronRight className="w-4 h-4 text-zinc-400" />
              <div className="flex items-center gap-1.5 text-zinc-500">
                <Microscope className="w-4 h-4" /> 4. New Reports
              </div>
              <ChevronRight className="w-4 h-4 text-zinc-400" />
              <div className="flex items-center gap-1.5 text-zinc-500">
                <Activity className="w-4 h-4" /> 5. Updated Timeline
              </div>
            </div>

            {/* Appointments List */}
            <div className="space-y-4">
              {patientProfile.appointments.map((appt) => (
                <div key={appt.id} className="bg-zinc-50 p-5 rounded-xl border border-zinc-200 space-y-2 text-xs">
                  <div className="flex items-center justify-between font-bold">
                    <div className="flex items-center gap-2">
                      <span className="text-base text-zinc-900">{appt.doctorName}</span>
                      <span className="px-2.5 py-0.5 rounded text-[10px] bg-teal-100 text-teal-800 uppercase font-mono">
                        {appt.specialty}
                      </span>
                    </div>

                    <span
                      className={cn(
                        "px-2.5 py-1 rounded-full text-[11px] font-bold uppercase",
                        appt.status === "Scheduled" ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"
                      )}
                    >
                      {appt.status}
                    </span>
                  </div>

                  <div className="text-zinc-600 font-medium">
                    📍 {appt.facility} • Date: <strong className="text-zinc-900">{appt.date}</strong> at {appt.time}
                  </div>

                  {appt.notes && (
                    <div className="text-zinc-500 italic bg-white p-2.5 rounded border border-zinc-200">
                      "{appt.notes}"
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Schedule Appointment Modal */}
            {showScheduleApptModal && (
              <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
                <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl text-xs">
                  <h3 className="text-base font-bold text-zinc-900">Schedule Specialist Follow-up</h3>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-zinc-600 mb-1">Doctor Name</label>
                      <input
                        type="text"
                        placeholder="e.g. Dr. Sarah Jenkins"
                        value={newApptDoctor}
                        onChange={(e) => setNewApptDoctor(e.target.value)}
                        className="w-full border p-2 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-zinc-600 mb-1">Specialty</label>
                      <select
                        value={newApptSpecialty}
                        onChange={(e) => setNewApptSpecialty(e.target.value)}
                        className="w-full border p-2 rounded-lg"
                      >
                        <option value="Pulmonology & Critical Care">Pulmonology & Critical Care</option>
                        <option value="Interventional Cardiology">Interventional Cardiology</option>
                        <option value="Internal Medicine">Internal Medicine</option>
                        <option value="Infectious Disease">Infectious Disease</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-zinc-600 mb-1">Appointment Date</label>
                      <input
                        type="date"
                        value={newApptDate}
                        onChange={(e) => setNewApptDate(e.target.value)}
                        className="w-full border p-2 rounded-lg"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      onClick={() => setShowScheduleApptModal(false)}
                      className="px-4 py-2 bg-zinc-100 text-zinc-700 text-xs font-bold rounded-xl"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleScheduleAppt}
                      className="px-4 py-2 bg-teal-600 text-white text-xs font-bold rounded-xl"
                    >
                      Confirm Appointment
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
