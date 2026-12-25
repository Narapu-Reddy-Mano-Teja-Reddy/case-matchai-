import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  BarChart3,
  BookOpen,
  Building2,
  CheckCircle2,
  Clock,
  FileScan,
  Globe2,
  RefreshCw,
  Users,
  XCircle,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { apiFetch } from "@/lib/v2Api";

interface OverviewData {
  counts: Record<string, number>;
  integrations: Record<string, boolean>;
}

const STEPS = [
  {
    num: "01",
    title: "Upload X-Ray or DICOM",
    desc: "Auto quality check & PII removal before matching.",
    to: "/hybrid",
  },
  {
    num: "02",
    title: "Review Similar Cases",
    desc: "Compare image, clinical text & supporting evidence.",
    to: "/hybrid",
  },
  {
    num: "03",
    title: "Refer or Explain",
    desc: "Find AP/TS hospitals or explain in Telugu, Hindi & Tamil.",
    to: "/india-hospitals",
  },
];

const QUICK_TOOLS = [
  {
    to: "/hybrid",
    title: "Analyze X-Ray",
    desc: "Upload PNG/JPG or .dcm files for hybrid case matching and quality checks.",
    icon: FileScan,
    accent: "text-blue-600 bg-blue-50",
  },
  {
    to: "/india-hospitals",
    title: "India Hospitals & Schemes",
    desc: "Browse Andhra Pradesh & Telangana hospitals with PM-JAY and Aarogyasri.",
    icon: Building2,
    accent: "text-cyan-600 bg-cyan-50",
  },
  {
    to: "/multilingual",
    title: "Patient Voice Assistant",
    desc: "Simplify reports into Telugu, Hindi, Tamil or English with voice playback.",
    icon: Globe2,
    accent: "text-violet-600 bg-violet-50",
  },
  {
    to: "/patients",
    title: "Patients & Timeline",
    desc: "Encrypted records, consent management, and follow-up scan comparisons.",
    icon: Users,
    accent: "text-sky-600 bg-sky-50",
  },
  {
    to: "/research-rag",
    title: "Medical Research Papers",
    desc: "Search live Europe PMC & OpenAlex studies with grounded citations.",
    icon: BookOpen,
    accent: "text-emerald-600 bg-emerald-50",
  },
  {
    to: "/evaluation",
    title: "Benchmarks & Feedback",
    desc: "Measure Precision@5, Recall, MRR, latency and clinician ratings.",
    icon: BarChart3,
    accent: "text-indigo-600 bg-indigo-50",
  },
];

export function OverviewV2Page() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<OverviewData>("/api/v2/analytics/overview");
      setData(res);
    } catch (e: any) {
      setError(e.message || "Backend is offline. Start FastAPI on port 8000.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <AppShell breadcrumb="Home">
      <div className="space-y-10">
        {/* Clean Hero */}
        <section className="rounded-3xl border border-slate-200/80 bg-white p-8 sm:p-10 shadow-sm dark:bg-slate-900 dark:border-slate-800">
          <div className="flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
            <div className="max-w-xl space-y-4">
              <div className="inline-block rounded-xl bg-white px-2 py-1">
                <img
                  src="/casetwin-logo.png"
                  alt="CaseTwin"
                  className="h-14 sm:h-16 w-auto object-contain"
                />
              </div>
              <p className="text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">
                Match chest X-rays with similar past clinical cases, verify with peer-reviewed
                medical research, locate scheme-covered hospitals, and explain reports clearly to patients.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to="/hybrid"
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 transition"
                >
                  Analyze an X-Ray <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/india-hospitals"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200"
                >
                  Find Hospitals
                </Link>
              </div>
            </div>

            {/* 3-Step Workflow Guide */}
            <div className="w-full md:w-80 space-y-3">
              <div className="text-[11px] font-bold uppercase tracking-widest text-slate-400">
                How It Works
              </div>
              {STEPS.map((s) => (
                <Link
                  key={s.num}
                  to={s.to}
                  className="flex items-start gap-3.5 rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 hover:border-blue-200 hover:bg-blue-50/40 transition dark:bg-slate-800/60 dark:border-slate-700"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-[11px] font-bold text-white">
                    {s.num}
                  </span>
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">{s.title}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{s.desc}</div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {error && (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-3.5 text-xs text-red-700">
            <strong>Connection issue:</strong> {error}
          </div>
        )}

        {/* 4 Spacious KPIs */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: "Patients", value: data?.counts.patients ?? "—", icon: Users },
            { label: "Reference Cases", value: data?.counts.reference_cases ?? "—", icon: Activity },
            { label: "Uploaded Scans", value: data?.counts.scans ?? "—", icon: FileScan },
            { label: "Active Referrals", value: data?.counts.referrals_active ?? "—", icon: Clock },
          ].map((kpi) => {
            const Icon = kpi.icon;
            return (
              <div
                key={kpi.label}
                className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:bg-slate-900 dark:border-slate-800"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{kpi.label}</span>
                  <Icon className="h-4 w-4 text-blue-500" />
                </div>
                <div className="mt-2.5 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {kpi.value}
                </div>
              </div>
            );
          })}
        </section>

        {/* Clean 2-Column Workspace Directory */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Workspace Modules</h2>
            <button
              onClick={load}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-500 hover:bg-slate-200/60 hover:text-slate-800"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {QUICK_TOOLS.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className="group rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm transition hover:border-blue-300 hover:shadow-md dark:bg-slate-900 dark:border-slate-800"
                >
                  <div className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${item.accent}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 flex items-center justify-between text-sm font-semibold text-slate-900 group-hover:text-blue-700 dark:text-white">
                    {item.title}
                    <ArrowRight className="h-4 w-4 opacity-0 -translate-x-1 transition group-hover:opacity-100 group-hover:translate-x-0 text-blue-600" />
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    {item.desc}
                  </p>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Minimal System Status Strip */}
        {data && (
          <section className="rounded-2xl border border-slate-200/70 bg-white px-5 py-4 dark:bg-slate-900 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px]">
              <span className="font-semibold text-slate-500 uppercase tracking-wider">Integrations:</span>
              {Object.entries(data.integrations).map(([key, enabled]) => (
                <span key={key} className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                  {enabled ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5 text-slate-400" />
                  )}
                  {key.replace(/_configured$/, "").replace(/_/g, " ")}
                </span>
              ))}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
