import { useState } from "react";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileScan,
  FileText,
  Phone,
  Search,
  Send,
  ShieldAlert,
  ThumbsDown,
  ThumbsUp,
  X,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { AppShell } from "@/components/AppShell";
import {
  apiFetch,
  type DifferentialCandidate,
  type HybridMatch,
  type IndiaHospital,
  type QualityReport,
} from "@/lib/v2Api";

function mapFindingToSpecialty(text: string): string {
  const t = (text || "").toLowerCase();
  if (/(heart|cardio|edema|chf|coronary)/.test(t)) return "Cardiology";
  if (/(cancer|tumor|mass|nodule|oncol)/.test(t)) return "Oncology";
  if (/(pneumon|effusion|pneumothorax|tb|tubercul|copd|asthma|consolid|atelectas|lung|pulmon)/.test(t)) return "Pulmonology";
  return "";
}

export function HybridLabPage() {
  const navigate = useNavigate();
  const [file, setFile] = useState<File | null>(null);
  const [selectedMatch, setSelectedMatch] = useState<HybridMatch | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [quality, setQuality] = useState<QualityReport | null>(null);
  const [dicomMeta, setDicomMeta] = useState<Record<string, any> | null>(null);
  const [windowCenter, setWindowCenter] = useState("");
  const [windowWidth, setWindowWidth] = useState("");

  // Clinical profile inputs
  const [age, setAge] = useState("58");
  const [sex, setSex] = useState("male");
  const [view, setView] = useState("PA");
  const [diagnosis, setDiagnosis] = useState("Community-Acquired Pneumonia");
  const [chiefComplaint, setChiefComplaint] = useState("Fever, productive cough, shortness of breath");
  const [notes, setNotes] = useState("4 days of productive cough and fever. Suspected right lower lobe consolidation.");
  const [findings, setFindings] = useState<string[]>(["consolidation"]);

  // Hybrid weights
  const [wImage, setWImage] = useState(0.45);
  const [wClinical, setWClinical] = useState(0.4);
  const [wMetadata, setWMetadata] = useState(0.15);
  const [limit, setLimit] = useState(5);
  const [useFeedback, setUseFeedback] = useState(true);
  const [overrideQuality, setOverrideQuality] = useState(false);

  // Results
  const [matches, setMatches] = useState<HybridMatch[]>([]);
  const [differential, setDifferential] = useState<{ candidates: DifferentialCandidate[]; disclaimer: string } | null>(null);
  const [modeNotice, setModeNotice] = useState<string | null>(null);
  const [blockedMsg, setBlockedMsg] = useState<string | null>(null);
  const [gradcam, setGradcam] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [gradcamLoading, setGradcamLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedbackSent, setFeedbackSent] = useState<Record<string, number>>({});
  const [commentMap, setCommentMap] = useState<Record<string, string>>({});

  // Suggested Hospitals & Emergency Referral state
  const [suggestedHospitals, setSuggestedHospitals] = useState<IndiaHospital[]>([]);
  const [matchedSpecialty, setMatchedSpecialty] = useState<string>("");
  const [referralNoteMap, setReferralNoteMap] = useState<Record<string, string>>({});
  const [referralUrgencyMap, setReferralUrgencyMap] = useState<Record<string, "emergent" | "semi-urgent" | "routine">>({});
  const [referralSentMap, setReferralSentMap] = useState<Record<string, string>>({});

  const toggleFinding = (f: string) => {
    setFindings((prev) => (prev.includes(f) ? prev.filter((x) => x !== f) : [...prev, f]));
  };

  const handleFileSelected = async (selected: File | null) => {
    setFile(selected);
    setQuality(null);
    setDicomMeta(null);
    setGradcam(null);
    setBlockedMsg(null);
    setError(null);
    if (!selected) {
      setPreviewUrl(null);
      return;
    }

    const isDcm = selected.name.toLowerCase().endsWith(".dcm") || selected.name.toLowerCase().endsWith(".dicom");
    if (!isDcm) {
      setPreviewUrl(URL.createObjectURL(selected));
    } else {
      setPreviewUrl(null);
    }

    try {
      const fd = new FormData();
      fd.append("file", selected);
      if (isDcm) {
        if (windowCenter) fd.append("window_center", windowCenter);
        if (windowWidth) fd.append("window_width", windowWidth);
        const res = await apiFetch("/api/v2/imaging/dicom", { method: "POST", body: fd });
        setDicomMeta(res.dicom_metadata);
        setQuality(res.quality);
        setPreviewUrl(res.preview_data_url);
      } else {
        const res = await apiFetch("/api/v2/imaging/quality", { method: "POST", body: fd });
        setQuality(res.quality);
      }
    } catch (e: any) {
      setError(`Image inspection failed: ${e.message}`);
    }
  };

  const handleRewindowDicom = async () => {
    if (!file) return;
    await handleFileSelected(file);
  };

  const handleSearch = async () => {
    setLoading(true);
    setError(null);
    setBlockedMsg(null);
    try {
      const profile = {
        patient: { age_years: Number(age) || null, sex, comorbidities: [] },
        study: { modality: "CXR", view_position: view },
        presentation: { chief_complaint: chiefComplaint, hpi: notes },
        assessment: { diagnosis_primary: diagnosis },
        findings: {
          lungs: {
            consolidation_present: findings.includes("consolidation") ? "yes" : "no",
            edema_present: findings.includes("edema") ? "yes" : "no",
            atelectasis_present: findings.includes("atelectasis") ? "yes" : "no",
          },
          pleura: {
            effusion_present: findings.includes("effusion") ? "yes" : "no",
            pneumothorax_present: findings.includes("pneumothorax") ? "yes" : "no",
          },
          cardiomediastinal: {
            cardiomegaly: findings.includes("cardiomegaly") ? "yes" : "no",
          },
        },
      };

      const fd = new FormData();
      if (file) fd.append("file", file);
      fd.append("profile", JSON.stringify(profile));
      fd.append("limit", String(limit));
      fd.append("w_image", String(wImage));
      fd.append("w_clinical", String(wClinical));
      fd.append("w_metadata", String(wMetadata));
      fd.append("use_feedback_rerank", String(useFeedback));
      fd.append("override_quality_gate", String(overrideQuality));

      const res = await apiFetch("/api/v2/retrieval/hybrid", { method: "POST", body: fd });
      if (res.blocked_by_quality_gate) {
        setBlockedMsg(res.message);
        setQuality(res.quality);
        setMatches([]);
        return;
      }
      setMatches(res.matches || []);
      setDifferential(res.differential_comparison || null);
      setModeNotice(res.mode_notice || null);
      if (res.quality) setQuality(res.quality);
      if (res.dicom_metadata) setDicomMeta(res.dicom_metadata);

      // Automatically suggest hospitals capable of handling the top finding / specialty
      const topFinding =
        res.differential_comparison?.candidates?.[0]?.finding ||
        res.matches?.[0]?.diagnosis ||
        diagnosis;
      const spec = mapFindingToSpecialty(`${topFinding} ${diagnosis} ${findings.join(" ")}`);
      setMatchedSpecialty(spec || "General / Emergency");
      try {
        const qs = spec ? `?specialty=${encodeURIComponent(spec)}` : "";
        const hRes = await apiFetch<{ hospitals: IndiaHospital[] }>(`/api/v2/hospitals/india${qs}`);
        const list = (hRes.hospitals || []).slice(0, 4);
        setSuggestedHospitals(list);
        const defaultNote = `Emergency case — suspected ${topFinding}. Requesting urgent ${spec || "specialist"} evaluation and case review.`;
        setReferralNoteMap((prev) => {
          const next = { ...prev };
          for (const h of list) {
            if (!next[h.id]) next[h.id] = defaultNote;
          }
          return next;
        });
      } catch {
        setSuggestedHospitals([]);
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSendHospitalReferral = async (h: IndiaHospital) => {
    const urgency = referralUrgencyMap[h.id] || "emergent";
    const note = (referralNoteMap[h.id] || "").trim() || `Emergency case referral for ${diagnosis}.`;
    try {
      const res = await apiFetch<{ id: string; status: string }>("/api/v2/referrals", {
        method: "POST",
        body: JSON.stringify({
          hospital_id: h.id,
          hospital_name: h.name,
          scheme_used: h.schemes[0] || "Confirm directly with hospital",
          specialty: matchedSpecialty || h.specialties[0] || "Pulmonology",
          urgency,
          notes: note,
        }),
      });
      setReferralSentMap((prev) => ({ ...prev, [h.id]: res.status }));
    } catch (e: any) {
      setError(`Referral failed: ${e.message}`);
    }
  };

  const handleGradcam = async () => {
    if (!file) return;
    setGradcamLoading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await apiFetch("/api/v2/xai/gradcam", { method: "POST", body: fd });
      setGradcam(res);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setGradcamLoading(false);
    }
  };

  const handleFeedback = async (m: HybridMatch, rating: 1 | -1) => {
    try {
      await apiFetch("/api/v2/feedback", {
        method: "POST",
        body: JSON.stringify({
          matched_case_id: m.case_id,
          matched_diagnosis: m.diagnosis,
          rating,
          comment: commentMap[m.case_id] || "",
        }),
      });
      setFeedbackSent((prev) => ({ ...prev, [m.case_id]: rating }));
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleDownloadReport = async () => {
    try {
      const res = await apiFetch<{ report_text: string; filename: string }>("/api/v2/reports/generate", {
        method: "POST",
        body: JSON.stringify({
          diagnosis_suspected: diagnosis,
          clinical_notes: notes,
          findings,
          matched_cases: matches,
          quality_summary: quality,
        }),
      });
      const blob = new Blob([res.report_text], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = res.filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e: any) {
      setError(e.message);
    }
  };

  return (
    <AppShell breadcrumb="Hybrid Retrieval, DICOM & Explainable AI Lab">
      <div className="space-y-6">
        {/* Upload First -> Reveal Clinical Context after X-Ray is uploaded */}
        <div className={file ? "grid gap-5 lg:grid-cols-12" : "mx-auto max-w-2xl"}>
          <div className={`${file ? "lg:col-span-5" : ""} rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4 dark:bg-slate-900 dark:border-slate-800`}>
            <h1 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
              <FileScan className="h-5 w-5 text-blue-600" /> {file ? "Uploaded X-Ray / DICOM" : "Step 1: Upload Chest X-Ray or DICOM"}
            </h1>
            <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-blue-200 bg-blue-50/30 p-7 text-center cursor-pointer hover:bg-blue-50/60 transition">
              <span className="text-sm font-semibold text-blue-700">
                {file ? "Change X-Ray / DICOM file" : "Click to select PNG, JPG, WEBP or DICOM (.dcm)"}
              </span>
              <span className="mt-1 text-[11px] text-slate-500">
                Automatic quality check &amp; DICOM PII tag stripping. Clinical fields appear right after upload.
              </span>
              <input type="file" accept=".png,.jpg,.jpeg,.webp,.dcm,.dicom" className="hidden" onChange={(e) => handleFileSelected(e.target.files?.[0] || null)} />
            </label>

            {previewUrl && (
              <div className="overflow-hidden rounded-xl bg-slate-900 border border-slate-200">
                <img src={previewUrl} alt="Uploaded radiograph preview" className="h-56 w-full object-contain" />
              </div>
            )}

            {dicomMeta && (
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3 text-[11px] space-y-1.5">
                <div className="font-bold text-indigo-900">DICOM Metadata (De-identified)</div>
                <div>Pseudonym: <code>{dicomMeta.pseudonym_id}</code> • Modality: {dicomMeta.modality} • {dicomMeta.columns}×{dicomMeta.rows}</div>
                <div>Windowing: {dicomMeta.windowing_applied} • Photometric: {dicomMeta.photometric_interpretation}</div>
                <div className="text-emerald-700 font-semibold">
                  PII tags stripped: {dicomMeta.pii_tags_stripped?.length ? dicomMeta.pii_tags_stripped.join(", ") : "None detected"}
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <input className="w-20 rounded border border-indigo-200 bg-white px-2 py-1 text-[11px]" placeholder="WC" value={windowCenter} onChange={(e) => setWindowCenter(e.target.value)} />
                  <input className="w-20 rounded border border-indigo-200 bg-white px-2 py-1 text-[11px]" placeholder="WW" value={windowWidth} onChange={(e) => setWindowWidth(e.target.value)} />
                  <button type="button" onClick={handleRewindowDicom} className="rounded bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white">Apply</button>
                </div>
              </div>
            )}

            {quality && (
              <div className={`rounded-xl border p-3 text-xs space-y-1.5 ${
                quality.status === "pass"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : quality.status === "warning"
                  ? "border-amber-200 bg-amber-50 text-amber-900"
                  : "border-red-200 bg-red-50 text-red-900"
              }`}>
                <div className="flex items-center justify-between font-bold">
                  <span className="inline-flex items-center gap-1.5">
                    {quality.status === "pass" ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
                    Quality: {quality.status.toUpperCase()} ({quality.quality_score}/100)
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-x-2 text-[11px]">
                  <span>Res: {quality.metrics.width}×{quality.metrics.height}</span>
                  <span>Blur var: {quality.metrics.blur_variance}</span>
                  <span>Contrast std: {quality.metrics.contrast_std}</span>
                  <span>Brightness: {quality.metrics.mean_brightness}</span>
                </div>
                {quality.issues?.map((iss, i) => (
                  <p key={i} className="text-[11px]">• [{iss.severity}] {iss.message}</p>
                ))}
              </div>
            )}

            {file && (
              <button
                onClick={handleGradcam}
                disabled={gradcamLoading}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-blue-300 bg-blue-50 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100"
              >
                <Eye className="h-4 w-4" /> {gradcamLoading ? "Checking Grad-CAM..." : "Run Explainable AI (Grad-CAM)"}
              </button>
            )}
          </div>

          {file && (
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4 dark:bg-slate-900 dark:border-slate-800">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Step 2: Clinical Context &amp; Hybrid Ranking Weights</h2>
            <div className="grid gap-3 sm:grid-cols-4 text-xs">
              <label className="space-y-1">
                <span className="font-medium text-slate-600">Age</span>
                <input className="mr-input" type="number" value={age} onChange={(e) => setAge(e.target.value)} />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-600">Sex</span>
                <select className="mr-select" value={sex} onChange={(e) => setSex(e.target.value)}>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-600">View</span>
                <select className="mr-select" value={view} onChange={(e) => setView(e.target.value)}>
                  <option value="PA">PA</option>
                  <option value="AP">AP</option>
                  <option value="LATERAL">Lateral</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-600">Top K</span>
                <select className="mr-select" value={limit} onChange={(e) => setLimit(Number(e.target.value))}>
                  <option value={5}>Top 5</option>
                  <option value={10}>Top 10</option>
                </select>
              </label>
            </div>
            <input className="mr-input" placeholder="Suspected primary finding (e.g., Pneumonia, Pleural Effusion)" value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} />
            <input className="mr-input" placeholder="Chief complaint / symptoms" value={chiefComplaint} onChange={(e) => setChiefComplaint(e.target.value)} />
            <textarea className="mr-textarea min-h-[75px]" placeholder="Clinical notes / history..." value={notes} onChange={(e) => setNotes(e.target.value)} />

            <div className="flex flex-wrap gap-1.5">
              {["consolidation", "effusion", "edema", "cardiomegaly", "pneumothorax", "atelectasis"].map((f) => (
                <button
                  type="button"
                  key={f}
                  onClick={() => toggleFinding(f)}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold capitalize border transition ${
                    findings.includes(f) ? "border-blue-600 bg-blue-600 text-white" : "border-slate-200 bg-slate-50 text-slate-600"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>

            <div className="grid gap-3 sm:grid-cols-3 text-xs pt-1">
              <label>Image Weight: {wImage.toFixed(2)}<input type="range" min="0" max="1" step="0.05" value={wImage} onChange={(e) => setWImage(Number(e.target.value))} className="mr-slider mt-1" /></label>
              <label>Clinical Weight: {wClinical.toFixed(2)}<input type="range" min="0" max="1" step="0.05" value={wClinical} onChange={(e) => setWClinical(Number(e.target.value))} className="mr-slider mt-1" /></label>
              <label>Metadata Weight: {wMetadata.toFixed(2)}<input type="range" min="0" max="1" step="0.05" value={wMetadata} onChange={(e) => setWMetadata(Number(e.target.value))} className="mr-slider mt-1" /></label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="flex flex-wrap gap-4 text-xs text-slate-700">
                <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={useFeedback} onChange={(e) => setUseFeedback(e.target.checked)} /> Adaptive feedback reranking</label>
                <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={overrideQuality} onChange={(e) => setOverrideQuality(e.target.checked)} /> Override quality gate</label>
              </div>
              <div className="flex gap-2">
                {matches.length > 0 && (
                  <button onClick={handleDownloadReport} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                    <Download className="h-4 w-4" /> Report
                  </button>
                )}
                <button
                  onClick={handleSearch}
                  disabled={loading}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  <Search className="h-4 w-4" /> {loading ? "Matching..." : "Run Hybrid Retrieval"}
                </button>
              </div>
            </div>
            {error && <p className="text-xs text-red-600">{error}</p>}
            {blockedMsg && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                <strong>Quality Gate Blocked Retrieval:</strong> {blockedMsg}
              </div>
            )}
          </div>
          )}
        </div>

        {/* Grad-CAM Explainability Card */}
        {gradcam && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3 dark:bg-slate-900 dark:border-slate-800">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
              <ShieldAlert className="h-5 w-5 text-blue-600" /> Explainable AI (Grad-CAM) Status
            </h2>
            {gradcam.gradcam_available ? (
              <div className="grid gap-3 sm:grid-cols-3">
                <div><p className="text-[11px] font-semibold mb-1">Original</p><img src={gradcam.original_image_url} className="rounded-lg bg-black w-full h-56 object-contain" /></div>
                <div><p className="text-[11px] font-semibold mb-1">Grad-CAM Heatmap</p><img src={gradcam.heatmap_image_url} className="rounded-lg bg-black w-full h-56 object-contain" /></div>
                <div><p className="text-[11px] font-semibold mb-1">Overlay</p><img src={gradcam.overlay_image_url} className="rounded-lg bg-black w-full h-56 object-contain" /></div>
              </div>
            ) : (
              <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-4 text-xs text-slate-700 space-y-2">
                <p className="font-semibold text-slate-900">
                  Grad-CAM Heatmap Not Active on This Server
                </p>
                <p>
                  To keep clinical safety strict, CaseTwin never generates fake or synthetic heatmaps.
                  Use the <strong>Differential Finding Comparison</strong>, <strong>Similar Cases</strong>, and
                  <strong> Evidence Breakdown</strong> below for explainable decision support.
                </p>
                <details className="pt-1">
                  <summary className="cursor-pointer font-medium text-blue-700 hover:underline">
                    Technical setup details (for enabling genuine PyTorch Grad-CAM)
                  </summary>
                  <div className="mt-2 space-y-1.5 text-[11px] text-slate-600">
                    <p>{gradcam.reason}</p>
                    {gradcam.setup_instructions && (
                      <p className="font-mono bg-white p-2 rounded border border-blue-200">{gradcam.setup_instructions}</p>
                    )}
                  </div>
                </details>
              </div>
            )}
          </div>
        )}

        {/* Differential Finding Comparison */}
        {differential?.candidates?.length ? (
          <div className="rounded-2xl border border-blue-100 bg-blue-50/40 p-5 space-y-3 dark:bg-slate-900 dark:border-slate-800">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Differential Finding Comparison (Decision Support Only)</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="border-b border-blue-200 text-slate-600">
                  <tr>
                    <th className="py-2 pr-3">Possible Finding</th>
                    <th className="py-2 px-2">Cases</th>
                    <th className="py-2 px-2">Avg Score</th>
                    <th className="py-2 px-2">Uncertainty</th>
                    <th className="py-2 px-2">Supporting</th>
                    <th className="py-2 pl-2">Conflicting</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-blue-100">
                  {differential.candidates.map((c) => (
                    <tr key={c.finding}>
                      <td className="py-2 pr-3 font-semibold text-slate-900 dark:text-white">{c.finding}</td>
                      <td className="py-2 px-2">{c.supporting_case_count}</td>
                      <td className="py-2 px-2">{(c.avg_hybrid_score * 100).toFixed(1)}%</td>
                      <td className="py-2 px-2"><span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">{c.uncertainty_level.replace(/_/g, " ")}</span></td>
                      <td className="py-2 px-2 text-emerald-700">{c.supporting_evidence.slice(0, 2).join("; ") || "—"}</td>
                      <td className="py-2 pl-2 text-rose-700">{c.conflicting_evidence.slice(0, 2).join("; ") || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-[11px] text-slate-600">{differential.disclaimer}</p>
          </div>
        ) : null}

        {/* Suggested Hospitals & Emergency Referral */}
        {suggestedHospitals.length > 0 && (
          <div className="rounded-2xl border border-cyan-200 bg-white p-5 shadow-sm space-y-4 dark:bg-slate-900 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                  <Building2 className="h-5 w-5 text-cyan-600" />
                  Suggested Hospitals for {matchedSpecialty} &amp; Emergency Referral
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Send an urgent referral note or emergency alert directly to the CaseTwin referral tracker. Confirm live bed/doctor availability with the hospital before transfer.
                </p>
              </div>
              <Link to="/india-hospitals" className="text-xs font-semibold text-blue-600 hover:underline">
                View All Hospitals &amp; Map →
              </Link>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {suggestedHospitals.map((h) => {
                const sentStatus = referralSentMap[h.id];
                const urgency = referralUrgencyMap[h.id] || "emergent";
                return (
                  <div key={h.id} className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-2.5 text-xs dark:bg-slate-800/50 dark:border-slate-700">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">{h.name}</h3>
                        <p className="text-slate-500">{h.city}, {h.state}</p>
                      </div>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${h.hospital_type === "government" ? "bg-emerald-50 text-emerald-700" : "bg-blue-50 text-blue-700"}`}>
                        {h.hospital_type}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {h.schemes.length > 0 ? h.schemes.map((sc) => (
                        <span key={sc} className="rounded bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">{sc}</span>
                      )) : (
                        <span className="rounded bg-slate-200 px-2 py-0.5 text-[10px] text-slate-600">Confirm schemes directly</span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
                      {h.phone && <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" /> {h.phone}</span>}
                      <a href={h.source_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-blue-600 hover:underline">
                        Official Portal <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>

                    <div className="space-y-2 pt-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-semibold text-slate-600">Priority:</span>
                        <select
                          value={urgency}
                          onChange={(e) => setReferralUrgencyMap((prev) => ({ ...prev, [h.id]: e.target.value as any }))}
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold"
                        >
                          <option value="emergent">Emergent (Urgent)</option>
                          <option value="semi-urgent">Semi-Urgent</option>
                          <option value="routine">Routine</option>
                        </select>
                      </div>
                      <textarea
                        rows={2}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px]"
                        placeholder="Add emergency case note for the hospital..."
                        value={referralNoteMap[h.id] || ""}
                        onChange={(e) => setReferralNoteMap((prev) => ({ ...prev, [h.id]: e.target.value }))}
                      />
                      {sentStatus ? (
                        <div className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-[11px] font-semibold text-emerald-800">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Referral logged ({sentStatus}) — track in India Hospitals
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleSendHospitalReferral(h)}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold text-white transition ${
                            urgency === "emergent" ? "bg-rose-600 hover:bg-rose-700" : "bg-blue-600 hover:bg-blue-700"
                          }`}
                        >
                          <Send className="h-3 w-3" />
                          {urgency === "emergent" ? "Send Emergency Referral Note" : "Send Referral Note"}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Matches List */}
        {matches.length > 0 && (
          <div className="space-y-3">
            {modeNotice && <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">{modeNotice}</div>}
            <div className="grid gap-4 md:grid-cols-2">
              {matches.map((m, idx) => (
                <article
                  key={m.case_id}
                  onClick={() => setSelectedMatch(m)}
                  className="cursor-pointer rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 transition hover:border-blue-400 hover:shadow-md dark:bg-slate-900 dark:border-slate-800"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-bold uppercase text-blue-700">#{idx + 1} Twin • {m.facility}</span>
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">{m.diagnosis}</h3>
                      {m.patient_name && (
                        <p className="text-xs font-semibold text-cyan-800 dark:text-cyan-300 mt-0.5">
                          Past Patient: {m.patient_name} <span className="text-[10px] font-normal text-slate-400">(Reference Case)</span>
                        </p>
                      )}
                      <p className="text-[11px] text-slate-500">{m.age ?? "—"}y {m.gender ?? ""} • {m.radiology_view} • {m.year ?? ""}</p>
                    </div>
                    <div className="text-right">
                      <div className="text-xl font-bold text-blue-700">{m.score}%</div>
                      <div className="text-[10px] text-slate-500">Hybrid</div>
                    </div>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 text-center text-[10px]">
                    <div className="rounded bg-blue-50 py-1 text-blue-800 font-semibold">Img {(m.image_score * 100).toFixed(0)}%</div>
                    <div className="rounded bg-emerald-50 py-1 text-emerald-800 font-semibold">Clin {(m.clinical_score * 100).toFixed(0)}%</div>
                    <div className="rounded bg-indigo-50 py-1 text-indigo-800 font-semibold">Meta {(m.metadata_score * 100).toFixed(0)}%</div>
                    <div className="rounded bg-slate-100 py-1 text-slate-700 font-semibold">FB {m.feedback_adjustment >= 0 ? "+" : ""}{(m.feedback_adjustment * 100).toFixed(1)}%</div>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{m.summary}</p>
                  {m.supporting_evidence.length > 0 && (
                    <div className="text-[11px] text-emerald-800 bg-emerald-50/70 rounded-lg p-2">
                      <strong>Supporting:</strong> {m.supporting_evidence.join(" • ")}
                    </div>
                  )}
                  {m.conflicting_evidence.length > 0 && (
                    <div className="text-[11px] text-rose-800 bg-rose-50/70 rounded-lg p-2">
                      <strong>Conflicting:</strong> {m.conflicting_evidence.join(" • ")}
                    </div>
                  )}
                  <div className="flex items-center gap-2 pt-1" onClick={(e) => e.stopPropagation()}>
                    <input
                      className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs"
                      placeholder="Optional clinician comment..."
                      value={commentMap[m.case_id] || ""}
                      onChange={(e) => setCommentMap((prev) => ({ ...prev, [m.case_id]: e.target.value }))}
                    />
                    <button
                      onClick={() => handleFeedback(m, 1)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold ${feedbackSent[m.case_id] === 1 ? "border-emerald-600 bg-emerald-600 text-white" : "border-slate-200 text-slate-700 hover:bg-emerald-50"}`}
                    >
                      <ThumbsUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => handleFeedback(m, -1)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold ${feedbackSent[m.case_id] === -1 ? "border-rose-600 bg-rose-600 text-white" : "border-slate-200 text-slate-700 hover:bg-rose-50"}`}
                    >
                      <ThumbsDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="text-[11px] font-semibold text-blue-600">
                    Click card for In-Depth Side-by-Side Comparison Matrix →
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}

        {/* In-Depth Comparison Matrix Modal */}
        {selectedMatch && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
            <div className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl space-y-5 dark:bg-slate-900">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-bold uppercase text-blue-700">
                    In-Depth Comparison • {selectedMatch.score}% Hybrid Match
                  </span>
                  <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
                    {selectedMatch.diagnosis} — {selectedMatch.patient_name || "Historical Twin"}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {selectedMatch.facility} • {selectedMatch.age ?? "—"}y {selectedMatch.gender ?? ""} • {selectedMatch.radiology_view} • {selectedMatch.year ?? ""}
                  </p>
                </div>
                <button
                  onClick={() => setSelectedMatch(null)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                  aria-label="Close comparison"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Side-by-side Images */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 overflow-hidden bg-slate-900">
                  <div className="bg-slate-800 px-3 py-1.5 text-[11px] font-semibold text-white">Your Uploaded X-Ray (Current)</div>
                  {previewUrl ? (
                    <img src={previewUrl} alt="Current X-Ray" className="h-56 w-full object-contain" />
                  ) : (
                    <div className="flex h-56 items-center justify-center text-xs text-slate-400">No image uploaded</div>
                  )}
                </div>
                <div className="rounded-xl border border-slate-200 overflow-hidden bg-slate-900">
                  <div className="bg-blue-900 px-3 py-1.5 text-[11px] font-semibold text-white">
                    Historical Twin — {selectedMatch.patient_name || "Reference"} ({selectedMatch.score}% Match)
                  </div>
                  {(selectedMatch as any).image_url ? (
                    <img src={(selectedMatch as any).image_url} alt="Historical Twin X-Ray" className="h-56 w-full object-contain" />
                  ) : (
                    <div className="flex h-56 flex-col items-center justify-center px-6 text-center text-xs text-slate-300 space-y-1">
                      <span className="font-semibold text-white">No Stored Radiograph Image</span>
                      <span className="text-[11px] text-slate-400">
                        This reference case stores structured clinical &amp; radiographic metadata only (no fake X-ray generated).
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Clinical Comparison Matrix */}
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="py-2.5 px-3">Clinical Feature</th>
                      <th className="py-2.5 px-3">Your Uploaded Case</th>
                      <th className="py-2.5 px-3">Historical Twin ({selectedMatch.patient_name || "Ref"})</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="py-2 px-3 font-semibold">Demographics</td>
                      <td className="py-2 px-3">{age || "—"}y {sex}</td>
                      <td className="py-2 px-3">{selectedMatch.age ?? "—"}y {selectedMatch.gender ?? ""}</td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3 font-semibold">Primary Indication</td>
                      <td className="py-2 px-3">{diagnosis || "Pending determination"}</td>
                      <td className="py-2 px-3 font-semibold text-blue-700">{selectedMatch.diagnosis}</td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3 font-semibold">View Position</td>
                      <td className="py-2 px-3">{view}</td>
                      <td className="py-2 px-3">{selectedMatch.radiology_view || "—"}</td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3 font-semibold">Imaging / Findings</td>
                      <td className="py-2 px-3">{findings.length ? findings.join(", ") : "None selected"}</td>
                      <td className="py-2 px-3">{selectedMatch.case_text || selectedMatch.summary}</td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3 font-semibold">Evidence Base</td>
                      <td className="py-2 px-3">Active clinical case</td>
                      <td className="py-2 px-3">{selectedMatch.facility} • {selectedMatch.pmc_id || selectedMatch.case_id} • {selectedMatch.year}</td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3 font-semibold">Similarity Breakdown</td>
                      <td className="py-2 px-3" colSpan={2}>
                        Hybrid <strong>{selectedMatch.score}%</strong> • Image <strong>{(selectedMatch.image_score * 100).toFixed(0)}%</strong> • Clinical <strong>{(selectedMatch.clinical_score * 100).toFixed(0)}%</strong> • Metadata <strong>{(selectedMatch.metadata_score * 100).toFixed(0)}%</strong>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <button
                  onClick={() => setSelectedMatch(null)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Close
                </button>
                <button
                  onClick={() => {
                    navigate("/memo", {
                      state: {
                        twinCase: {
                          ...selectedMatch,
                          age_years: selectedMatch.age,
                          sex: selectedMatch.gender,
                          ref_code: selectedMatch.pmc_id || selectedMatch.case_id,
                          hpi: selectedMatch.case_text || selectedMatch.summary,
                        },
                      },
                    });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <FileText className="h-3.5 w-3.5" /> Create Referral Memo →
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
