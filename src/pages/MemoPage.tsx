import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  CheckCircle2,
  Copy,
  Download,
  FileText,
  Printer,
  Send,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { apiFetch, type IndiaHospital } from "@/lib/v2Api";

export function MemoPage() {
  const location = useLocation();
  const passedTwin = (location.state as any)?.twinCase;

  const [hospitals, setHospitals] = useState<IndiaHospital[]>([]);
  const [patientCode, setPatientCode] = useState(passedTwin?.ref_code || "CT-NEW-CASE");
  const [patientAgeSex, setPatientAgeSex] = useState(
    passedTwin ? `${passedTwin.age_years}y ${passedTwin.sex}` : "58y male"
  );
  const [diagnosis, setDiagnosis] = useState(
    passedTwin?.diagnosis || "Community-Acquired Pneumonia"
  );
  const [urgency, setUrgency] = useState<"emergent" | "semi-urgent" | "routine">("emergent");
  const [hospitalId, setHospitalId] = useState("");
  const [scheme, setScheme] = useState("Ayushman Bharat PM-JAY");
  const [clinicalNotes, setClinicalNotes] = useState(
    passedTwin?.hpi ||
      "Patient presenting with fever, productive cough, and suspected lower-zone consolidation. Requesting specialist pulmonology evaluation."
  );
  const [findings, setFindings] = useState<string[]>(["Consolidation"]);
  const [memoText, setMemoText] = useState("");
  const [copied, setCopied] = useState(false);
  const [sentStatus, setSentStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ hospitals: IndiaHospital[] }>("/api/v2/hospitals/india")
      .then((res) => {
        const list = res.hospitals || [];
        setHospitals(list);
        if (passedTwin?.facility) {
          const match = list.find((h) => h.name === passedTwin.facility);
          if (match) {
            setHospitalId(match.id);
            if (match.schemes[0]) setScheme(match.schemes[0]);
            return;
          }
        }
        if (list[0]) setHospitalId(list[0].id);
      })
      .catch(() => {});
  }, [passedTwin]);

  const selectedHospital = hospitals.find((h) => h.id === hospitalId);

  const toggleFinding = (f: string) => {
    setFindings((prev) => (prev.includes(f) ? prev.filter((x) => x !== f) : [...prev, f]));
  };

  const buildPreviewMemo = () => {
    const lines = [
      "CASETWIN 2.0 — STRUCTURED CLINICAL REFERRAL MEMO",
      "==============================================================",
      `Date (UTC):        ${new Date().toISOString().slice(0, 16).replace("T", " ")}`,
      `Urgency:           ${urgency.toUpperCase()}`,
      `Patient Ref Code:  ${patientCode} (${patientAgeSex})`,
      `To Facility:       ${selectedHospital?.name || "Selected Hospital"}`,
      `Location:          ${selectedHospital ? `${selectedHospital.city}, ${selectedHospital.state}` : "—"}`,
      `Scheme Requested:  ${scheme}`,
      "",
      "1. SUSPECTED PRIMARY FINDING",
      "----------------------------------------",
      diagnosis || "Not specified",
      "",
      "2. CLINICAL SUMMARY & REASON FOR REFERRAL",
      "----------------------------------------",
      clinicalNotes || "None provided.",
      "",
      "3. DOCUMENTED IMAGING FINDINGS",
      "----------------------------------------",
      findings.length ? findings.map((f) => `  • ${f}`).join("\n") : "  • Pending radiologist review",
      "",
      passedTwin
        ? `4. REFERENCE TWIN CASE ATTACHED\n----------------------------------------\n  Past Reference: ${passedTwin.patient_name} (${passedTwin.ref_code})\n  Hospital: ${passedTwin.facility}\n  Outcome: ${passedTwin.outcome_detail || passedTwin.outcome}\n`
        : "",
      "DISCLAIMER: AI-assisted decision support summary only.",
      "Requires clinician verification prior to transfer or treatment.",
      "",
      "Referring Clinician Sign-Off: ___________________   Date: __________",
    ].filter(Boolean);
    return lines.join("\n");
  };

  const previewText = memoText || buildPreviewMemo();

  const handleGenerateBackendReport = async () => {
    setError(null);
    try {
      const res = await apiFetch<{ report_text: string }>("/api/v2/reports/generate", {
        method: "POST",
        body: JSON.stringify({
          patient_code: patientCode,
          diagnosis_suspected: diagnosis,
          clinical_notes: clinicalNotes,
          findings,
          matched_cases: passedTwin
            ? [
                {
                  diagnosis: passedTwin.diagnosis,
                  score: 85,
                  image_score: 0.82,
                  clinical_score: 0.88,
                  supporting_evidence: [`Reference patient: ${passedTwin.patient_name}`, `Facility: ${passedTwin.facility}`],
                },
              ]
            : [],
        }),
      });
      setMemoText(res.report_text);
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(previewText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy memo to clipboard.");
    }
  };

  const handleDownload = () => {
    const blob = new Blob([previewText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `casetwin_referral_memo_${patientCode}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSendToHospital = async () => {
    if (!selectedHospital) {
      setError("Select a target hospital first.");
      return;
    }
    setError(null);
    try {
      const res = await apiFetch<{ status: string }>("/api/v2/referrals", {
        method: "POST",
        body: JSON.stringify({
          patient_code: patientCode,
          hospital_id: selectedHospital.id,
          hospital_name: selectedHospital.name,
          scheme_used: scheme,
          specialty: "Pulmonology",
          urgency,
          notes: previewText.slice(0, 1200),
        }),
      });
      setSentStatus(`Sent to ${selectedHospital.name} Inbox (${res.status})!`);
    } catch (e: any) {
      setError(e.message);
    }
  };

  return (
    <AppShell breadcrumb="Referral Memo Builder">
      <div className="grid gap-6 lg:grid-cols-12 print:block">
        {/* Left: Form */}
        <section className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3.5 print:hidden dark:bg-slate-900 dark:border-slate-800">
          <h1 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
            <FileText className="h-5 w-5 text-blue-600" /> Referral Memo Builder
          </h1>
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <label className="space-y-1">
              <span className="font-medium text-slate-600">Patient Code</span>
              <input className="mr-input" value={patientCode} onChange={(e) => setPatientCode(e.target.value)} />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-600">Age / Sex</span>
              <input className="mr-input" value={patientAgeSex} onChange={(e) => setPatientAgeSex(e.target.value)} />
            </label>
          </div>
          <label className="block space-y-1 text-xs">
            <span className="font-medium text-slate-600">Suspected Finding</span>
            <input className="mr-input" value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} />
          </label>
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <label className="space-y-1">
              <span className="font-medium text-slate-600">Urgency</span>
              <select className="mr-select" value={urgency} onChange={(e) => setUrgency(e.target.value as any)}>
                <option value="emergent">Emergent (Urgent)</option>
                <option value="semi-urgent">Semi-Urgent</option>
                <option value="routine">Routine</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-600">Health Scheme</span>
              <select className="mr-select" value={scheme} onChange={(e) => setScheme(e.target.value)}>
                <option>Ayushman Bharat PM-JAY</option>
                <option>AP Aarogyasri</option>
                <option>Telangana Aarogyasri</option>
                <option>Self-Pay / Insurance</option>
              </select>
            </label>
          </div>
          <label className="block space-y-1 text-xs">
            <span className="font-medium text-slate-600">Target Hospital (AP &amp; TS)</span>
            <select className="mr-select" value={hospitalId} onChange={(e) => setHospitalId(e.target.value)}>
              {hospitals.map((h) => (
                <option key={h.id} value={h.id}>{h.name} ({h.city})</option>
              ))}
            </select>
          </label>
          <div className="flex flex-wrap gap-1.5">
            {["Consolidation", "Pleural Effusion", "Pulmonary Edema", "Cardiomegaly", "Pneumothorax", "Atelectasis"].map((f) => (
              <button
                type="button"
                key={f}
                onClick={() => toggleFinding(f)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold border ${
                  findings.includes(f) ? "border-blue-600 bg-blue-600 text-white" : "border-slate-200 bg-slate-50 text-slate-600"
                }`}
              >
                {f}
              </button>
            ))}
          </div>
          <textarea
            className="mr-textarea min-h-[100px]"
            value={clinicalNotes}
            onChange={(e) => { setClinicalNotes(e.target.value); setMemoText(""); }}
            placeholder="Clinical notes and reason for referral..."
          />
          <div className="flex flex-wrap gap-2 pt-1">
            <button onClick={handleGenerateBackendReport} className="rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100">
              Refresh Formal Memo
            </button>
            <button
              onClick={handleSendToHospital}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
            >
              <Send className="h-3.5 w-3.5" /> Send to Hospital Inbox
            </button>
          </div>
          {error && <p className="text-xs text-red-600">{error}</p>}
          {sentStatus && (
            <div className="flex items-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-200 p-2.5 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="h-4 w-4" /> {sentStatus}
            </div>
          )}
        </section>

        {/* Right: Live Printable Memo Preview */}
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4 dark:bg-slate-900 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
            <span className="text-sm font-bold text-slate-900 dark:text-white">Live Memo Preview</span>
            <div className="flex flex-wrap gap-2">
              <button onClick={handleCopy} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                <Copy className="h-3.5 w-3.5" /> {copied ? "Copied!" : "Copy"}
              </button>
              <button onClick={handleDownload} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                <Download className="h-3.5 w-3.5" /> Download .TXT
              </button>
              <button onClick={() => window.print()} className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800">
                <Printer className="h-3.5 w-3.5" /> Print / PDF
              </button>
            </div>
          </div>

          <pre className="overflow-x-auto whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-5 font-mono text-[12px] leading-relaxed text-slate-800 dark:bg-slate-950 dark:border-slate-800 dark:text-slate-200">
            {previewText}
          </pre>
        </section>
      </div>
    </AppShell>
  );
}
