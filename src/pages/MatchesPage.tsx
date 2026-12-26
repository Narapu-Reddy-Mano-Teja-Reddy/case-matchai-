import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Building2,
  FileText,
  MessageCircle,
  Search,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  User,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { apiFetch } from "@/lib/v2Api";

interface ReferenceCase {
  case_id: string;
  patient_name: string;
  diagnosis: string;
  age_years: number;
  sex: string;
  view_position: string;
  modality: string;
  chief_complaint: string;
  hpi: string;
  findings: Record<string, any>;
  comorbidities: string[];
  outcome: string;
  outcome_detail: string;
  facility: string;
  year: number;
  ref_code: string;
  source_note: string;
}

export function MatchesPage() {
  const navigate = useNavigate();
  const [cases, setCases] = useState<ReferenceCase[]>([]);
  const [total, setTotal] = useState(0);
  const [diagnoses, setDiagnoses] = useState<string[]>([]);
  const [facilities, setFacilities] = useState<string[]>([]);
  const [selected, setSelected] = useState<ReferenceCase | null>(null);

  const [dxFilter, setDxFilter] = useState("all");
  const [facFilter, setFacFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Feedback state
  const [fbSent, setFbSent] = useState<Record<string, number>>({});
  // Twin Q&A state (Classic Engine feature)
  const [chatQ, setChatQ] = useState("");
  const [chatReply, setChatReply] = useState<string | null>(null);
  const [chatLoading, setChatLoading] = useState(false);

  const loadCases = async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ limit: "80" });
      if (dxFilter !== "all") qs.set("diagnosis", dxFilter);
      if (facFilter !== "all") qs.set("facility", facFilter);
      if (search.trim()) qs.set("search", search.trim());
      const res = await apiFetch<{
        cases: ReferenceCase[];
        total: number;
        diagnoses: string[];
        facilities: string[];
      }>(`/api/v2/cases?${qs.toString()}`);
      setCases(res.cases || []);
      setTotal(res.total || 0);
      setDiagnoses(res.diagnoses || []);
      setFacilities(res.facilities || []);
      if (res.cases?.length) {
        setSelected((prev) => (prev && res.cases.some((c) => c.case_id === prev.case_id) ? prev : res.cases[0]));
      } else {
        setSelected(null);
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCases();
  }, [dxFilter, facFilter]);

  const handleFeedback = async (c: ReferenceCase, rating: 1 | -1) => {
    try {
      await apiFetch("/api/v2/feedback", {
        method: "POST",
        body: JSON.stringify({
          matched_case_id: c.case_id,
          matched_diagnosis: c.diagnosis,
          rating,
          comment: `Rated from Matches Browser (${c.facility})`,
        }),
      });
      setFbSent((prev) => ({ ...prev, [c.case_id]: rating }));
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleAskTwin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !chatQ.trim()) return;
    setChatLoading(true);
    setChatReply(null);
    try {
      const fd = new FormData();
      fd.append("query", chatQ);
      fd.append("case_text", selected.hpi);
      const res = await fetch(
        `${import.meta.env.VITE_API_URL ?? "http://localhost:8000"}/chat_twin`,
        { method: "POST", body: fd }
      );
      const data = await res.json();
      setChatReply(data.reply || "AI reasoning engine is not configured in this environment.");
    } catch {
      setChatReply("Could not reach the MedGemma chat engine. Review the structured findings and outcome above.");
    } finally {
      setChatLoading(false);
    }
  };

  const sendToMemo = (c: ReferenceCase) => {
    navigate("/memo", {
      state: {
        twinCase: c,
      },
    });
  };

  const activeFindings = (c: ReferenceCase) => {
    const out: string[] = [];
    const lungs = c.findings?.lungs || {};
    const pleura = c.findings?.pleura || {};
    const cardio = c.findings?.cardiomediastinal || {};
    if (lungs.consolidation_present === "yes") out.push("Consolidation");
    if (lungs.edema_present === "yes") out.push("Pulmonary Edema");
    if (lungs.atelectasis_present === "yes") out.push("Atelectasis");
    if (pleura.effusion_present === "yes") out.push("Pleural Effusion");
    if (pleura.pneumothorax_present === "yes") out.push("Pneumothorax");
    if (cardio.cardiomegaly === "yes") out.push("Cardiomegaly");
    return out;
  };

  return (
    <AppShell breadcrumb="Matches — Historical Case Twins">
      <div className="space-y-5">
        {/* Filter Bar */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3 dark:bg-slate-900 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900 dark:text-white">
                <Sparkles className="h-5 w-5 text-blue-600" /> Matched Case Twins Explorer
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Showing {cases.length} of <strong>{total}</strong> anonymized chest reference cases across AP &amp; Telangana hospitals.
              </p>
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-4">
            <select className="mr-select" value={dxFilter} onChange={(e) => setDxFilter(e.target.value)}>
              <option value="all">All Chest Findings</option>
              {diagnoses.map((dx) => (
                <option key={dx} value={dx}>{dx}</option>
              ))}
            </select>
            <select className="mr-select" value={facFilter} onChange={(e) => setFacFilter(e.target.value)}>
              <option value="all">All Hospitals (14)</option>
              {facilities.map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
            <div className="sm:col-span-2 flex gap-2">
              <input
                className="mr-input flex-1"
                placeholder="Search by patient name, symptom, finding, or hospital..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && loadCases()}
              />
              <button
                onClick={loadCases}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Search className="h-4 w-4" /> Search
              </button>
            </div>
          </div>
          {error && <p className="text-xs text-red-600">{error}</p>}
        </section>

        {/* Classic 2-Panel Match Explorer */}
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Left: Ranked Case List */}
          <div className="lg:col-span-5 max-h-[680px] overflow-y-auto space-y-2.5 pr-1">
            {loading && <div className="rounded-xl bg-white p-6 text-center text-xs text-slate-500 border border-slate-200">Loading matched cases...</div>}
            {!loading && cases.length === 0 && (
              <div className="rounded-xl bg-white p-6 text-center text-xs text-slate-500 border border-dashed border-slate-300">
                No cases match those filters.
              </div>
            )}
            {cases.map((c) => {
              const active = selected?.case_id === c.case_id;
              return (
                <button
                  key={c.case_id}
                  onClick={() => { setSelected(c); setChatReply(null); setChatQ(""); }}
                  className={`w-full text-left rounded-2xl border p-4 transition shadow-sm ${
                    active
                      ? "border-blue-500 bg-blue-50/70 ring-1 ring-blue-200 dark:bg-blue-950/40"
                      : "border-slate-200 bg-white hover:border-blue-300 dark:bg-slate-900 dark:border-slate-800"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-cyan-800 dark:text-cyan-300">
                        <User className="h-3.5 w-3.5" /> {c.patient_name || "Reference Case"}
                      </div>
                      <h3 className="mt-0.5 truncate text-sm font-bold text-slate-900 dark:text-white">{c.diagnosis}</h3>
                      <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500 truncate">
                        <Building2 className="h-3 w-3 shrink-0" /> {c.facility}
                      </p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      c.outcome === "favorable" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"
                    }`}>
                      {c.outcome === "favorable" ? "Favorable" : "Follow-up"}
                    </span>
                  </div>
                  <div className="mt-2 text-[11px] text-slate-600 dark:text-slate-400">
                    {c.age_years}y {c.sex} • {c.view_position} • {c.year} • <span className="font-mono text-[10px]">{c.ref_code}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Detailed Case Twin Profile + Actions */}
          <div className="lg:col-span-7">
            {selected ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5 dark:bg-slate-900 dark:border-slate-800 sticky top-20">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
                  <div>
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-cyan-50 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-800">
                      <User className="h-3 w-3" /> {selected.patient_name} (Ref Case)
                    </div>
                    <h2 className="mt-1.5 text-xl font-bold text-slate-900 dark:text-white">{selected.diagnosis}</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {selected.facility} • {selected.age_years}y {selected.sex} • {selected.modality} {selected.view_position} • {selected.year}
                    </p>
                  </div>
                  <button
                    onClick={() => sendToMemo(selected)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    <FileText className="h-4 w-4" /> Create Referral Memo <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Chief Complaint</h3>
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{selected.chief_complaint}</p>
                </div>

                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Clinical Narrative</h3>
                  <p className="rounded-xl bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    {selected.hpi}
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 text-xs">
                  <div className="rounded-xl border border-slate-100 p-3 space-y-1.5">
                    <div className="font-bold text-slate-700">Structured Findings</div>
                    <div className="flex flex-wrap gap-1.5">
                      {activeFindings(selected).length ? activeFindings(selected).map((f) => (
                        <span key={f} className="rounded-md bg-blue-50 px-2 py-0.5 font-semibold text-blue-700">{f}</span>
                      )) : <span className="text-slate-500">No acute focal flags</span>}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-100 p-3 space-y-1.5">
                    <div className="font-bold text-slate-700">Comorbidities</div>
                    <div className="flex flex-wrap gap-1.5">
                      {selected.comorbidities?.length ? selected.comorbidities.map((cm) => (
                        <span key={cm} className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-700">{cm}</span>
                      )) : <span className="text-slate-500">None documented</span>}
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 text-xs text-emerald-900">
                  <strong>Documented Outcome:</strong> {selected.outcome_detail || selected.outcome}
                </div>

                {/* Doctor Feedback */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <span className="text-xs text-slate-500">Is this twin case clinically useful?</span>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleFeedback(selected, 1)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                        fbSent[selected.case_id] === 1 ? "border-emerald-600 bg-emerald-600 text-white" : "border-slate-200 text-slate-700 hover:bg-emerald-50"
                      }`}
                    >
                      <ThumbsUp className="h-3.5 w-3.5" /> Helpful
                    </button>
                    <button
                      onClick={() => handleFeedback(selected, -1)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                        fbSent[selected.case_id] === -1 ? "border-rose-600 bg-rose-600 text-white" : "border-slate-200 text-slate-700 hover:bg-rose-50"
                      }`}
                    >
                      <ThumbsDown className="h-3.5 w-3.5" /> Not Relevant
                    </button>
                  </div>
                </div>

                {/* Ask About This Twin (Classic Engine Feature) */}
                <form onSubmit={handleAskTwin} className="space-y-2 border-t border-slate-100 pt-3">
                  <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                    <MessageCircle className="h-3.5 w-3.5 text-blue-600" /> Ask About This Twin (MedGemma Q&amp;A)
                  </label>
                  <div className="flex gap-2">
                    <input
                      className="mr-input flex-1"
                      placeholder="e.g., What made this case respond favorably?"
                      value={chatQ}
                      onChange={(e) => setChatQ(e.target.value)}
                    />
                    <button
                      disabled={chatLoading}
                      className="rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                    >
                      {chatLoading ? "..." : "Ask"}
                    </button>
                  </div>
                  {chatReply && (
                    <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-3 text-xs text-slate-700">
                      {chatReply}
                    </div>
                  )}
                </form>

                <p className="text-[10px] text-slate-400">
                  {selected.source_note}
                </p>
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-200 p-12 text-center text-xs text-slate-500">
                Select a case twin on the left to inspect its full clinical profile.
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
