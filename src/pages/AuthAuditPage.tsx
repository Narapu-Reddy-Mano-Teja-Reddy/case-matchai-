import { useEffect, useState } from "react";
import { Lock, LogOut, Shield, UserCheck, FileText, RefreshCw, Inbox } from "lucide-react";
import { Link } from "react-router-dom";
import { AppShell } from "@/components/AppShell";
import { useAuthStore } from "@/store/authStore";
import { apiFetch, type IndiaHospital } from "@/lib/v2Api";

export function AuthAuditPage() {
  const { user, login, register, logout, hydrate, loading } = useAuthStore();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("doctor@casetwin.local");
  const [password, setPassword] = useState("Doctor@12345");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<"doctor" | "researcher" | "hospital">("doctor");
  const [specialty, setSpecialty] = useState("");
  const [hospitalId, setHospitalId] = useState("in-ap-aiims-mgl");
  const [hospitals, setHospitals] = useState<IndiaHospital[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [auditError, setAuditError] = useState<string | null>(null);

  useEffect(() => {
    hydrate();
    apiFetch<{ hospitals: IndiaHospital[] }>("/api/v2/hospitals/india")
      .then((res) => setHospitals(res.hospitals || []))
      .catch(() => {});
  }, [hydrate]);

  const loadAudit = async () => {
    setAuditError(null);
    try {
      const res = await apiFetch<{ logs: any[] }>("/api/v2/audit?limit=50");
      setAuditLogs(res.logs);
    } catch (e: any) {
      setAuditError(e.message);
    }
  };

  useEffect(() => {
    if (user?.role === "admin") loadAudit();
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      if (mode === "login") {
        await login(email, password);
      } else {
        await register({
          email,
          password,
          full_name: fullName,
          role,
          specialty,
          hospital_id: role === "hospital" ? hospitalId : "",
        });
      }
    } catch (err: any) {
      setError(err.message || "Authentication failed.");
    }
  };

  return (
    <AppShell breadcrumb="Auth, RBAC & Audit Logs">
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:bg-slate-900 dark:border-slate-800">
          <div className="flex items-center gap-2 mb-4">
            <Lock className="h-5 w-5 text-blue-600" />
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">Role-Based Access Control</h1>
          </div>

          {user ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <UserCheck className="h-5 w-5 text-emerald-700" />
                    <div>
                      <p className="text-sm font-semibold text-emerald-900">{user.full_name}</p>
                      <p className="text-xs text-emerald-700">{user.email}</p>
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-700 px-3 py-1 text-xs font-semibold uppercase text-white">
                    {user.role}
                  </span>
                </div>
                {user.specialty && <p className="mt-2 text-xs text-emerald-800">Specialty: {user.specialty}</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                {(user.role === "hospital" || user.role === "admin") && (
                  <Link
                    to="/hospital-inbox"
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                  >
                    <Inbox className="h-4 w-4" /> Open Hospital Inbox
                  </Link>
                )}
                <button
                  onClick={logout}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  <LogOut className="h-4 w-4" /> Sign Out
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="mb-4 flex gap-2">
                <button
                  onClick={() => setMode("login")}
                  className={`rounded-lg px-4 py-1.5 text-sm font-medium ${mode === "login" ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600"}`}
                >
                  Sign In
                </button>
                <button
                  onClick={() => setMode("register")}
                  className={`rounded-lg px-4 py-1.5 text-sm font-medium ${mode === "register" ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600"}`}
                >
                  Register
                </button>
              </div>
              <form onSubmit={handleSubmit} className="space-y-3">
                {mode === "register" && (
                  <>
                    <input className="mr-input" placeholder="Full name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
                    <div className="grid grid-cols-2 gap-2">
                      <select className="mr-select" value={role} onChange={(e) => setRole(e.target.value as any)}>
                        <option value="doctor">Doctor</option>
                        <option value="hospital">Hospital Desk</option>
                        <option value="researcher">Researcher</option>
                      </select>
                      <input className="mr-input" placeholder={role === "hospital" ? "Department (e.g. Emergency)" : "Specialty (optional)"} value={specialty} onChange={(e) => setSpecialty(e.target.value)} />
                    </div>
                    {role === "hospital" && (
                      <select className="mr-select" value={hospitalId} onChange={(e) => setHospitalId(e.target.value)}>
                        {hospitals.map((h) => (
                          <option key={h.id} value={h.id}>
                            {h.name} ({h.city})
                          </option>
                        ))}
                      </select>
                    )}
                  </>
                )}
                <input className="mr-input" type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                <input className="mr-input" type="password" placeholder="Password (min 8 chars)" value={password} onChange={(e) => setPassword(e.target.value)} required />
                {error && <p className="text-xs font-medium text-red-600">{error}</p>}
                <button
                  disabled={loading}
                  className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {loading ? "Processing..." : mode === "login" ? "Sign In" : "Create Account"}
                </button>
              </form>

              <div className="mt-5 rounded-xl border border-blue-100 bg-blue-50/70 p-3 text-xs text-slate-700 space-y-1">
                <p className="font-semibold text-blue-900">Seeded Local Dev Accounts (for testing/viva):</p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button type="button" onClick={() => { setEmail("admin@casetwin.local"); setPassword("Admin@12345"); setMode("login"); }} className="rounded-md bg-white border border-blue-200 px-2.5 py-1 hover:bg-blue-100">Admin</button>
                  <button type="button" onClick={() => { setEmail("doctor@casetwin.local"); setPassword("Doctor@12345"); setMode("login"); }} className="rounded-md bg-white border border-blue-200 px-2.5 py-1 hover:bg-blue-100">Doctor</button>
                  <button type="button" onClick={() => { setEmail("researcher@casetwin.local"); setPassword("Research@12345"); setMode("login"); }} className="rounded-md bg-white border border-blue-200 px-2.5 py-1 hover:bg-blue-100">Researcher</button>
                  <button type="button" onClick={() => { setEmail("aiims@casetwin.local"); setPassword("Hospital@12345"); setMode("login"); }} className="rounded-md bg-white border border-cyan-300 px-2.5 py-1 text-cyan-800 hover:bg-cyan-50">AIIMS Hospital</button>
                  <button type="button" onClick={() => { setEmail("nims@casetwin.local"); setPassword("Hospital@12345"); setMode("login"); }} className="rounded-md bg-white border border-cyan-300 px-2.5 py-1 text-cyan-800 hover:bg-cyan-50">NIMS Hospital</button>
                </div>
              </div>
            </>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:bg-slate-900 dark:border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-blue-600" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Immutable Audit Log</h2>
            </div>
            {user?.role === "admin" && (
              <button onClick={loadAudit} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium hover:bg-slate-50">
                <RefreshCw className="h-3.5 w-3.5" /> Refresh
              </button>
            )}
          </div>

          {user?.role !== "admin" ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
              <FileText className="mx-auto mb-2 h-6 w-6 text-slate-400" />
              Audit logs are restricted to <strong>Admin</strong> role via RBAC API enforcement.
              Sign in as Admin to inspect live security events.
            </div>
          ) : auditError ? (
            <p className="text-xs text-red-600">{auditError}</p>
          ) : (
            <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
              {auditLogs.map((log) => (
                <div key={log.id} className="py-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900 dark:text-white">{log.action}</span>
                    <span className="text-slate-400">{new Date(log.created_at).toLocaleString()}</span>
                  </div>
                  <div className="mt-0.5 text-slate-600 dark:text-slate-400">
                    {log.user_email} ({log.role}) • Resource: <code>{log.resource}</code>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
