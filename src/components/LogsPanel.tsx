import { useEffect, useRef } from "react";
import { Terminal } from "lucide-react";
import type { Bridge } from "@/lib/useBridge";
import { Btn, Card } from "./ui";

const color: Record<string, string> = {
  mindcraft: "text-sky-300",
  ollama: "text-fuchsia-300",
  bridge: "text-emerald-300",
};

export default function LogsPanel({ b }: { b: Bridge }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [b.logs.length]);

  return (
    <Card
      title="سجل التشغيل (Logs)"
      icon={<Terminal size={16} />}
      right={
        <Btn className="px-2 py-1 text-xs" onClick={() => b.emit("bridge:restart-mindcraft")}>
          ريستارت Mindcraft
        </Btn>
      }
    >
      <div ref={ref} dir="ltr" className="h-56 overflow-y-auto rounded-lg bg-black/60 p-3 font-mono text-[11px] leading-5 text-zinc-300">
        {b.logs.length === 0 && <span className="text-zinc-600">لسه مفيش سجل...</span>}
        {b.logs.map((l, i) => (
          <div key={i} className="whitespace-pre-wrap break-words">
            <span className="text-zinc-600">{new Date(l.ts).toLocaleTimeString("en-GB")} </span>
            <span className={color[l.source] ?? "text-zinc-400"}>[{l.source}]</span> {l.text}
          </div>
        ))}
      </div>
    </Card>
  );
}
