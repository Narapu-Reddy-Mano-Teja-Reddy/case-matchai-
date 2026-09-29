import { useState } from "react";
import { useDashboardStore } from "@/store/dashboardStore";
import { AppShell } from "@/components/AppShell";
import { generateFHIRResources } from "@/lib/healthcareData";
import {
  User,
  HeartPulse,
  Clock,
  FileText,
  Scan,
  Microscope,
  Pill,
  GitFork,
  Code2,
  Copy,
  Download,
  Check,
  Calendar,
  AlertTriangle,
  ChevronRight,
  TrendingDown,
  Sparkles,
  Shield,
  Activity,
  Plus,
} from "lucide-react";
import { cn } from "@/lib/utils";

export function PatientPHRPage() {
  const { patientProfile, updatePatientProfile } = useDashboardStore();
  const [activeTab, setActiveTab] = useState<"timeline" | "profile" | "family" | "fhir">("timeline");
  const [copiedFhir, setCopiedFhir] = useState<boolean>(false);
  const [fhirCategory, setFhirCategory] = useState<keyof ReturnType<typeof generateFHIRResources>>("patient");

  // New family member input modal state
  const [newRelation, setNewRelation] = useState<string>("Father");
  const [newCondition, setNewCondition] = useState<string>("");
  const [showAddFamily, setShowAddFamily] = useState<boolean>(false);

  const fhirData = generateFHIRResources(patientProfile);

  const handleCopyFHIR = () => {
    navigator.clipboard.writeText(JSON.stringify(fhirData[fhirCategory], null, 2));
    setCopiedFhir(true);
    setTimeout(() => setCopiedFhir(false), 2000);
  };

  const handleDownloadFHIR = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(fhirData, null, 2));
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `FHIR_R4_${patientProfile.mrn}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const handleAddFamilyMember = () => {
    if (!newCondition) return;
    updatePatientProfile((prev) => ({
      ...prev,
      familyHistory: [
        ...prev.familyHistory,
        {
          id: `fam-${Date.now()}`,
          relation: newRelation as any,
          conditions: [newCondition],
          notes: "Recorded via patient portal intake",
          geneticRiskTags: [newCondition + " Risk"],
        },
      ],
    }));
    setNewCondition("");
    setShowAddFamily(false);
  };

  return (
    <AppShell breadcrumb="Personal Health Record & Timeline">
      <div className="space-y-8">
        {/* Header Summary Banner (#8 Feature) */}
        <div className="bg-gradient-to-r from-zinc-900 via-zinc-800 to-teal-950 p-6 sm:p-8 rounded-2xl text-white shadow-xl flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="flex items-center gap-5">
            <div className="h-20 w-20 rounded-2xl bg-teal-500/20 border border-teal-400/30 flex items-center justify-center text-teal-300 shadow-inner shrink-0">
              <User className="w-10 h-10" />
            </div>
            <div>
              <div className="flex items-center gap-2 text-teal-400 text-xs font-semibold uppercase tracking-wider">
                <Shield className="w-3.5 h-3.5" /> Unified Patient Profile (PHR)
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white mt-1">
                {patientProfile.name}
              </h1>
              <div className="text-xs text-zinc-300 font-mono mt-1 flex flex-wrap items-center gap-3">
                <span>MRN: <strong className="text-teal-300">{patientProfile.mrn}</strong></span>
                <span>•</span>
                <span>{patientProfile.age} yrs, {patientProfile.sex}</span>
                <span>•</span>
                <span>Blood Type: <strong className="text-rose-300">{patientProfile.bloodType}</strong></span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setActiveTab("fhir")}
              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-semibold text-white flex items-center gap-2 transition-all"
            >
              <Code2 className="w-4 h-4 text-teal-300" /> Export FHIR R4 JSON
            </button>
          </div>
        </div>

        {/* Tab Navigation (#8, #11, #13, #15 Features) */}
        <div className="flex border-b border-zinc-200/80 space-x-1 sm:space-x-4 overflow-x-auto pb-1">
          <button
            onClick={() => setActiveTab("timeline")}
            className={cn(
              "px-4 py-2.5 text-xs font-bold rounded-xl transition-all flex items-center gap-2 shrink-0",
              activeTab === "timeline" ? "bg-zinc-900 text-white shadow-md" : "text-zinc-600 hover:bg-zinc-100"
            )}
          >
            <Clock className="w-4 h-4 text-teal-400" /> 11. Patient Health Timeline
          </button>
          <button
            onClick={() => setActiveTab("profile")}
            className={cn(
              "px-4 py-2.5 text-xs font-bold rounded-xl transition-all flex items-center gap-2 shrink-0",
              activeTab === "profile" ? "bg-zinc-900 text-white shadow-md" : "text-zinc-600 hover:bg-zinc-100"
            )}
          >
            <User className="w-4 h-4 text-teal-400" /> 8. Unified Health Record
          </button>
          <button
            onClick={() => setActiveTab("family")}
            className={cn(
              "px-4 py-2.5 text-xs font-bold rounded-xl transition-all flex items-center gap-2 shrink-0",
              activeTab === "family" ? "bg-zinc-900 text-white shadow-md" : "text-zinc-600 hover:bg-zinc-100"
            )}
          >
            <GitFork className="w-4 h-4 text-teal-400" /> 13. Family Health History
          </button>
          <button
            onClick={() => setActiveTab("fhir")}
            className={cn(
              "px-4 py-2.5 text-xs font-bold rounded-xl transition-all flex items-center gap-2 shrink-0",
              activeTab === "fhir" ? "bg-zinc-900 text-white shadow-md" : "text-zinc-600 hover:bg-zinc-100"
            )}
          >
            <Code2 className="w-4 h-4 text-teal-400" /> 15. FHIR-Based Records
          </button>
        </div>

        {/* TAB 1: PATIENT HEALTH TIMELINE & AI DELTA (#11 Feature) */}
        {activeTab === "timeline" && (
          <div className="space-y-6">
            {/* AI Comparative Delta Header Banner */}
            <div className="bg-gradient-to-r from-teal-900 via-zinc-900 to-zinc-900 p-6 rounded-2xl text-white border border-teal-500/30 shadow-lg space-y-3">
              <div className="flex items-center gap-2 text-teal-300 font-bold text-xs uppercase tracking-wider">
                <Sparkles className="w-4 h-4" /> Longitudinal AI Delta Analysis (2024 - 2026)
              </div>
              <h3 className="text-lg font-bold text-white">Comparative Clinical Progression Summary</h3>
              <p className="text-xs text-zinc-300 leading-relaxed">
                CaseTwin's AI engine automatically cross-references current encounter parameters with historical patient baselines.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                <div className="bg-white/10 p-3 rounded-xl border border-white/10 text-xs">
                  <div className="text-zinc-400 text-[10px] font-semibold">SpO2 Baseline Comparison</div>
                  <div className="font-bold text-rose-300 mt-1 flex items-center gap-1">
                    <TrendingDown className="w-3.5 h-3.5" /> 91% (Current) vs 96% (2025 Baseline)
                  </div>
                  <div className="text-[11px] text-zinc-300 mt-0.5">-5% drop detected</div>
                </div>

                <div className="bg-white/10 p-3 rounded-xl border border-white/10 text-xs">
                  <div className="text-zinc-400 text-[10px] font-semibold">WBC Inflammatory Delta</div>
                  <div className="font-bold text-amber-300 mt-1">14.8 k/µL vs 7.2 k/µL (2025)</div>
                  <div className="text-[11px] text-zinc-300 mt-0.5">Acute +105% leukocytosis</div>
                </div>

                <div className="bg-white/10 p-3 rounded-xl border border-white/10 text-xs">
                  <div className="text-zinc-400 text-[10px] font-semibold">Radiological Change</div>
                  <div className="font-bold text-white mt-1">New Right Lower Consolidation</div>
                  <div className="text-[11px] text-zinc-300 mt-0.5">Absent in July 2025 radiograph</div>
                </div>
              </div>
            </div>

            {/* Visual Year-by-Year Timeline Flow */}
            <div className="bg-white p-6 sm:p-8 rounded-2xl border border-zinc-200/80 shadow-sm space-y-8">
              <div className="flex items-center justify-between border-b border-zinc-100 pb-4">
                <h3 className="text-base font-bold text-zinc-900 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-teal-600" /> Multi-Year Patient Healthcare Timeline
                </h3>
                <span className="text-xs font-semibold text-zinc-500 font-mono">2024 ─── 2025 ─── 2026</span>
              </div>

              {/* Node Timeline Visualizer */}
              <div className="relative border-l-2 border-teal-500/40 ml-4 sm:ml-8 pl-6 space-y-8">
                {patientProfile.timeline.map((event, idx) => (
                  <div key={event.id} className="relative group">
                    {/* Node Dot */}
                    <div className="absolute -left-[31px] top-1 h-5 w-5 rounded-full bg-zinc-900 border-4 border-teal-400 shadow-md group-hover:scale-125 transition-transform" />

                    <div className="bg-zinc-50 hover:bg-teal-50/40 p-5 rounded-xl border border-zinc-200/80 transition-all space-y-2 shadow-sm">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-zinc-900 text-white uppercase">
                            {event.year}
                          </span>
                          <span className="text-xs font-bold text-teal-800">{event.date}</span>
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-zinc-200 text-zinc-700">
                            {event.type}
                          </span>
                        </div>
                      </div>

                      <h4 className="text-sm font-bold text-zinc-900">{event.title}</h4>
                      <p className="text-xs text-zinc-700">{event.summary}</p>

                      <div className="text-[11px] text-zinc-500 bg-white p-2.5 rounded-lg border border-zinc-200/60 font-mono">
                        {event.details}
                      </div>

                      {event.comparativeDelta && (
                        <div className="bg-amber-50 p-2.5 rounded-lg border border-amber-200 text-[11px] text-amber-900 font-semibold flex items-center gap-2">
                          <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span>AI Longitudinal Delta: {event.comparativeDelta}</span>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: UNIFIED HEALTH RECORD (#8 Feature) */}
        {activeTab === "profile" && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Left Demographics Card */}
            <div className="bg-white p-6 rounded-2xl border border-zinc-200/80 shadow-sm space-y-6">
              <h3 className="text-sm font-bold text-zinc-900 border-b border-zinc-100 pb-3 flex items-center gap-2">
                <User className="w-4 h-4 text-teal-600" /> Patient Profile Overview
              </h3>

              <div className="space-y-3 text-xs">
                <div>
                  <span className="text-zinc-500 block">Primary Physician</span>
                  <span className="font-semibold text-zinc-900">{patientProfile.primaryPhysician}</span>
                </div>
                <div>
                  <span className="text-zinc-500 block">Emergency Contact</span>
                  <span className="font-semibold text-zinc-900">{patientProfile.emergencyContact}</span>
                </div>
                <div>
                  <span className="text-zinc-500 block">Phone</span>
                  <span className="font-semibold text-zinc-900">{patientProfile.contactNumber}</span>
                </div>
                <div>
                  <span className="text-zinc-500 block">Smoking Status</span>
                  <span className="font-semibold text-zinc-900">{patientProfile.lifestyle.smoking}</span>
                </div>
              </div>

              <div className="border-t border-zinc-100 pt-4 space-y-2">
                <h4 className="text-xs font-bold text-zinc-900">Allergies & Contraindications:</h4>
                <div className="flex flex-wrap gap-1.5">
                  {patientProfile.allergies.map((alg, i) => (
                    <span key={i} className="px-2.5 py-1 rounded-md text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                      {alg}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Center & Right Comprehensive Records */}
            <div className="md:col-span-2 space-y-6">
              {/* Medical History */}
              <div className="bg-white p-6 rounded-2xl border border-zinc-200/80 shadow-sm space-y-3">
                <h3 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-teal-600" /> Chronic Conditions & Medical History
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {patientProfile.medicalHistory.map((mh, idx) => (
                    <div key={idx} className="bg-zinc-50 p-3 rounded-xl border border-zinc-200/80 text-xs font-semibold text-zinc-800 flex items-center gap-2">
                      <Check className="w-4 h-4 text-teal-600 shrink-0" />
                      <span>{mh}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Lab Reports Overview */}
              <div className="bg-white p-6 rounded-2xl border border-zinc-200/80 shadow-sm space-y-4">
                <h3 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
                  <Microscope className="w-4 h-4 text-teal-600" /> Laboratory Diagnostic Reports
                </h3>
                <div className="space-y-3">
                  {patientProfile.labReports.map((lab) => (
                    <div key={lab.id} className="bg-zinc-50 p-4 rounded-xl border border-zinc-200/80 text-xs space-y-2">
                      <div className="flex items-center justify-between font-bold">
                        <span className="text-zinc-900">{lab.title}</span>
                        <span className="text-zinc-500 font-mono">{lab.date}</span>
                      </div>
                      <p className="text-zinc-600">{lab.summary}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: FAMILY HEALTH HISTORY TREE (#13 Feature) */}
        {activeTab === "family" && (
          <div className="bg-white p-6 sm:p-8 rounded-2xl border border-zinc-200/80 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-zinc-100 pb-4">
              <div>
                <h3 className="text-base font-bold text-zinc-900 flex items-center gap-2">
                  <GitFork className="w-4 h-4 text-teal-600" /> Family Health Tree & Hereditary Risk Matrix
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Visualizes multi-generational medical history to calculate inherited disease predispositions.
                </p>
              </div>

              <button
                onClick={() => setShowAddFamily(!showAddFamily)}
                className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold flex items-center gap-1.5 self-start"
              >
                <Plus className="w-4 h-4" /> Add Family Condition
              </button>
            </div>

            {/* Add Family History Form */}
            {showAddFamily && (
              <div className="bg-zinc-50 p-4 rounded-xl border border-zinc-200 space-y-3 text-xs">
                <div className="font-bold text-zinc-900">Record New Family History Entry:</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-zinc-600 mb-1">Relation</label>
                    <select
                      value={newRelation}
                      onChange={(e) => setNewRelation(e.target.value)}
                      className="w-full border border-zinc-300 rounded-lg p-2 text-xs"
                    >
                      <option value="Father">Father</option>
                      <option value="Mother">Mother</option>
                      <option value="Paternal Grandfather">Paternal Grandfather</option>
                      <option value="Paternal Grandmother">Paternal Grandmother</option>
                      <option value="Maternal Grandfather">Maternal Grandfather</option>
                      <option value="Maternal Grandmother">Maternal Grandmother</option>
                      <option value="Sibling">Sibling</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-zinc-600 mb-1">Medical Condition</label>
                    <input
                      type="text"
                      placeholder="e.g., Hypertension, Type 2 Diabetes"
                      value={newCondition}
                      onChange={(e) => setNewCondition(e.target.value)}
                      className="w-full border border-zinc-300 rounded-lg p-2 text-xs"
                    />
                  </div>
                </div>
                <button
                  onClick={handleAddFamilyMember}
                  className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-lg font-bold text-xs"
                >
                  Save to Family Tree
                </button>
              </div>
            )}

            {/* Family Tree Graphic Hierarchy (#13 Feature) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {patientProfile.familyHistory.map((fm) => (
                <div key={fm.id} className="bg-zinc-50 p-5 rounded-xl border border-zinc-200/80 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-sm text-zinc-900">{fm.relation}</span>
                    {fm.ageOrAgeAtDeath && (
                      <span className="text-xs font-mono text-zinc-500">Age: {fm.ageOrAgeAtDeath}</span>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-zinc-500 uppercase">Diagnosed Conditions:</div>
                    <div className="flex flex-wrap gap-1.5">
                      {fm.conditions.map((c, i) => (
                        <span key={i} className="px-2.5 py-1 rounded-md text-xs font-bold bg-amber-50 text-amber-900 border border-amber-200">
                          {c}
                        </span>
                      ))}
                    </div>
                  </div>

                  <p className="text-xs text-zinc-600 italic bg-white p-2 rounded border border-zinc-100">
                    "{fm.notes}"
                  </p>

                  <div className="flex flex-wrap gap-1">
                    {fm.geneticRiskTags.map((tag, i) => (
                      <span key={i} className="px-2 py-0.5 rounded text-[10px] font-semibold bg-zinc-200 text-zinc-700">
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: FHIR-BASED HEALTH RECORDS (#15 Feature) */}
        {activeTab === "fhir" && (
          <div className="bg-white p-6 sm:p-8 rounded-2xl border border-zinc-200/80 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-zinc-100 pb-4">
              <div>
                <h3 className="text-base font-bold text-zinc-900 flex items-center gap-2">
                  <Code2 className="w-4 h-4 text-teal-600" /> HL7 FHIR Release 4 (R4) Interoperability Suite
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Standardized JSON representation for EHR/EMR exchange (Patient, Observation, DiagnosticReport, MedicationRequest, ImagingStudy).
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleCopyFHIR}
                  className="px-3.5 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-xs font-bold flex items-center gap-1.5"
                >
                  {copiedFhir ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  {copiedFhir ? "Copied JSON!" : "Copy Resource"}
                </button>
                <button
                  onClick={handleDownloadFHIR}
                  className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <Download className="w-4 h-4" /> Download Bundle
                </button>
              </div>
            </div>

            {/* FHIR Resource Selector Tabs */}
            <div className="flex gap-2 overflow-x-auto pb-1 text-xs">
              {(["patient", "observation", "diagnosticReport", "medicationRequest", "imagingStudy", "condition", "serviceRequest"] as const).map((cat) => (
                <button
                  key={cat}
                  onClick={() => setFhirCategory(cat)}
                  className={cn(
                    "px-3 py-1.5 rounded-lg font-mono font-semibold transition-all uppercase text-[11px]",
                    fhirCategory === cat ? "bg-zinc-900 text-white" : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
                  )}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Code Inspector Block */}
            <div className="bg-zinc-950 p-5 rounded-2xl font-mono text-xs text-teal-300 overflow-x-auto shadow-inner max-h-[500px] border border-zinc-800">
              <pre>{JSON.stringify(fhirData[fhirCategory], null, 2)}</pre>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
