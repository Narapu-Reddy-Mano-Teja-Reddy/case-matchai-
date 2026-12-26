import { useState } from "react";
import { Bot, Send, Sparkles, X } from "lucide-react";
import { apiFetch } from "@/lib/v2Api";

interface ChatMsg {
  role: "user" | "assistant";
  text: string;
  links?: Array<{ title: string; url: string }>;
}

const QUICK_PROMPTS = [
  "Explain consolidation vs pleural effusion",
  "Which schemes cover AP & Telangana hospitals?",
  "Find recent research on pneumonia chest X-ray",
  "How does CaseTwin hybrid retrieval work?",
];

export function JivaAiDrawer() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: "assistant",
      text: "Hi! I'm **Jiva AI**, your clinical decision-support assistant across CaseTwin 2.0.\nAsk me about chest findings, medical research papers, AP/Telangana health schemes, or how to navigate the platform. *(Always verify clinical decisions with a qualified doctor.)*",
    },
  ]);

  const sendMessage = async (rawText?: string) => {
    const q = (rawText ?? input).trim();
    if (!q || loading) return;
    setInput("");
    setMessages((prev) => [...prev, { role: "user", text: q }]);
    setLoading(true);

    const ql = q.toLowerCase();
    try {
      // 1. If asking about research/papers/studies -> query live Europe PMC / OpenAlex RAG
      if (/(paper|research|study|studies|journal|evidence|pubmed|pmc)/.test(ql)) {
        const res = await apiFetch("/api/v2/rag/search", {
          method: "POST",
          body: JSON.stringify({ query: q, limit: 3 }),
        });
        const links = (res.papers || []).slice(0, 3).map((p: any) => ({
          title: `${p.title} (${p.year || "n.d."})`,
          url: p.url,
        }));
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            text: res.ai_explanation?.text || "Retrieved peer-reviewed studies below:",
            links,
          },
        ]);
        return;
      }

      // 2. If asking about schemes / hospitals
      if (/(scheme|pm-jay|pmjay|aarogyasri|hospital|telangana|andhra|ap)/.test(ql)) {
        const res = await apiFetch<{ hospitals: any[] }>("/api/v2/hospitals/india");
        const count = res.hospitals?.length || 14;
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            text: `CaseTwin tracks **${count} major government & private hospitals** across Andhra Pradesh & Telangana.\n\n• **Ayushman Bharat PM-JAY** (National, Helpline 14555)\n• **AP Aarogyasri / Dr. NTR Vaidya Seva** (Helpline 104)\n• **Telangana Aarogyasri** (Helpline 104)\n\nOpen **India Hospitals** in the sidebar to filter, view the Leaflet map, calculate OSRM routes, and send referrals to Hospital Inbox.`,
            links: [
              { title: "PM-JAY Official Portal", url: "https://hospitals.pmjay.gov.in/" },
              { title: "AP Aarogyasri Portal", url: "https://www.ysraarogyasri.ap.gov.in/" },
              { title: "Telangana Aarogyasri Portal", url: "https://www.aarogyasri.telangana.gov.in/" },
            ],
          },
        ]);
        return;
      }

      // 3. If asking how hybrid retrieval / platform works
      if (/(hybrid|weight|score|rerank|grad-cam|gradcam|dicom|benchmark|mrr)/.test(ql)) {
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            text: "CaseTwin 2.0 combines **3 signals** for Hybrid Retrieval:\n• **Image Similarity** (visual descriptor / MedSigLIP when configured)\n• **Clinical Score** (suspected finding, symptoms, comorbidities)\n• **Metadata Score** (age, sex, modality, PA/AP view)\n\nPlus **bounded clinician feedback reranking** (activates only after ≥ 3 ratings, capped at ±12%) so individual ratings never override clinical evidence.",
          },
        ]);
        return;
      }

      // 4. Explain common medical terms via our multilingual glossary service
      if (/(explain|what is|vs|difference|meaning|consolidation|effusion|edema|cardiomegaly|pneumothorax|atelectasis|pneumonia)/.test(ql)) {
        const res = await apiFetch("/api/v2/multilingual/explain", {
          method: "POST",
          body: JSON.stringify({ clinical_text: q, language: "en" }),
        });
        const glossaryText = (res.glossary || [])
          .map((g: any) => `• **${g.term}:** ${g.explanation}`)
          .join("\n");
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            text: glossaryText
              ? `${glossaryText}\n\n*For Telugu, Hindi, or Tamil with audio playback, open **Patient Voice** in the sidebar.*`
              : res.simplified_explanation,
          },
        ]);
        return;
      }

      // 5. Fallback: try /chat_twin MedGemma endpoint if configured
      const fd = new FormData();
      fd.append("query", q);
      fd.append("case_text", "General CaseTwin 2.0 clinician decision-support question.");
      const res = await fetch(`${import.meta.env.VITE_API_URL ?? "http://localhost:8000"}/chat_twin`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text:
            data.reply ||
            "I can help search medical research papers, explain chest X-ray terms, or guide you to AP/Telangana hospitals and schemes. Try one of the quick buttons below!",
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: "Couldn't reach the backend right now. If Render free tier was sleeping, wait ~30 seconds and try again.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Global Floating Button */}
      <button
        onClick={() => setOpen(true)}
        className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-blue-700 to-cyan-500 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/30 hover:scale-[1.03] active:scale-[0.98] transition print:hidden"
        aria-label="Ask Jiva AI"
      >
        <Sparkles className="h-4 w-4" />
        Ask Jiva AI
      </button>

      {/* Slide-Over Drawer */}
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end print:hidden">
          <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={() => setOpen(false)} />
          <div className="relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-2xl dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 bg-gradient-to-r from-blue-700 to-cyan-600 text-white">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/20">
                  <Bot className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold leading-none">Jiva AI</h2>
                  <p className="text-[11px] text-blue-100 mt-0.5">Clinical Decision-Support Assistant</p>
                </div>
              </div>
              <button onClick={() => setOpen(false)} className="rounded-lg p-1.5 hover:bg-white/20" aria-label="Close Jiva AI">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`max-w-[90%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                    m.role === "user"
                      ? "ml-auto bg-blue-600 text-white"
                      : "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100"
                  }`}
                >
                  {m.text.replace(/\*\*/g, "")}
                  {m.links && m.links.length > 0 && (
                    <div className="mt-2 space-y-1 border-t border-slate-200/60 pt-2">
                      {m.links.map((lk, i) => (
                        <a
                          key={i}
                          href={lk.url}
                          target="_blank"
                          rel="noreferrer"
                          className="block text-[11px] font-semibold text-blue-700 hover:underline dark:text-blue-300"
                        >
                          ↗ {lk.title}
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {loading && (
                <div className="w-fit rounded-2xl bg-slate-100 px-4 py-2 text-xs text-slate-500">
                  Jiva AI is thinking...
                </div>
              )}
            </div>

            {/* Quick Prompts */}
            <div className="flex flex-wrap gap-1.5 border-t border-slate-100 px-4 py-2.5 bg-slate-50/70 dark:bg-slate-900 dark:border-slate-800">
              {QUICK_PROMPTS.map((p) => (
                <button
                  key={p}
                  onClick={() => sendMessage(p)}
                  className="rounded-full border border-blue-200 bg-white px-2.5 py-1 text-[10px] font-medium text-blue-700 hover:bg-blue-50"
                >
                  {p}
                </button>
              ))}
            </div>

            {/* Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage();
              }}
              className="flex items-center gap-2 border-t border-slate-200 p-3 dark:border-slate-800"
            >
              <input
                className="mr-input flex-1"
                placeholder="Ask Jiva AI anything..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
