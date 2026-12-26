import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  BarChart3,
  BookOpen,
  Building2,
  FileScan,
  FileText,
  Globe2,
  Home,
  Inbox,
  LayoutDashboard,
  Lock,
  Menu,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Users,
  X,
} from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import { JivaAiDrawer } from "@/components/JivaAiDrawer";

interface AppShellProps {
  breadcrumb: string;
  children: React.ReactNode;
}

const NAV_GROUPS = [
  {
    title: "Clinical",
    items: [
      { to: "/", label: "Home", icon: Home },
      { to: "/hybrid", label: "Analyze X-Ray", icon: FileScan },
      { to: "/matches", label: "Matches", icon: Sparkles },
      { to: "/memo", label: "Referral Memo", icon: FileText },
      { to: "/patients", label: "Patients", icon: Users },
    ],
  },
  {
    title: "Care & Research",
    items: [
      { to: "/india-hospitals", label: "India Hospitals", icon: Building2 },
      { to: "/hospital-inbox", label: "Hospital Inbox", icon: Inbox },
      { to: "/multilingual", label: "Patient Voice", icon: Globe2 },
      { to: "/research-rag", label: "Research Papers", icon: BookOpen },
      { to: "/evaluation", label: "Benchmarks", icon: BarChart3 },
    ],
  },
  {
    title: "Legacy",
    items: [{ to: "/classic", label: "Classic Engine", icon: LayoutDashboard }],
  },
];

export function AppShell({ breadcrumb, children }: AppShellProps) {
  const location = useLocation();
  const path = location.pathname;
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, darkMode, toggleDarkMode, hydrate } = useAuthStore();

  useEffect(() => {
    hydrate();
    if (typeof document !== "undefined") {
      document.documentElement.classList.toggle("dark", darkMode);
    }
  }, [darkMode, hydrate]);

  const SidebarContent = (
    <div className="flex h-full flex-col bg-white dark:bg-slate-900">
      {/* Logo */}
      <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b border-slate-100 dark:border-slate-800">
        <Link to="/" onClick={() => setMobileOpen(false)} className="block w-full">
          <div className="rounded-xl bg-white px-2 py-1.5">
            <img
              src="/casetwin-logo.png"
              alt="CaseTwin — Intelligent Medical Case Matching"
              className="h-12 w-auto object-contain"
            />
          </div>
        </Link>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden ml-2 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Grouped Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
        {NAV_GROUPS.map((group) => (
          <div key={group.title}>
            <div className="px-3 mb-2 text-[10px] font-bold uppercase tracking-widest text-slate-400">
              {group.title}
            </div>
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = path === item.to;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] font-medium transition-colors ${
                      active
                        ? "bg-blue-50 text-blue-700 font-semibold dark:bg-blue-900/40 dark:text-blue-200"
                        : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                    }`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${active ? "text-blue-600 dark:text-blue-300" : "text-slate-400"}`} />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom Controls */}
      <div className="border-t border-slate-100 p-3 space-y-2 dark:border-slate-800">
        <Link
          to="/settings-auth"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 transition hover:border-blue-300 hover:bg-blue-50/50 dark:border-slate-700 dark:bg-slate-800/70"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-700 dark:bg-blue-900/60 dark:text-blue-200">
            <Lock className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-semibold text-slate-900 dark:text-white">
              {user ? user.full_name : "Sign In"}
            </div>
            <div className="text-[10px] uppercase tracking-wider text-slate-500">
              {user ? `${user.role} • Auth & Audit` : "Doctor / Admin / Research"}
            </div>
          </div>
        </Link>

        <button
          onClick={toggleDarkMode}
          className="flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          {darkMode ? "Light Mode" : "Dark Mode"}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] dark:bg-slate-950">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col border-r border-slate-200/80 dark:border-slate-800">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] shadow-xl z-10">{SidebarContent}</aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-200/70 bg-white/85 px-4 sm:px-8 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/85">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h2 className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
              {breadcrumb || "CaseTwin 2.0"}
            </h2>
          </div>

          <div className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-blue-100 bg-blue-50/70 px-3 py-1 text-[11px] font-medium text-blue-700 dark:border-blue-900 dark:bg-blue-950/50 dark:text-blue-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            Clinician Decision Support Only
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-7 sm:px-8 sm:py-10">
          {children}
        </main>
      </div>
      <JivaAiDrawer />
    </div>
  );
}
