import { useEffect, useState } from "react";
import { BarChart3, Download, Play, ThumbsDown, ThumbsUp, Upload, AlertTriangle } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AppShell } from "@/components/AppShell";
import { API_BASE, apiFetch } from "@/lib/v2Api";

export function EvaluationPage() {
  const [runs, setRuns] = useState<any[]>([]);
  const [selectedRun, setSelectedRun] = useState<any>(null);
  const [feedback, setFeedback] = useState<any>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wImage, setWImage] = useState(0.45);
  const [wClinical, setWClinical] = useState(0.4);
  const [wMetadata, setWMetadata] = useState(0.15);

  const loadAll = async () => {
    try {
      const [runsRes, fbRes] = await Promise.all([
        apiFetch<{ runs: any[] }>("/api/v2/evaluation/runs"),
        apiFetch<any>("/api/v2/feedback/analytics"),
      ]);
      setRuns(runsRes.runs);
      if (!selectedRun && runsRes.runs.length > 0) setSelectedRun(runsRes.runs[0]);
      setFeedback(fbRes);
    } catch (e: any) {
      setError(e.message);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleRunBenchmark = async () => {
    setRunning(true);
    setError(null);
    try {
      const run = await apiFetch("/api/v2/evaluation/run", {
        method: "POST",
        body: JSON.stringify({
          name: `Benchmark (${Math.round(wImage * 100)}/${Math.round(wClinical * 100)}/${Math.round(wMetadata * 100)})`,
          w_image: wImage,
          w_clinical: wClinical,
          w_metadata: wMetadata,
        }),
      });
      setSelectedRun(run);
      await loadAll();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setRunning(false);
    }
  };

  const handleUploadCustomDataset = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRunning(true);
    setError(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const run = await apiFetch("/api/v2/evaluation/run", {
        method: "POST",
        body: JSON.stringify({
          name: `Custom Dataset: ${file.name}`,
          custom_dataset: parsed,
          w_image: wImage,
          w_clinical: wClinical,
          w_metadata: wMetadata,
        }),
      });
      setSelectedRun(run);
      await loadAll();
    } catch (err: any) {
      setError(`Custom dataset failed: ${err.message}`);
    } finally {
      setRunning(false);
      e.target.value = "";
    }
  };

  const chartData = selectedRun
    ? Object.entries(selectedRun.strategies || {}).map(([key, val]: [string, any]) => ({
        strategy: val.display_name || key,
        "P@5": Number((val.metrics.precision_at_5 * 100).toFixed(1)),
        "R@5": Number((val.metrics.recall_at_5 * 100).toFixed(1)),
        "P@10": Number((val.metrics.precision_at_10 * 100).toFixed(1)),
        "MRR": Number((val.metrics.mrr * 100).toFixed(1)),
        latency: val.metrics.latency_mean_ms,
      }))
    : [];

  return (
    <AppShell breadcrumb="Model Evaluation & Feedback Center">
      <div className="space-y-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:bg-slate-900 dark:border-slate-800">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900 dark:text-white">
                <BarChart3 className="h-5 w-5 text-indigo-600" /> Research Evaluation Dashboard
              </h1>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Reproducible leave-one-out IR benchmarks: Precision@5/10, Recall@5/10, MRR &amp; retrieval latency.
                Zero fabricated MedSigLIP or CLIP metrics.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                <Upload className="h-4 w-4" /> Upload Labeled JSON
                <input type="file" accept=".json" className="hidden" onChange={handleUploadCustomDataset} />
              </label>
              <button
                onClick={handleRunBenchmark}
                disabled={running}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                <Play className="h-4 w-4" /> {running ? "Running..." : "Run Benchmark"}
              </button>
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3 text-xs">
            <label className="space-y-1">
              <span className="font-medium text-slate-700 dark:text-slate-300">Image Weight: {wImage.toFixed(2)}</span>
              <input type="range" min="0" max="1" step="0.05" value={wImage} onChange={(e) => setWImage(Number(e.target.value))} className="mr-slider" />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700 dark:text-slate-300">Clinical Weight: {wClinical.toFixed(2)}</span>
              <input type="range" min="0" max="1" step="0.05" value={wClinical} onChange={(e) => setWClinical(Number(e.target.value))} className="mr-slider" />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700 dark:text-slate-300">Metadata Weight: {wMetadata.toFixed(2)}</span>
              <input type="range" min="0" max="1" step="0.05" value={wMetadata} onChange={(e) => setWMetadata(Number(e.target.value))} className="mr-slider" />
            </label>
          </div>

          {error && <p className="mt-3 text-xs text-red-600">{error}</p>}
        </div>

        {selectedRun && (
          <>
            {!selectedRun.encoder_status?.live_medsiglip_vs_clip_ready && (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <div>
                  <strong>Honest Encoder Status:</strong> {selectedRun.encoder_status?.note}
                </div>
              </div>
            )}

            <div className="grid gap-5 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:bg-slate-900 dark:border-slate-800">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">Retrieval Quality Metrics (%)</h2>
                  <div className="flex gap-2">
                    <a href={`${API_BASE}/api/v2/evaluation/runs/${selectedRun.id}/export?format=csv`} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50">
                      <Download className="h-3 w-3" /> CSV
                    </a>
                    <a href={`${API_BASE}/api/v2/evaluation/runs/${selectedRun.id}/export?format=json`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50">
                      <Download className="h-3 w-3" /> JSON
                    </a>
                  </div>
                </div>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="strategy" tick={{ fontSize: 10 }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar dataKey="P@5" fill="#2563eb" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="R@5" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="MRR" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:bg-slate-900 dark:border-slate-800 overflow-x-auto">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
                  Run Details: {selectedRun.name} ({selectedRun.num_queries} queries / {selectedRun.num_corpus} corpus)
                </h2>
                <table className="w-full text-xs text-left">
                  <thead className="border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2 pr-2">Strategy</th>
                      <th className="py-2 px-2">P@5</th>
                      <th className="py-2 px-2">R@5</th>
                      <th className="py-2 px-2">P@10</th>
                      <th className="py-2 px-2">R@10</th>
                      <th className="py-2 px-2">MRR</th>
                      <th className="py-2 pl-2">ms</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {Object.entries(selectedRun.strategies || {}).map(([key, val]: [string, any]) => (
                      <tr key={key}>
                        <td className="py-2 pr-2 font-medium text-slate-900 dark:text-white">{val.display_name}</td>
                        <td className="py-2 px-2">{(val.metrics.precision_at_5 * 100).toFixed(1)}%</td>
                        <td className="py-2 px-2">{(val.metrics.recall_at_5 * 100).toFixed(1)}%</td>
                        <td className="py-2 px-2">{(val.metrics.precision_at_10 * 100).toFixed(1)}%</td>
                        <td className="py-2 px-2">{(val.metrics.recall_at_10 * 100).toFixed(1)}%</td>
                        <td className="py-2 px-2 font-semibold">{(val.metrics.mrr * 100).toFixed(1)}%</td>
                        <td className="py-2 pl-2 text-slate-500">{val.metrics.latency_mean_ms}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-3 text-[11px] text-slate-500">{selectedRun.notes}</p>
              </div>
            </div>
          </>
        )}

        {/* Saved Run History */}
        {runs.length > 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:bg-slate-900 dark:border-slate-800">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-3">Saved Experiment Runs ({runs.length})</h2>
            <div className="flex flex-wrap gap-2">
              {runs.map((r) => (
                <button
                  key={r.id}
                  onClick={() => setSelectedRun(r)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                    selectedRun?.id === r.id
                      ? "border-blue-600 bg-blue-50 text-blue-700"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {r.name} • {new Date(r.created_at).toLocaleDateString()}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Doctor Feedback Analytics Center */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:bg-slate-900 dark:border-slate-800">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Doctor Feedback &amp; Adaptive Reranking Center</h2>
            {feedback && (
              <div className="flex items-center gap-3 text-xs font-semibold">
                <span className="inline-flex items-center gap-1 text-emerald-700"><ThumbsUp className="h-3.5 w-3.5" /> {feedback.positive} Helpful</span>
                <span className="inline-flex items-center gap-1 text-rose-700"><ThumbsDown className="h-3.5 w-3.5" /> {feedback.negative} Not Helpful</span>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-700">Min safeguard: n ≥ {feedback.min_feedback_for_rerank}</span>
              </div>
            )}
          </div>
          {feedback?.safeguard_note && <p className="text-xs text-slate-600 dark:text-slate-400 mb-3">{feedback.safeguard_note}</p>}
          {feedback?.by_case?.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2 pr-3">Case ID</th>
                    <th className="py-2 px-2">Diagnosis</th>
                    <th className="py-2 px-2">👍</th>
                    <th className="py-2 px-2">👎</th>
                    <th className="py-2 px-2">Total</th>
                    <th className="py-2 pl-2">Rerank Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {feedback.by_case.map((row: any) => (
                    <tr key={row.matched_case_id}>
                      <td className="py-2 pr-3 font-mono">{row.matched_case_id}</td>
                      <td className="py-2 px-2">{row.matched_diagnosis || "—"}</td>
                      <td className="py-2 px-2 text-emerald-700 font-semibold">{row.up}</td>
                      <td className="py-2 px-2 text-rose-700 font-semibold">{row.down}</td>
                      <td className="py-2 px-2">{row.total}</td>
                      <td className="py-2 pl-2">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${row.rerank_active ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
                          {row.rerank_active ? "Active" : "Collecting (below min)"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-xs text-slate-500">No clinician feedback recorded yet. Rate matched cases in the Hybrid Retrieval Lab.</p>
          )}
        </div>
      </div>
    </AppShell>
  );
}
