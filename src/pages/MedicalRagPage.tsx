import { useState } from "react";
import { BookOpen, ExternalLink, Search, Sparkles, FileText } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { apiFetch } from "@/lib/v2Api";

export function MedicalRagPage() {
  const [query, setQuery] = useState("community acquired pneumonia chest X-ray diagnostic accuracy");
  const [context, setContext] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch("/api/v2/rag/search", {
        method: "POST",
        body: JSON.stringify({ query, context, limit: 8 }),
      });
      setResult(res);
    } catch (err: any) {
      setError(err.message || "Failed to retrieve research papers.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell breadcrumb="Medical Research RAG">
      <div className="space-y-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:bg-slate-900 dark:border-slate-800">
          <div className="flex items-center gap-2 mb-2">
            <BookOpen className="h-5 w-5 text-emerald-600" />
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">Evidence-Grounded Medical Research RAG</h1>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 mb-4">
            Queries live <strong>Europe PMC</strong> and <strong>OpenAlex</strong> peer-reviewed literature APIs.
            Clearly separates verbatim research evidence from AI-generated / extractive explanations.
          </p>
          <form onSubmit={handleSearch} className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                className="mr-input flex-1"
                placeholder="Enter medical research query (e.g., pulmonary edema chest radiography)..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <button
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                <Search className="h-4 w-4" /> {loading ? "Searching..." : "Retrieve Papers"}
              </button>
            </div>
            <input
              className="mr-input"
              placeholder="Optional clinical context (e.g., 64y female, fever, right lower lobe consolidation)..."
              value={context}
              onChange={(e) => setContext(e.target.value)}
            />
          </form>
          {error && <p className="mt-3 text-xs text-red-600">{error}</p>}
        </div>

        {result && (
          <div className="grid gap-5 lg:grid-cols-5">
            {/* AI Explanation Card (clearly separated) */}
            <div className="lg:col-span-2 space-y-4">
              <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-5 dark:bg-slate-900 dark:border-blue-900">
                <div className="flex items-center gap-2 mb-2">
                  <Sparkles className="h-4 w-4 text-blue-600" />
                  <h2 className="text-sm font-bold text-blue-900 dark:text-blue-200">AI-Generated / Extractive Summary</h2>
                </div>
                <p className="text-xs leading-relaxed whitespace-pre-line text-slate-800 dark:text-slate-200">
                  {result.ai_explanation?.text}
                </p>
                <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-blue-800 dark:text-blue-300">
                  <span className="rounded bg-white px-2 py-0.5 border border-blue-200">Provider: {result.ai_explanation?.provider}</span>
                </div>
                <p className="mt-2 text-[11px] text-slate-600 dark:text-slate-400">{result.ai_explanation?.clearly_labeled}</p>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-900">
                {result.disclaimer}
              </div>
              {result.source_errors?.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-600">
                  <strong>Source notices:</strong> {result.source_errors.join(" | ")}
                </div>
              )}
            </div>

            {/* Retrieved Research Evidence */}
            <div className="lg:col-span-3 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <FileText className="h-4 w-4 text-emerald-600" /> Retrieved Research Evidence ({result.total_retrieved})
                </h2>
              </div>
              {result.papers?.map((p: any, idx: number) => (
                <article key={p.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:bg-slate-900 dark:border-slate-800">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        [{idx + 1}] {p.source_database} • {p.year || "n.d."}
                      </span>
                      <h3 className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">{p.title}</h3>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {p.authors} {p.journal ? `• ${p.journal}` : ""} {p.citation_count ? `• ${p.citation_count} citations` : ""}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-md bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-700">
                      Rel: {(p.relevance_score * 100).toFixed(0)}%
                    </span>
                  </div>
                  {p.abstract && (
                    <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300 line-clamp-4">{p.abstract}</p>
                  )}
                  <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
                    <a
                      href={p.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline"
                    >
                      Open Source Article <ExternalLink className="h-3 w-3" />
                    </a>
                    {p.doi && <span className="text-slate-400">DOI: {p.doi}</span>}
                    {p.pmid && <span className="text-slate-400">PMID: {p.pmid}</span>}
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
