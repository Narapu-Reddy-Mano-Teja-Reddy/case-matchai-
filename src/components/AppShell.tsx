import { Link, useLocation } from "react-router-dom";
import { Plus, LayoutDashboard, Stethoscope, HeartPulse, User, Info, Settings2 } from "lucide-react";

interface AppShellProps {
  breadcrumb: string;
  children: React.ReactNode;
}

export function AppShell({ breadcrumb, children }: AppShellProps) {
  const location = useLocation();
  const path = location.pathname;

  return (
    <div className="min-h-screen bg-zinc-50/30">
      <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-white/80 backdrop-blur-xl supports-[backdrop-filter]:bg-white/60">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-8">
            <Link to="/" className="group flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-[0.4rem] bg-gradient-to-tr from-zinc-900 to-zinc-800 text-white shadow-[0_1px_3px_rgba(0,0,0,0.1)] ring-1 ring-zinc-900/10 transition-transform duration-300 group-hover:scale-[1.03]">
                <span className="text-[13px] font-bold tracking-wider">CT</span>
              </div>
              <div className="flex flex-col">
                <span className="text-[16px] font-semibold tracking-tight text-zinc-900 leading-none">Case-Twin</span>
                <span className="text-[9px] font-bold text-teal-700 tracking-wider uppercase mt-0.5">Healthcare AI Suite</span>
              </div>
            </Link>

            <nav className="hidden lg:flex items-center space-x-1">
              <Link
                to="/"
                className={`px-3 py-1.5 rounded-full text-[13px] font-medium transition-all duration-200 ${
                  path === '/' ? 'bg-zinc-100/80 text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-50'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <LayoutDashboard className="w-3.5 h-3.5" strokeWidth={2.5} /> Case Twin Engine
                </div>
              </Link>
              <Link
                to="/doctor"
                className={`px-3 py-1.5 rounded-full text-[13px] font-medium transition-all duration-200 ${
                  path === '/doctor' ? 'bg-zinc-100/80 text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-50'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <Stethoscope className="w-3.5 h-3.5 text-teal-600" strokeWidth={2.5} /> Doctor Dashboard
                </div>
              </Link>
              <Link
                to="/patient-suite"
                className={`px-3 py-1.5 rounded-full text-[13px] font-medium transition-all duration-200 ${
                  path === '/patient-suite' ? 'bg-zinc-100/80 text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-50'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <HeartPulse className="w-3.5 h-3.5 text-rose-500" strokeWidth={2.5} /> Healthcare Suite
                </div>
              </Link>
              <Link
                to="/phr"
                className={`px-3 py-1.5 rounded-full text-[13px] font-medium transition-all duration-200 ${
                  path === '/phr' ? 'bg-zinc-100/80 text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-50'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-blue-600" strokeWidth={2.5} /> PHR &amp; FHIR
                </div>
              </Link>
              <Link
                to="/about"
                className={`px-3 py-1.5 rounded-full text-[13px] font-medium transition-all duration-200 ${
                  path === '/about' ? 'bg-zinc-100/80 text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-50'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5" strokeWidth={2.5} /> About
                </div>
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-1.5">
              <Link to="/patient-suite" className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 transition-colors">
                <Settings2 className="h-4 w-4" />
              </Link>
              <div className="w-px h-4 bg-zinc-200 mx-1" />
            </div>

            {breadcrumb && (
              <div className="hidden xl:flex items-center gap-2 text-[12px] font-medium">
                <span className="text-zinc-300">/</span>
                <span className="px-2 py-0.5 rounded-md text-zinc-500 truncate max-w-[200px]">{breadcrumb}</span>
              </div>
            )}

            <Link to="/">
              <button className="flex items-center gap-1.5 rounded-full bg-zinc-900 px-4 py-1.5 text-[13px] font-medium text-white shadow-md shadow-zinc-900/10 hover:bg-zinc-800 transition-all active:scale-[0.98]">
                <Plus className="h-4 w-4" strokeWidth={2.5} />
                New Case
              </button>
            </Link>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl px-4 py-7 sm:px-6 sm:py-9">{children}</main>
    </div>
  );
}
