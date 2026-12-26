import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  Inbox,
  RefreshCw,
  Send,
  XCircle,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { apiFetch } from "@/lib/v2Api";
import { useAuthStore } from "@/store/authStore";

interface InboxReferral {
  id: string;
  patient_code?: string;
  hospital_id?: string;
  hospital_name: string;
  scheme_used?: string;
  specialty?: string;
  urgency: "emergent" | "semi-urgent" | "routine";
  status: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export function HospitalInboxPage() {
  const { user, hydrate } = useAuthStore();
  const [referrals, setReferrals] = useState<InboxReferral[]>([]);
  const [emergentOpen, setEmergentOpen] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [replyMap, setReplyMap] = useState<Record<string, string>>({});
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const loadInbox = async () => {
    if (!user || (user.role !== "hospital" && user.role !== "admin")) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ referrals: InboxReferral[]; emergent_open_count: number }>("/api/v2/hospital/inbox");
      setReferrals(res.referrals || []);
      setEmergentOpen(res.emergent_open_count || 0);
    } catch (e: any) {
      setError(e.message || "Could not load hospital inbox.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInbox();
  }, [user]);

  const respond = async (
    id: string,
    status: "under_review" | "accepted" | "scheduled" | "completed" | "declined"
  ) => {
    setError(null);
    setStatusMsg(null);
    try {
      await apiFetch(`/api/v2/hospital/inbox/${id}/respond`, {
        method: "POST",
        body: JSON.stringify({
          status,
          response_note: (replyMap[id] || "").trim(),
        }),
      });
      setReplyMap((prev) => ({ ...prev, [id]: "" }));
      setStatusMsg(`Referral updated to "${status.replace("_", " ")}".`);
      await loadInbox();
    } catch (e: any) {
      setError(e.message);
    }
  };

  if (!user || (user.role !== "hospital" && user.role !== "admin")) {
    return (
      <AppShell breadcrumb="Hospital Referral Inbox">
        <div className="rounded-2xl border border-blue-100 bg-white p-10 text-center shadow-sm space-y-3">
          <Building2 className="mx-auto h-10 w-10 text-blue-600" />
          <h1 className="text-lg font-bold text-slate-900">Hospital Desk Sign-In Required</h1>
          <p className="text-xs text-slate-600 max-w-md mx-auto">
            Sign in with a <strong>Hospital</strong> account (e.g., <code>aiims@casetwin.local</code> or <code>nims@casetwin.local</code>)
            or <strong>Admin</strong> account to view incoming emergency referrals and respond to doctors.
          </p>
          <Link
            to="/settings-auth"
            className="inline-flex rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Go to Sign In
          </Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell breadcrumb="Hospital Referral Inbox">
      <div className="space-y-6">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm flex flex-wrap items-center justify-between gap-4 dark:bg-slate-900 dark:border-slate-800">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900 dark:text-white">
              <Inbox className="h-5 w-5 text-blue-600" /> Incoming Referral Inbox
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              Signed in as <strong>{user.full_name}</strong> ({user.role.toUpperCase()})
              {user.hospital_id ? <> • Facility ID: <code>{user.hospital_id}</code></> : " • Viewing all hospitals"}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {emergentOpen > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1.5 text-xs font-bold text-rose-800">
                <AlertTriangle className="h-3.5 w-3.5" /> {emergentOpen} Open Emergency
              </span>
            )}
            <button
              onClick={loadInbox}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
            </button>
          </div>
        </section>

        {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</div>}
        {statusMsg && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">{statusMsg}</div>}

        {referrals.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center text-xs text-slate-500">
            No referrals in this inbox yet. When a doctor sends a referral from <strong>Analyze X-Ray</strong> or <strong>India Hospitals</strong>, it will appear here immediately.
          </div>
        ) : (
          <div className="space-y-4">
            {referrals.map((r) => {
              const isUrgent = r.urgency === "emergent";
              return (
                <article
                  key={r.id}
                  className={`rounded-2xl border bg-white p-5 shadow-sm space-y-3 dark:bg-slate-900 ${
                    isUrgent ? "border-rose-300 ring-1 ring-rose-100" : "border-slate-200 dark:border-slate-800"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          isUrgent
                            ? "bg-rose-600 text-white"
                            : r.urgency === "semi-urgent"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-slate-100 text-slate-700"
                        }`}>
                          {r.urgency}
                        </span>
                        <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-semibold uppercase text-blue-700">
                          {r.status.replace("_", " ")}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {r.specialty || "General"} • {r.scheme_used || "Scheme TBC"}
                        </span>
                      </div>
                      <h2 className="mt-1.5 text-sm font-bold text-slate-900 dark:text-white">{r.hospital_name}</h2>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                      <Clock className="h-3 w-3" /> {new Date(r.created_at).toLocaleString()}
                    </span>
                  </div>

                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs whitespace-pre-line text-slate-700 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200">
                    {r.notes || "No referral note provided."}
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <input
                      className="mr-input flex-1"
                      placeholder="Reply note (e.g., Bed ready in Emergency/Pulmonology desk, bring patient CT/CXR)..."
                      value={replyMap[r.id] || ""}
                      onChange={(e) => setReplyMap((prev) => ({ ...prev, [r.id]: e.target.value }))}
                    />
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => respond(r.id, "accepted")}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Accept Case
                    </button>
                    <button
                      onClick={() => respond(r.id, "under_review")}
                      className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                    >
                      <Send className="h-3.5 w-3.5" /> Mark Under Review
                    </button>
                    <button
                      onClick={() => respond(r.id, "scheduled")}
                      className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                    >
                      Schedule
                    </button>
                    <button
                      onClick={() => respond(r.id, "completed")}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Complete
                    </button>
                    <button
                      onClick={() => respond(r.id, "declined")}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      <XCircle className="h-3.5 w-3.5" /> Decline
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
