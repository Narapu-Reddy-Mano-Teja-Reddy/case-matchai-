import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Calendar, MessageSquarePlus, ShieldCheck, Upload, UserPlus, Users } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { apiFetch } from "@/lib/v2Api";
import { useAuthStore } from "@/store/authStore";

export function PatientsTimelinePage() {
  const { user, hydrate } = useAuthStore();
  const [patients, setPatients] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [timeline, setTimeline] = useState<any>(null);
  const [comments, setComments] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Create patient form
  const [fullName, setFullName] = useState("");
  const [age, setAge] = useState("58");
  const [sex, setSex] = useState("male");
  const [state, setState] = useState("Andhra Pradesh");
  const [consent, setConsent] = useState<"granted" | "pending" | "revoked">("granted");

  // Upload scan form
  const [scanDate, setScanDate] = useState(new Date().toISOString().slice(0, 10));
  const [primaryFinding, setPrimaryFinding] = useState("");
  const [scanNotes, setScanNotes] = useState("");
  const [scanFile, setScanFile] = useState<File | null>(null);

  // Comment form
  const [commentText, setCommentText] = useState("");
  const [commentType, setCommentType] = useState<"comment" | "second_opinion">("comment");

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const loadPatients = async () => {
    try {
      const res = await apiFetch<{ patients: any[] }>("/api/v2/patients");
      setPatients(res.patients);
      if (!selectedId && res.patients.length > 0) setSelectedId(res.patients[0].id);
    } catch (e: any) {
      setError(e.message);
    }
  };

  useEffect(() => {
    if (user) loadPatients();
  }, [user]);

  const loadTimeline = async (pid: string) => {
    try {
      const [tl, cm] = await Promise.all([
        apiFetch(`/api/v2/patients/${pid}/timeline`),
        apiFetch<{ comments: any[] }>(`/api/v2/cases/${pid}/comments`),
      ]);
      setTimeline(tl);
      setComments(cm.comments);
    } catch (e: any) {
      setError(e.message);
    }
  };

  useEffect(() => {
    if (user && selectedId) loadTimeline(selectedId);
  }, [user, selectedId]);

  const handleCreatePatient = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const p = await apiFetch("/api/v2/patients", {
        method: "POST",
        body: JSON.stringify({
          full_name: fullName,
          age_years: Number(age) || null,
          sex,
          state,
          consent_status: consent,
          consent_scope: consent === "granted" ? ["clinical_review", "case_matching"] : [],
        }),
      });
      setFullName("");
      await loadPatients();
      setSelectedId(p.id);
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleUploadScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || !scanFile) return;
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", scanFile);
      fd.append("study_date", scanDate);
      fd.append("primary_finding", primaryFinding);
      fd.append("clinical_notes", scanNotes);
      await apiFetch(`/api/v2/patients/${selectedId}/scans`, { method: "POST", body: fd });
      setScanFile(null);
      setPrimaryFinding("");
      setScanNotes("");
      await loadTimeline(selectedId);
      await loadPatients();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleConsentChange = async (status: "granted" | "pending" | "revoked") => {
    if (!selectedId) return;
    await apiFetch(`/api/v2/patients/${selectedId}/consent`, {
      method: "PATCH",
      body: JSON.stringify({ consent_status: status, consent_scope: status === "granted" ? ["clinical_review", "case_matching"] : [] }),
    });
    await loadPatients();
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || !commentText.trim()) return;
    await apiFetch(`/api/v2/cases/${selectedId}/comments`, {
      method: "POST",
      body: JSON.stringify({ content: commentText, comment_type: commentType }),
    });
    setCommentText("");
    await loadTimeline(selectedId);
  };

  if (!user) {
    return (
      <AppShell breadcrumb="Patients & Longitudinal Timeline">
        <div className="rounded-2xl border border-blue-100 bg-white p-10 text-center shadow-sm">
          <ShieldCheck className="mx-auto h-10 w-10 text-blue-600 mb-3" />
          <h1 className="text-lg font-bold text-slate-900">Sign In Required for Patient Records</h1>
          <p className="mt-1 text-xs text-slate-600">
            Patient records use pseudonymization, Fernet PII encryption, consent tracking, and role-based access control.
          </p>
          <Link to="/settings-auth" className="mt-4 inline-flex rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">
            Go to Sign In
          </Link>
        </div>
      </AppShell>
    );
  }

  const activePatient = patients.find((p) => p.id === selectedId);

  return (
    <AppShell breadcrumb="Patients & Longitudinal Timeline">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Sidebar: Patient list + create */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:bg-slate-900 dark:border-slate-800">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white mb-3">
              <Users className="h-4 w-4 text-blue-600" /> Patients ({patients.length})
            </h2>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {patients.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setSelectedId(p.id)}
                  className={`w-full rounded-xl border p-3 text-left text-xs transition ${
                    selectedId === p.id ? "border-blue-500 bg-blue-50" : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">{p.display_name}</span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px]">{p.patient_code}</span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-slate-500">
                    <span>{p.age_years ?? "—"}y {p.sex ?? ""} • {p.scan_count} scan(s)</span>
                    <span className={`font-semibold ${p.consent_status === "granted" ? "text-emerald-700" : "text-amber-700"}`}>
                      {p.consent_status}
                    </span>
                  </div>
                </button>
              ))}
              {patients.length === 0 && <p className="text-xs text-slate-500">No patients registered yet.</p>}
            </div>
          </div>

          {user.role !== "researcher" && (
            <form onSubmit={handleCreatePatient} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-2.5 dark:bg-slate-900 dark:border-slate-800">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <UserPlus className="h-4 w-4 text-blue-600" /> Register Patient (Encrypted PII)
              </h3>
              <input className="mr-input" placeholder="Full Name (stored encrypted)" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
              <div className="grid grid-cols-2 gap-2">
                <input className="mr-input" type="number" placeholder="Age" value={age} onChange={(e) => setAge(e.target.value)} />
                <select className="mr-select" value={sex} onChange={(e) => setSex(e.target.value)}>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select className="mr-select" value={state} onChange={(e) => setState(e.target.value)}>
                  <option>Andhra Pradesh</option>
                  <option>Telangana</option>
                  <option>Other</option>
                </select>
                <select className="mr-select" value={consent} onChange={(e) => setConsent(e.target.value as any)}>
                  <option value="granted">Consent: Granted</option>
                  <option value="pending">Consent: Pending</option>
                  <option value="revoked">Consent: Revoked</option>
                </select>
              </div>
              <button className="w-full rounded-xl bg-blue-600 py-2 text-xs font-semibold text-white hover:bg-blue-700">
                Create Pseudonymized Record
              </button>
            </form>
          )}
        </div>

        {/* Main Panel: Timeline + Upload + Second Opinions */}
        <div className="lg:col-span-8 space-y-5">
          {error && <p className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700">{error}</p>}
          {activePatient ? (
            <>
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-lg font-bold text-slate-900">{activePatient.display_name}</h1>
                  <p className="text-xs text-slate-500">
                    Code: <code>{activePatient.patient_code}</code> • {activePatient.state} • PII Encrypted (Fernet)
                  </p>
                </div>
                {user.role !== "researcher" && (
                  <div className="flex items-center gap-1.5 text-xs">
                    <span className="text-slate-500">Consent:</span>
                    {(["granted", "pending", "revoked"] as const).map((st) => (
                      <button
                        key={st}
                        onClick={() => handleConsentChange(st)}
                        className={`rounded-lg px-2.5 py-1 font-semibold capitalize ${
                          activePatient.consent_status === st ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {user.role !== "researcher" && (
                <form onSubmit={handleUploadScan} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
                  <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <Upload className="h-4 w-4 text-blue-600" /> Add Scan to Timeline (PNG/JPG/DICOM)
                  </h2>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <input className="mr-input" type="date" value={scanDate} onChange={(e) => setScanDate(e.target.value)} required />
                    <input className="mr-input sm:col-span-2" placeholder="Documented finding (e.g., Resolving consolidation)" value={primaryFinding} onChange={(e) => setPrimaryFinding(e.target.value)} />
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input type="file" accept=".png,.jpg,.jpeg,.webp,.dcm,.dicom" onChange={(e) => setScanFile(e.target.files?.[0] || null)} className="text-xs flex-1" required />
                    <input className="mr-input flex-1" placeholder="Clinical notes (optional)" value={scanNotes} onChange={(e) => setScanNotes(e.target.value)} />
                  </div>
                  <button className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700">
                    Upload &amp; Run Quality Check
                  </button>
                </form>
              )}

              {/* Timeline */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 mb-3">
                  <Calendar className="h-4 w-4 text-blue-600" /> Longitudinal Scan Timeline
                </h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  {timeline?.scans?.map((s: any) => (
                    <div key={s.id} className="rounded-xl border border-slate-200 p-3 text-xs space-y-2">
                      {s.preview_data_url && (
                        <img src={s.preview_data_url} alt={s.filename} className="h-36 w-full rounded-lg bg-slate-900 object-contain" />
                      )}
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900">{s.study_date}</span>
                        <span className="rounded bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                          {s.is_dicom ? "DICOM" : s.modality} • Q: {s.quality_report?.quality_score ?? "—"}
                        </span>
                      </div>
                      <p className="font-medium text-slate-800">{s.primary_finding || "No finding documented"}</p>
                      {s.clinical_notes && <p className="text-slate-500">{s.clinical_notes}</p>}
                    </div>
                  ))}
                  {(!timeline?.scans || timeline.scans.length === 0) && (
                    <p className="text-xs text-slate-500">No scans uploaded for this patient yet.</p>
                  )}
                </div>

                {timeline?.interval_comparisons?.length > 0 && (
                  <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
                    <h3 className="text-xs font-bold text-slate-700">Documented Interval Comparisons</h3>
                    {timeline.interval_comparisons.map((c: any, idx: number) => (
                      <div key={idx} className="rounded-lg bg-slate-50 p-2.5 text-xs text-slate-700">
                        <strong>{c.from_date} → {c.to_date}:</strong> "{c.previous_finding}" → "{c.current_finding}"{" "}
                        {c.documented_finding_changed && <span className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">Changed</span>}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Second Opinions & Collaboration */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <MessageSquarePlus className="h-4 w-4 text-blue-600" /> Case Comments &amp; Doctor Second Opinions
                </h2>
                <form onSubmit={handleAddComment} className="flex flex-col sm:flex-row gap-2">
                  <select className="mr-select sm:w-44" value={commentType} onChange={(e) => setCommentType(e.target.value as any)}>
                    <option value="comment">Clinical Comment</option>
                    <option value="second_opinion">Second Opinion</option>
                  </select>
                  <input className="mr-input flex-1" placeholder="Add clinician note or second-opinion request..." value={commentText} onChange={(e) => setCommentText(e.target.value)} />
                  <button className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white">Post</button>
                </form>
                <div className="space-y-2">
                  {comments.map((cm) => (
                    <div key={cm.id} className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-900">
                          {cm.author_name} <span className="text-slate-500 font-normal">({cm.author_role})</span>
                        </span>
                        <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${cm.comment_type === "second_opinion" ? "bg-indigo-100 text-indigo-800" : "bg-slate-200 text-slate-700"}`}>
                          {cm.comment_type === "second_opinion" ? "Second Opinion" : "Comment"}
                        </span>
                      </div>
                      <p className="mt-1 text-slate-700">{cm.content}</p>
                    </div>
                  ))}
                  {comments.length === 0 && <p className="text-xs text-slate-500">No comments yet.</p>}
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-200 p-10 text-center text-xs text-slate-500">
              Select or register a patient to view their longitudinal scan timeline.
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
