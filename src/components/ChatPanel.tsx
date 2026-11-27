import { useEffect, useRef, useState } from "react";
import { Bot, MessageSquare, Send, Trash2 } from "lucide-react";
import type { Bridge } from "@/lib/useBridge";
import { cn } from "@/utils/cn";
import { Btn, Card, inputCls } from "./ui";

const QUICK: { label: string; text: string; stop?: boolean }[] = [
  { label: "🙋 تعال عندي", text: "تعال عندي" },
  { label: "🚶 اتبعني", text: "اتبعني وماتبعدش عني" },
  { label: "🪵 اجمع خشب", text: "اجمع 10 قطع خشب" },
  { label: "⛏️ اعمل أدوات", text: "اعمل فأس وبيكاكس من الحجر" },
  { label: "🍖 كُل", text: "كُل أي أكل معاك" },
  { label: "🎒 معاك ايه؟", text: "!inventory" },
  { label: "📍 انت فين؟", text: "!stats" },
  { label: "✋ وقف", text: "!stop", stop: true },
];

export default function ChatPanel({ b, active }: { b: Bridge; active: string | null }) {
  const [text, setText] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [b.chat.length]);

  const send = (t: string, stop?: boolean) => {
    const m = t.trim();
    if (!m) return;
    if (stop) b.emit("bot:stop", active ?? undefined);
    else b.emit("bot:say", { name: active, message: m, from: b.settings.me, opts: b.join });
    setText("");
  };

  return (
    <Card
      title="الشات مع البوت"
      icon={<MessageSquare size={16} />}
      className="flex h-full min-h-[560px] flex-col"
      bodyClass="flex min-h-0 flex-1 flex-col gap-3"
      right={
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1.5 text-[11px] text-zinc-400">
            اسمي في اللعبة
            <input
              dir="ltr"
              className="w-24 rounded-md border border-white/10 bg-zinc-950 px-2 py-1 text-xs text-zinc-100 outline-none focus:border-emerald-500/60"
              value={b.settings.me}
              onChange={(e) => b.setSettings({ ...b.settings, me: e.target.value.replace(/[^A-Za-z0-9_]/g, "").slice(0, 16) })}
            />
          </label>
          <button onClick={() => b.emit("chat:clear")} className="rounded-md p-1.5 text-zinc-500 hover:bg-white/5 hover:text-zinc-200" title="مسح">
            <Trash2 size={14} />
          </button>
        </div>
      }
    >
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto rounded-xl bg-zinc-950/60 p-3" style={{ maxHeight: "52vh" }}>
        {b.chat.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center gap-2 py-16 text-center text-zinc-500">
            <Bot size={36} className="text-emerald-500/50" />
            <p className="text-sm">اكتب أي حاجة للبوت بالعربي أو الإنجليزي.</p>
            <p className="text-xs">مثال: «ادخل السيرفر mc.example.com:25565»</p>
          </div>
        )}
        {b.chat.map((m) =>
          m.role === "system" ? (
            <div key={m.id} className="text-center text-[11px] text-amber-300/80">
              {m.text}
            </div>
          ) : (
            <div key={m.id} className={cn("flex", m.role === "user" ? "justify-start" : "justify-end")}>
              <div
                className={cn(
                  "max-w-[85%] rounded-2xl px-3.5 py-2 text-sm leading-6",
                  m.role === "user" ? "rounded-ss-sm bg-emerald-600/90 text-white" : "rounded-se-sm bg-zinc-800 text-zinc-100",
                )}
              >
                <div className="mb-0.5 text-[10px] font-bold opacity-70">{m.role === "user" ? m.from : `🤖 ${m.agent}`}</div>
                <div className="whitespace-pre-wrap break-words">{m.text}</div>
              </div>
            </div>
          ),
        )}
        <div ref={endRef} />
      </div>

      <div className="flex flex-wrap gap-1.5">
        {QUICK.map((q) => (
          <button
            key={q.label}
            onClick={() => send(q.text, q.stop)}
            className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-zinc-300 transition hover:border-emerald-500/50 hover:text-emerald-300"
          >
            {q.label}
          </button>
        ))}
      </div>

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          send(text);
        }}
      >
        <input className={inputCls} placeholder="قوله يعمل ايه..." value={text} onChange={(e) => setText(e.target.value)} />
        <Btn type="submit" variant="primary" disabled={!text.trim()}>
          <Send size={15} className="rtl:-scale-x-100" /> ابعت
        </Btn>
      </form>
    </Card>
  );
}
