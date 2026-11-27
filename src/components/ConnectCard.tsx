import { useState } from "react";
import { KeyRound, Loader2, Plug, Search, Unplug } from "lucide-react";
import type { Bridge } from "@/lib/useBridge";
import { Btn, Card, Field, inputCls } from "./ui";

export default function ConnectCard({ b, compact }: { b: Bridge; compact?: boolean }) {
  const { settings, setSettings, conn, error } = b;
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const find = async () => {
    setBusy(true);
    setMsg("");
    try {
      const url = await b.discover(settings.repo);
      setSettings((s) => ({ ...s, url }));
      setMsg("✅ لقيت البوت! حط التوكن واضغط اتصال");
    } catch (e) {
      setMsg("⚠️ " + (e as Error).message);
    }
    setBusy(false);
  };

  const connected = conn === "connected";

  return (
    <Card
      title="الاتصال بالبوت"
      icon={<Plug size={16} />}
      right={
        <span
          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
            connected
              ? "bg-emerald-500/15 text-emerald-300"
              : conn === "connecting"
                ? "bg-amber-500/15 text-amber-300"
                : conn === "error"
                  ? "bg-rose-500/15 text-rose-300"
                  : "bg-zinc-700/50 text-zinc-400"
          }`}
        >
          {connected ? "متصل" : conn === "connecting" ? "بيتوصل..." : conn === "error" ? "خطأ" : "مش متصل"}
        </span>
      }
    >
      <div className="space-y-3">
        <Field label="رابط الجسر (Bridge URL)" hint="Codespace: https://اسم-8787.app.github.dev — أو اضغط اكتشاف تلقائي لو بتشغّله من Workflow">
          <input
            dir="ltr"
            className={inputCls}
            placeholder="https://xxxx-8787.app.github.dev"
            value={settings.url}
            onChange={(e) => setSettings({ ...settings, url: e.target.value })}
          />
        </Field>
        <Field label="التوكن (BRIDGE_TOKEN)">
          <div className="relative">
            <KeyRound size={14} className="pointer-events-none absolute start-3 top-3 text-zinc-500" />
            <input
              dir="ltr"
              type="password"
              className={inputCls + " ps-9"}
              placeholder="••••••••"
              value={settings.token}
              onChange={(e) => setSettings({ ...settings, token: e.target.value })}
              onKeyDown={(e) => e.key === "Enter" && b.connect(settings.url, settings.token)}
            />
          </div>
        </Field>
        {!compact && (
          <Field label="ريبو GitHub (للاكتشاف التلقائي)">
            <div className="flex gap-2">
              <input
                dir="ltr"
                className={inputCls}
                placeholder="owner/repo"
                value={settings.repo}
                onChange={(e) => setSettings({ ...settings, repo: e.target.value })}
              />
              <Btn onClick={find} disabled={busy}>
                {busy ? <Loader2 size={15} className="animate-spin" /> : <Search size={15} />}
                اكتشاف
              </Btn>
            </div>
          </Field>
        )}
        {msg && <p className="text-xs text-zinc-300">{msg}</p>}
        {error && <p className="rounded-lg bg-rose-500/10 px-3 py-2 text-xs text-rose-300">{error}</p>}
        <div className="flex gap-2">
          {connected ? (
            <Btn variant="danger" className="flex-1" onClick={b.disconnect}>
              <Unplug size={15} /> فصل
            </Btn>
          ) : (
            <Btn variant="primary" className="flex-1" onClick={() => b.connect(settings.url, settings.token)}>
              {conn === "connecting" ? <Loader2 size={15} className="animate-spin" /> : <Plug size={15} />}
              اتصال
            </Btn>
          )}
        </div>
      </div>
    </Card>
  );
}
