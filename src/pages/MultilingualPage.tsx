import { useRef, useState } from "react";
import { Download, Globe2, Pause, Play, Square, Volume2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { apiFetch } from "@/lib/v2Api";

const LANGS = [
  { code: "en", label: "English", native: "English" },
  { code: "te", label: "Telugu", native: "తెలుగు" },
  { code: "hi", label: "Hindi", native: "हिन्दी" },
  { code: "ta", label: "Tamil", native: "தமிழ்" },
];

export function MultilingualPage() {
  const [clinicalText, setClinicalText] = useState(
    "Chest X-ray shows right lower lobe consolidation with mild pleural effusion. Patient has history of hypertension and dyspnea. Recommend physician correlation for suspected pneumonia."
  );
  const [language, setLanguage] = useState("te");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const utterRef = useRef<SpeechSynthesisUtterance | null>(null);

  const handleGenerate = async () => {
    if (!clinicalText.trim()) return;
    setLoading(true);
    setError(null);
    stopSpeech();
    try {
      const res = await apiFetch("/api/v2/multilingual/explain", {
        method: "POST",
        body: JSON.stringify({ clinical_text: clinicalText, language }),
      });
      setResult(res);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const stopSpeech = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
    setPaused(false);
  };

  const handlePlayPause = () => {
    if (!result?.simplified_explanation || typeof window === "undefined" || !("speechSynthesis" in window)) {
      setError("Browser Text-to-Speech is not supported in this browser.");
      return;
    }
    if (speaking && !paused) {
      window.speechSynthesis.pause();
      setPaused(true);
      return;
    }
    if (speaking && paused) {
      window.speechSynthesis.resume();
      setPaused(false);
      return;
    }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(result.simplified_explanation);
    u.lang = result.speech_locale || "en-IN";
    u.rate = 0.92;
    u.onend = () => { setSpeaking(false); setPaused(false); };
    u.onerror = () => { setSpeaking(false); setPaused(false); };
    utterRef.current = u;
    window.speechSynthesis.speak(u);
    setSpeaking(true);
    setPaused(false);
  };

  const handleDownloadTranscript = () => {
    if (!result) return;
    const content = [
      `Language: ${result.language_name} (${result.native_name})`,
      `Provider: ${result.provider}`,
      "",
      "=== SIMPLIFIED PATIENT EXPLANATION (NOT OFFICIAL DIAGNOSIS) ===",
      result.simplified_explanation,
      "",
      "=== ORIGINAL CLINICAL REPORT (PRESERVED) ===",
      result.original_clinical_report,
    ].join("\n");
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `casetwin_patient_summary_${result.language}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppShell breadcrumb="Multilingual Patient Assistant">
      <div className="space-y-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:bg-slate-900 dark:border-slate-800">
          <div className="flex items-center gap-2 mb-2">
            <Globe2 className="h-5 w-5 text-violet-600" />
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">Multilingual Patient Voice Assistant</h1>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 mb-4">
            Creates simplified, patient-friendly explanations in English, Telugu, Hindi, and Tamil with
            medical terminology glossaries and browser Text-to-Speech. Original clinical documentation is strictly preserved separately.
          </p>

          <div className="flex flex-wrap gap-2 mb-4">
            {LANGS.map((l) => (
              <button
                key={l.code}
                onClick={() => setLanguage(l.code)}
                className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                  language === l.code
                    ? "border-blue-600 bg-blue-600 text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {l.native} ({l.label})
              </button>
            ))}
          </div>

          <textarea
            className="mr-textarea min-h-[110px]"
            value={clinicalText}
            onChange={(e) => setClinicalText(e.target.value)}
            placeholder="Paste original clinical report excerpt..."
          />
          {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
          <button
            onClick={handleGenerate}
            disabled={loading}
            className="mt-3 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {loading ? "Generating..." : "Generate Patient-Friendly Explanation"}
          </button>
        </div>

        {result && (
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:bg-slate-900 dark:border-slate-800">
              <span className="rounded-md bg-slate-200 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                Official Clinical Report (Preserved Unchanged)
              </span>
              <p className="mt-3 text-sm leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-line">
                {result.original_clinical_report}
              </p>
            </div>

            <div className="rounded-2xl border border-blue-200 bg-white p-5 shadow-sm dark:bg-slate-900 dark:border-blue-900">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <span className="rounded-md bg-blue-100 px-2 py-0.5 text-[10px] font-bold uppercase text-blue-800">
                  Simplified ({result.native_name}) • {result.provider}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={handlePlayPause}
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    {speaking && !paused ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    {speaking && !paused ? "Pause" : paused ? "Resume" : "Listen"}
                  </button>
                  {speaking && (
                    <button onClick={stopSpeech} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-700">
                      <Square className="h-3.5 w-3.5" /> Stop
                    </button>
                  )}
                  <button onClick={handleDownloadTranscript} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                    <Download className="h-3.5 w-3.5" /> Save
                  </button>
                </div>
              </div>
              <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-line">
                {result.simplified_explanation}
              </p>
              <div className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-500">
                <Volume2 className="h-3.5 w-3.5" /> Speech locale: <code>{result.speech_locale}</code> (uses device TTS voices)
              </div>
              <p className="mt-2 rounded-lg bg-amber-50 border border-amber-200 p-2.5 text-[11px] text-amber-900">
                {result.separation_notice}
              </p>
            </div>

            {result.glossary?.length > 0 && (
              <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:bg-slate-900 dark:border-slate-800">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-3">Medical Terminology Glossary ({result.native_name})</h2>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {result.glossary.map((g: any) => (
                    <div key={g.term} className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:bg-slate-800 dark:border-slate-700">
                      <p className="text-xs font-bold text-blue-700 dark:text-blue-300">{g.term}</p>
                      <p className="mt-1 text-xs text-slate-700 dark:text-slate-200">{g.explanation}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
