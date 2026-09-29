import { useState } from "react";
import { useDashboardStore } from "@/store/dashboardStore";
import { AppShell } from "@/components/AppShell";
import { ClinicianReviewCase } from "@/lib/healthcareTypes";
import {
  Users,
  Clock,
  AlertTriangle,
  Send,
  CheckCircle2,
  XCircle,
  Edit3,
  Stethoscope,
  Activity,
  FileText,
  Scan,
  Microscope,
  Sparkles,
  Search,
  Filter,
  ShieldCheck,
  ChevronRight,
  UserCheck,
  History,
  Building2,
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export function DoctorDashboardPage() {
  const { clinicianCases, updateClinicianCase } = useDashboardStore();
  const [selectedCase, setSelectedCase] = useState<ClinicianReviewCase | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Review decision modal state
  const [reviewAction, setReviewAction] = useState<"Accept" | "Modify" | "Reject" | null>(null);
  const [doctorNotes, setDoctorNotes] = useState<string>("");
  const [overrideSpecialty, setOverrideSpecialty] = useState<string>("");
  const [overridePriority, setOverridePriority] = useState<string>("High");

  // Metrics computation
  const pendingCount = clinicianCases.filter((c) => c.status === "Pending AI Review").length;
  const priorityCount = clinicianCases.filter((c) => c.priority === "Critical" || c.priority === "High").length;
  const acceptedCount = clinicianCases.filter((c) => c.status === "Accepted" || c.status === "Modified").length;

  const filteredCases = clinicianCases.filter((c) => {
    const matchesSearch =
      c.patientName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.mrn.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.chiefComplaint.toLowerCase().includes(searchQuery.toLowerCase());

    if (!matchesSearch) return false;
    if (filterStatus === "pending") return c.status === "Pending AI Review";
    if (filterStatus === "priority") return c.priority === "Critical" || c.priority === "High";
    if (filterStatus === "reviewed") return c.status !== "Pending AI Review";
    return true;
  });

  const handleOpenCase = (c: ClinicianReviewCase) => {
    setSelectedCase(c);
    setOverrideSpecialty(c.aiRecommendation.suggestedSpecialty);
    setOverridePriority(c.aiRecommendation.referralPriority);
    setDoctorNotes("");
    setReviewAction(null);
  };

  const handleConfirmDecision = () => {
    if (!selectedCase || !reviewAction) return;

    updateClinicianCase(selectedCase.id, {
      action: reviewAction,
      acceptedSpecialty: reviewAction === "Modify" ? overrideSpecialty : selectedCase.aiRecommendation.suggestedSpecialty,
      acceptedPriority: reviewAction === "Modify" ? overridePriority : selectedCase.aiRecommendation.referralPriority,
      doctorNotes: doctorNotes || (reviewAction === "Accept" ? "Approved AI recommendation after clinical review." : "Reviewed by attending physician."),
      reviewedBy: "Dr. Sarah Jenkins, MD (Attending Physician)",
      reviewedAt: new Date().toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" }),
    });

    // Refresh selected case state
    const updated = clinicianCases.find((c) => c.id === selectedCase.id);
    if (updated) setSelectedCase(updated);
    setReviewAction(null);
  };

  return (
    <AppShell breadcrumb="Doctor Dashboard & Review Portal">
      <div className="space-y-8">
        {/* Top Header & Clinician Title */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-gradient-to-r from-zinc-900 via-zinc-800 to-teal-950 p-6 sm:p-8 rounded-2xl text-white shadow-xl">
          <div>
            <div className="flex items-center gap-2 text-teal-400 font-medium text-xs tracking-wider uppercase mb-1">
              <Stethoscope className="w-4 h-4" /> Clinician Review Suite (Doctor-in-the-Loop)
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Attending Doctor Dashboard</h1>
            <p className="text-zinc-300 text-sm mt-1 max-w-2xl">
              Review AI-synthesized multimodal cases, validate specialist routing recommendations, and sign off on referrals with human-in-the-loop oversight.
            </p>
          </div>
          <div className="flex items-center gap-3 bg-white/10 backdrop-blur-md px-4 py-3 rounded-xl border border-white/10 self-start md:self-auto">
            <UserCheck className="w-8 h-8 text-teal-300" />
            <div>
              <div className="text-xs font-semibold text-zinc-300">Logged in as</div>
              <div className="text-sm font-bold text-white">Dr. Sarah Jenkins, MD</div>
              <div className="text-[11px] text-teal-300">Pulmonology & Critical Care</div>
            </div>
          </div>
        </div>

        {/* 4 Core Clinician Metrics Bar (#9 Feature) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-zinc-200/80 shadow-sm flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-zinc-500 uppercase tracking-wider">Total Patients</div>
              <div className="text-3xl font-extrabold text-zinc-900 mt-1">128</div>
              <div className="text-[12px] text-zinc-500 mt-1">Active case registry</div>
            </div>
            <div className="h-12 w-12 rounded-xl bg-zinc-100 flex items-center justify-center text-zinc-700">
              <Users className="w-6 h-6" />
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-amber-200 shadow-sm flex items-center justify-between relative overflow-hidden">
            <div className="absolute top-0 right-0 w-2 h-full bg-amber-500" />
            <div>
              <div className="text-xs font-medium text-amber-700 uppercase tracking-wider">Pending AI Reviews</div>
              <div className="text-3xl font-extrabold text-amber-900 mt-1">{pendingCount}</div>
              <div className="text-[12px] text-amber-600 mt-1 font-medium">Action required by doctor</div>
            </div>
            <div className="h-12 w-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Clock className="w-6 h-6 animate-pulse" />
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-rose-200 shadow-sm flex items-center justify-between relative overflow-hidden">
            <div className="absolute top-0 right-0 w-2 h-full bg-rose-500" />
            <div>
              <div className="text-xs font-medium text-rose-700 uppercase tracking-wider">Priority Cases</div>
              <div className="text-3xl font-extrabold text-rose-900 mt-1">{priorityCount}</div>
              <div className="text-[12px] text-rose-600 mt-1">High urgency / Critical</div>
            </div>
            <div className="h-12 w-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <AlertTriangle className="w-6 h-6" />
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-emerald-200 shadow-sm flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-emerald-700 uppercase tracking-wider">Active Referrals</div>
              <div className="text-3xl font-extrabold text-emerald-900 mt-1">18</div>
              <div className="text-[12px] text-emerald-600 mt-1">{acceptedCount} approved today</div>
            </div>
            <div className="h-12 w-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Send className="w-6 h-6" />
            </div>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="bg-white p-4 rounded-xl border border-zinc-200/80 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              placeholder="Search patient, MRN, complaint..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs rounded-lg border border-zinc-200 focus:outline-none focus:ring-2 focus:ring-zinc-900"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto">
            <span className="text-xs font-medium text-zinc-400 mr-2 flex items-center gap-1">
              <Filter className="w-3.5 h-3.5" /> Filter:
            </span>
            <button
              onClick={() => setFilterStatus("all")}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-medium transition-all",
                filterStatus === "all" ? "bg-zinc-900 text-white" : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
              )}
            >
              All Cases ({clinicianCases.length})
            </button>
            <button
              onClick={() => setFilterStatus("pending")}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-medium transition-all",
                filterStatus === "pending" ? "bg-amber-600 text-white" : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
              )}
            >
              Pending Review ({pendingCount})
            </button>
            <button
              onClick={() => setFilterStatus("priority")}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-medium transition-all",
                filterStatus === "priority" ? "bg-rose-600 text-white" : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
              )}
            >
              Priority ({priorityCount})
            </button>
            <button
              onClick={() => setFilterStatus("reviewed")}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-medium transition-all",
                filterStatus === "reviewed" ? "bg-emerald-600 text-white" : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
              )}
            >
              Reviewed ({clinicianCases.length - pendingCount})
            </button>
          </div>
        </div>

        {/* Patient Cases Queue Table */}
        <div className="bg-white rounded-2xl border border-zinc-200/80 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-zinc-100 flex items-center justify-between">
            <h2 className="text-base font-bold text-zinc-900 flex items-center gap-2">
              <FileText className="w-4 h-4 text-teal-600" /> Clinician Review Queue
            </h2>
            <span className="text-xs text-zinc-500 font-medium">Click any row to open full case & doctor review</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-zinc-50/80 border-b border-zinc-200/60 text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">
                  <th className="py-3 px-6">Patient Info</th>
                  <th className="py-3 px-6">Chief Complaint</th>
                  <th className="py-3 px-6">Vitals Baseline</th>
                  <th className="py-3 px-6">AI Suggested Specialty</th>
                  <th className="py-3 px-6">Similarity</th>
                  <th className="py-3 px-6">Status</th>
                  <th className="py-3 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 text-xs text-zinc-700">
                {filteredCases.map((c) => (
                  <tr
                    key={c.id}
                    onClick={() => handleOpenCase(c)}
                    className="hover:bg-zinc-50/80 cursor-pointer transition-colors group"
                  >
                    <td className="py-4 px-6 font-medium text-zinc-900">
                      <div className="font-bold text-sm text-zinc-900">{c.patientName}</div>
                      <div className="text-[11px] text-zinc-500">
                        {c.age} yrs, {c.sex} • <span className="font-mono text-zinc-600">{c.mrn}</span>
                      </div>
                    </td>
                    <td className="py-4 px-6 max-w-xs">
                      <p className="line-clamp-2 text-zinc-700 font-medium">{c.chiefComplaint}</p>
                    </td>
                    <td className="py-4 px-6">
                      <div className="text-zinc-600 font-mono text-[11px]">{c.vitalSummary}</div>
                    </td>
                    <td className="py-4 px-6">
                      <div className="font-semibold text-zinc-900">{c.aiRecommendation.suggestedSpecialty}</div>
                      <div className="text-[11px] text-zinc-500">{c.aiRecommendation.topMatchedFacility}</div>
                    </td>
                    <td className="py-4 px-6">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-teal-50 text-teal-700 border border-teal-200">
                        {c.aiRecommendation.similarityScore}% Match
                      </span>
                    </td>
                    <td className="py-4 px-6">
                      {c.status === "Pending AI Review" && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                          <Clock className="w-3 h-3 animate-spin" /> Pending Review
                        </span>
                      )}
                      {c.status === "Accepted" && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3" /> Accepted
                        </span>
                      )}
                      {c.status === "Modified" && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                          <Edit3 className="w-3 h-3" /> Doctor Modified
                        </span>
                      )}
                      {c.status === "Rejected" && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                          <XCircle className="w-3 h-3" /> Rejected
                        </span>
                      )}
                    </td>
                    <td className="py-4 px-6 text-right">
                      <button className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-zinc-900 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors group-hover:bg-zinc-900 group-hover:text-white">
                        Review Case <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Detailed Case & Doctor-in-the-Loop Dialog (#9 & #10 Features) */}
        {selectedCase && (
          <Dialog open={!!selectedCase}>
            <DialogContent onClose={() => setSelectedCase(null)} className="max-w-4xl max-h-[90vh] overflow-y-auto p-0 rounded-2xl">
              <DialogHeader className="p-6 bg-gradient-to-r from-zinc-900 to-zinc-800 text-white rounded-t-2xl">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-teal-500/20 text-teal-300 border border-teal-400/30 uppercase tracking-wider">
                      Patient Case Review & Doctor Sign-off
                    </span>
                    <DialogTitle className="text-2xl font-bold text-white mt-1">
                      {selectedCase.patientName} ({selectedCase.age} y/o {selectedCase.sex})
                    </DialogTitle>
                    <DialogDescription className="text-zinc-300 text-xs mt-0.5">
                      MRN: <span className="font-mono text-teal-300">{selectedCase.mrn}</span> • Added: {selectedCase.dateAdded}
                    </DialogDescription>
                  </div>
                  <span
                    className={cn(
                      "px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border",
                      selectedCase.priority === "Critical"
                        ? "bg-rose-500/20 text-rose-300 border-rose-400/30"
                        : "bg-amber-500/20 text-amber-300 border-amber-400/30"
                    )}
                  >
                    {selectedCase.priority} Priority
                  </span>
                </div>
              </DialogHeader>

              <div className="p-6 space-y-6 bg-zinc-50/50">
                {/* Workflow Stepper Navigation indicator (#9 Feature) */}
                <div className="bg-white p-3 rounded-xl border border-zinc-200/80 flex items-center justify-between text-xs font-medium text-zinc-600">
                  <div className="flex items-center gap-1.5 text-teal-700 font-bold">
                    <History className="w-4 h-4" /> 1. Patient History
                  </div>
                  <ChevronRight className="w-4 h-4 text-zinc-300" />
                  <div className="flex items-center gap-1.5 text-teal-700 font-bold">
                    <Scan className="w-4 h-4" /> 2. Current X-ray
                  </div>
                  <ChevronRight className="w-4 h-4 text-zinc-300" />
                  <div className="flex items-center gap-1.5 text-teal-700 font-bold">
                    <Microscope className="w-4 h-4" /> 3. Labs
                  </div>
                  <ChevronRight className="w-4 h-4 text-zinc-300" />
                  <div className="flex items-center gap-1.5 text-teal-700 font-bold">
                    <Sparkles className="w-4 h-4" /> 4. Similar Cases
                  </div>
                  <ChevronRight className="w-4 h-4 text-zinc-300" />
                  <div className="flex items-center gap-1.5 text-teal-700 font-bold">
                    <ShieldCheck className="w-4 h-4" /> 5. AI Analysis → Referral
                  </div>
                </div>

                {/* 1. Patient History & Chief Complaint */}
                <div className="bg-white p-5 rounded-xl border border-zinc-200/80 space-y-3">
                  <h3 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-teal-600" /> Presenting Complaint & Baseline Vitals
                  </h3>
                  <div className="bg-zinc-50 p-3 rounded-lg text-xs text-zinc-800 font-medium">
                    "{selectedCase.chiefComplaint}"
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="bg-zinc-100/80 p-2.5 rounded-lg">
                      <div className="text-[10px] text-zinc-500 uppercase font-semibold">Vitals Summary</div>
                      <div className="font-mono font-semibold text-zinc-900 mt-0.5">{selectedCase.vitalSummary}</div>
                    </div>
                    <div className="bg-zinc-100/80 p-2.5 rounded-lg">
                      <div className="text-[10px] text-zinc-500 uppercase font-semibold">Matched Facility</div>
                      <div className="font-semibold text-zinc-900 mt-0.5">{selectedCase.aiRecommendation.topMatchedFacility}</div>
                    </div>
                    <div className="bg-zinc-100/80 p-2.5 rounded-lg">
                      <div className="text-[10px] text-zinc-500 uppercase font-semibold">Multimodal Similarity</div>
                      <div className="font-bold text-teal-700 mt-0.5">{selectedCase.aiRecommendation.similarityScore}% Match</div>
                    </div>
                    <div className="bg-zinc-100/80 p-2.5 rounded-lg">
                      <div className="text-[10px] text-zinc-500 uppercase font-semibold">Review Status</div>
                      <div className="font-bold text-zinc-900 mt-0.5">{selectedCase.status}</div>
                    </div>
                  </div>
                </div>

                {/* 2 & 3. X-Ray & Lab Summaries */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {selectedCase.xrayUrl && (
                    <div className="bg-white p-4 rounded-xl border border-zinc-200/80 space-y-2">
                      <h4 className="text-xs font-bold text-zinc-900 flex items-center gap-1.5">
                        <Scan className="w-4 h-4 text-teal-600" /> Current Radiograph (Chest X-ray)
                      </h4>
                      <div className="relative h-40 rounded-lg overflow-hidden border border-zinc-200 bg-black flex items-center justify-center">
                        <img src={selectedCase.xrayUrl} alt="Chest Xray" className="object-cover h-full w-full opacity-90" />
                        <div className="absolute bottom-2 left-2 bg-black/70 backdrop-blur-md px-2 py-1 rounded text-[10px] text-white font-mono">
                          AP View • Consolidation Detected
                        </div>
                      </div>
                      <p className="text-[11px] text-zinc-600 bg-zinc-50 p-2 rounded border border-zinc-100">
                        <span className="font-semibold text-zinc-900">Impression:</span> {selectedCase.xrayImpression}
                      </p>
                    </div>
                  )}

                  <div className="bg-white p-4 rounded-xl border border-zinc-200/80 space-y-2">
                    <h4 className="text-xs font-bold text-zinc-900 flex items-center gap-1.5">
                      <Microscope className="w-4 h-4 text-teal-600" /> Lab Findings & Markers
                    </h4>
                    <div className="bg-amber-50/80 p-3 rounded-lg border border-amber-200 text-xs text-amber-900 font-medium">
                      {selectedCase.labSummary}
                    </div>
                    <div className="space-y-1.5 pt-1">
                      <div className="text-[11px] font-semibold text-zinc-500 uppercase">Key AI Identified Risk Factors:</div>
                      {selectedCase.aiRecommendation.keyRiskFactors.map((rf, idx) => (
                        <div key={idx} className="flex items-center gap-2 text-xs text-zinc-700 bg-zinc-50 px-2.5 py-1.5 rounded border border-zinc-200/60">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span>{rf}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 4 & 5. DOCTOR-IN-THE-LOOP REVIEW CARD (#10 Feature) */}
                <div className="bg-gradient-to-br from-zinc-900 via-zinc-800 to-teal-950 p-6 rounded-2xl text-white shadow-xl space-y-5 border border-teal-500/30">
                  <div className="flex items-center justify-between border-b border-white/10 pb-4">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-teal-400" />
                      <div>
                        <h3 className="text-base font-bold text-white">AI Multimodal Recommendation</h3>
                        <p className="text-xs text-zinc-300">MedGemma Multimodal Twin Analysis & Specialist Routing</p>
                      </div>
                    </div>
                    <span className="px-3 py-1 rounded-full text-xs font-bold bg-teal-500/20 text-teal-300 border border-teal-400/30">
                      {selectedCase.aiRecommendation.similarityScore}% Similarity Match
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                    <div className="bg-white/10 p-3 rounded-xl border border-white/10">
                      <div className="text-[11px] text-zinc-400 font-semibold uppercase">Suggested Specialty</div>
                      <div className="text-sm font-bold text-white mt-1">{selectedCase.aiRecommendation.suggestedSpecialty}</div>
                    </div>
                    <div className="bg-white/10 p-3 rounded-xl border border-white/10">
                      <div className="text-[11px] text-zinc-400 font-semibold uppercase">Referral Priority</div>
                      <div className="text-sm font-bold text-amber-300 mt-1">{selectedCase.aiRecommendation.referralPriority}</div>
                    </div>
                    <div className="bg-white/10 p-3 rounded-xl border border-white/10">
                      <div className="text-[11px] text-zinc-400 font-semibold uppercase">Target Health System</div>
                      <div className="text-sm font-bold text-white mt-1">{selectedCase.aiRecommendation.topMatchedFacility}</div>
                    </div>
                  </div>

                  {/* Doctor Actions: [ Accept ] [ Modify ] [ Reject ] */}
                  <div className="pt-2">
                    <div className="text-xs font-semibold text-zinc-300 uppercase tracking-wider mb-3">
                      Doctor Review Action (Human-in-the-Loop Sign-off):
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        onClick={() => setReviewAction("Accept")}
                        className={cn(
                          "px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition-all shadow-md",
                          reviewAction === "Accept"
                            ? "bg-emerald-500 text-white ring-2 ring-emerald-300"
                            : "bg-emerald-600/30 text-emerald-200 border border-emerald-500/40 hover:bg-emerald-600/50"
                        )}
                      >
                        <CheckCircle2 className="w-4 h-4" /> [ Accept AI Recommendation ]
                      </button>

                      <button
                        onClick={() => setReviewAction("Modify")}
                        className={cn(
                          "px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition-all shadow-md",
                          reviewAction === "Modify"
                            ? "bg-blue-500 text-white ring-2 ring-blue-300"
                            : "bg-blue-600/30 text-blue-200 border border-blue-500/40 hover:bg-blue-600/50"
                        )}
                      >
                        <Edit3 className="w-4 h-4" /> [ Modify Routing / Priority ]
                      </button>

                      <button
                        onClick={() => setReviewAction("Reject")}
                        className={cn(
                          "px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition-all shadow-md",
                          reviewAction === "Reject"
                            ? "bg-rose-500 text-white ring-2 ring-rose-300"
                            : "bg-rose-600/30 text-rose-200 border border-rose-500/40 hover:bg-rose-600/50"
                        )}
                      >
                        <XCircle className="w-4 h-4" /> [ Reject AI Plan ]
                      </button>
                    </div>

                    {/* Modification Fields */}
                    {reviewAction === "Modify" && (
                      <div className="mt-4 p-4 rounded-xl bg-white/10 border border-white/20 space-y-3 text-xs">
                        <div className="font-bold text-teal-300">Doctor Custom Adjustments:</div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] text-zinc-300 mb-1">Override Specialty</label>
                            <input
                              type="text"
                              value={overrideSpecialty}
                              onChange={(e) => setOverrideSpecialty(e.target.value)}
                              className="w-full bg-zinc-900/90 border border-zinc-700 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:ring-1 focus:ring-teal-400"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] text-zinc-300 mb-1">Override Priority</label>
                            <select
                              value={overridePriority}
                              onChange={(e) => setOverridePriority(e.target.value)}
                              className="w-full bg-zinc-900/90 border border-zinc-700 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:ring-1 focus:ring-teal-400"
                            >
                              <option value="Critical">Critical Priority</option>
                              <option value="High">High Priority</option>
                              <option value="Moderate">Moderate Priority</option>
                              <option value="Routine">Routine Priority</option>
                            </select>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Doctor Feedback Notes Input */}
                    {reviewAction && (
                      <div className="mt-4 space-y-2">
                        <label className="block text-xs font-semibold text-zinc-200">
                          Attending Physician Notes & Feedback Rationale:
                        </label>
                        <textarea
                          rows={3}
                          placeholder="Enter clinical rationale, special transfer instructions, or system feedback..."
                          value={doctorNotes}
                          onChange={(e) => setDoctorNotes(e.target.value)}
                          className="w-full bg-zinc-900/90 border border-zinc-700 rounded-xl p-3 text-xs text-white focus:outline-none focus:ring-2 focus:ring-teal-400 placeholder-zinc-500"
                        />
                        <button
                          onClick={handleConfirmDecision}
                          className="w-full py-2.5 rounded-xl font-bold text-xs bg-teal-500 hover:bg-teal-400 text-zinc-950 transition-all shadow-lg flex items-center justify-center gap-2 mt-2"
                        >
                          <CheckCircle2 className="w-4 h-4" /> Save Doctor Decision & Log Feedback
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Audit Trail Log */}
                  {selectedCase.reviewDecision && (
                    <div className="bg-emerald-950/40 p-4 rounded-xl border border-emerald-500/30 text-xs space-y-1">
                      <div className="font-bold text-emerald-400 flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4" /> Recorded Audit Trail & Physician Sign-Off
                      </div>
                      <div className="text-zinc-300">
                        <span className="font-semibold text-white">Action:</span> {selectedCase.reviewDecision.action} •{" "}
                        <span className="font-semibold text-white">Specialty:</span> {selectedCase.reviewDecision.acceptedSpecialty}
                      </div>
                      <div className="text-zinc-300">
                        <span className="font-semibold text-white">Doctor Rationale:</span> "{selectedCase.reviewDecision.doctorNotes}"
                      </div>
                      <div className="text-[11px] text-teal-400/80 pt-1 font-mono">
                        Signed by {selectedCase.reviewDecision.reviewedBy} on {selectedCase.reviewDecision.reviewedAt}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </DialogContent>
          </Dialog>
        )}
      </div>
    </AppShell>
  );
}
