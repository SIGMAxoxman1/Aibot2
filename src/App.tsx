import { useEffect, useState } from "react";
import { Pickaxe } from "lucide-react";
import { useBridge } from "@/lib/useBridge";
import ConnectCard from "@/components/ConnectCard";
import JoinCard from "@/components/JoinCard";
import ChatPanel from "@/components/ChatPanel";
import StatusPanel from "@/components/StatusPanel";
import OllamaPanel from "@/components/OllamaPanel";
import LogsPanel from "@/components/LogsPanel";
import Guide from "@/components/Guide";

export default function App() {
  const b = useBridge();
  const [selected, setSelected] = useState<string | null>(null);
  const connected = b.conn === "connected";

  const active =
    (selected && b.agents.some((a) => a.name === selected) ? selected : null) ??
    (b.agents.find((a) => a.in_game) ?? b.agents[0])?.name ??
    null;

  useEffect(() => {
    document.documentElement.dir = "rtl";
    document.documentElement.lang = "ar";
  }, []);

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100" style={{ fontFamily: "'Segoe UI', Tahoma, 'Noto Sans Arabic', system-ui, sans-serif" }}>
      <div className="pointer-events-none fixed inset-0 -z-0 bg-[radial-gradient(ellipse_at_top,rgba(16,185,129,0.12),transparent_60%),radial-gradient(ellipse_at_bottom_left,rgba(120,80,40,0.12),transparent_55%)]" />

      <div className="relative mx-auto max-w-7xl px-4 py-6">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-700 shadow-lg shadow-emerald-900/50">
              <Pickaxe className="text-zinc-950" size={26} />
            </div>
            <div>
              <h1 className="text-xl font-extrabold tracking-tight">لوحة تحكم بوت ماين كرافت</h1>
              <p className="text-xs text-zinc-400">Mindcraft + Ollama — ذكاء اصطناعي محلي بدون API خارجي</p>
            </div>
          </div>
          {connected && (
            <div className="flex items-center gap-2 rounded-full bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-300">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              متصل بالجسر {b.info?.env && `· ${b.info.env}`}
            </div>
          )}
        </header>

        {!connected ? (
          <div className="space-y-4">
            <div className="mx-auto max-w-xl">
              <ConnectCard b={b} />
            </div>
            <Guide b={b} />
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <ChatPanel b={b} active={active} />
            </div>
            <div className="space-y-4">
              <JoinCard b={b} active={active} />
              <StatusPanel b={b} active={active} setActive={setSelected} />
            </div>
            <div className="lg:col-span-2">
              <LogsPanel b={b} />
            </div>
            <div className="space-y-4">
              <OllamaPanel b={b} />
              <ConnectCard b={b} compact />
            </div>
          </div>
        )}

        <footer className="mt-8 text-center text-[11px] text-zinc-600">
          مبني فوق <a className="underline" href="https://github.com/mindcraft-bots/mindcraft" target="_blank" rel="noreferrer">Mindcraft</a> و{" "}
          <a className="underline" href="https://ollama.com" target="_blank" rel="noreferrer">Ollama</a>
        </footer>
      </div>
    </div>
  );
}
