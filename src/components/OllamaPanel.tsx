import { useState } from "react";
import { Cpu, Download } from "lucide-react";
import type { Bridge } from "@/lib/useBridge";
import { Btn, Card, fmtBytes, inputCls } from "./ui";

export default function OllamaPanel({ b }: { b: Bridge }) {
  const { ollama, info, pulls } = b;
  const [custom, setCustom] = useState("");

  const pull = (m: string) => m.trim() && b.emit("ollama:pull", m.trim());
  const installed = new Set((ollama?.models ?? []).map((m) => (m.name.includes(":") ? m.name : m.name + ":latest")));
  const has = (id: string) => installed.has(id.includes(":") ? id : id + ":latest");

  return (
    <Card
      title="Ollama (الذكاء الاصطناعي المحلي)"
      icon={<Cpu size={16} />}
      right={
        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${ollama?.running ? "bg-emerald-500/15 text-emerald-300" : "bg-rose-500/15 text-rose-300"}`}>
          {ollama?.running ? `شغّال v${ollama.version}` : "واقف"}
        </span>
      }
    >
      <div className="space-y-3">
        {info && (
          <p className="text-xs text-zinc-400">
            الجهاز: <b className="text-zinc-200">{info.cpus} CPU</b> · <b className="text-zinc-200">{info.ramGb}GB RAM</b> · البيئة:{" "}
            <b className="text-zinc-200">{info.env}</b>
          </p>
        )}

        {ollama?.loaded.length ? (
          <p className="rounded-lg bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-200">
            🔥 محمّل في الرام: {ollama.loaded.map((m) => `${m.name} (${fmtBytes(m.size)})`).join(", ")}
          </p>
        ) : null}

        <ul className="space-y-1.5">
          {info?.catalog.map((m) => {
            const p = pulls[m.id];
            const pct = p && p.total ? Math.round((p.completed / p.total) * 100) : 0;
            return (
              <li key={m.id} className="rounded-lg border border-white/5 bg-zinc-950/50 px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-zinc-100" dir="ltr" style={{ textAlign: "right" }}>
                      {m.id}
                      {m.id === info.recommended && <span className="ms-2 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] text-emerald-300">موصى به</span>}
                    </p>
                    <p className="truncate text-[11px] text-zinc-500">{m.note}</p>
                  </div>
                  {has(m.id) ? (
                    <span className="text-[11px] font-bold text-emerald-400">✓ متحمّل</span>
                  ) : (
                    <Btn className="px-2 py-1 text-xs" onClick={() => pull(m.id)} disabled={!!p || !ollama?.running}>
                      <Download size={12} /> تحميل
                    </Btn>
                  )}
                </div>
                {p && (
                  <div className="mt-2">
                    <div className="h-1.5 overflow-hidden rounded-full bg-zinc-800">
                      <div className="h-full bg-emerald-500 transition-all" style={{ width: `${p.error ? 100 : pct}%` }} />
                    </div>
                    <p className="mt-1 text-[10px] text-zinc-500">{p.error ? `❌ ${p.error}` : `${p.status} ${pct ? pct + "%" : ""}`}</p>
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        <div className="flex gap-2">
          <input dir="ltr" className={inputCls} placeholder="أي موديل من ollama.com/library" value={custom} onChange={(e) => setCustom(e.target.value)} />
          <Btn
            onClick={() => {
              pull(custom);
              setCustom("");
            }}
            disabled={!custom.trim() || !ollama?.running}
          >
            <Download size={14} />
          </Btn>
        </div>
        <p className="text-[11px] leading-5 text-zinc-500">
          ⚠️ الموديلات بتشتغل على CPU في Codespaces/Actions (مفيش GPU). كل ما الموديل أكبر كل ما الرد أبطأ.
        </p>
      </div>
    </Card>
  );
}
