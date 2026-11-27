import { useState } from "react";
import { LogIn, LogOut, RotateCw, Server, Square } from "lucide-react";
import type { Bridge } from "@/lib/useBridge";
import { Btn, Card, Field, inputCls } from "./ui";

export default function JoinCard({ b, active }: { b: Bridge; active: string | null }) {
  const { join, setJoin, info, ollama } = b;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const models = Array.from(
    new Map([
      ...(info?.catalog ?? []).map((m) => [m.id, `${m.label} — ${m.note}`] as const),
      ...(ollama?.models ?? []).map((m) => [m.name, `${m.name} (متحمّل)`] as const),
    ]),
  );

  const doJoin = async () => {
    setErr("");
    if (!join.host.trim()) return setErr("اكتب IP السيرفر");
    setBusy(true);
    const r = await b.emit("bot:join", { ...join, port: Number(join.port) || 25565 });
    if (!r.ok) setErr(r.error || "فشل");
    setBusy(false);
  };

  return (
    <Card title="دخول سيرفر ماين كرافت" icon={<Server size={16} />}>
      <div className="space-y-3">
        <div className="grid grid-cols-3 gap-2">
          <div className="col-span-2">
            <Field label="IP / العنوان">
              <input
                dir="ltr"
                className={inputCls}
                placeholder="mc.example.com"
                value={join.host}
                onChange={(e) => setJoin({ ...join, host: e.target.value })}
              />
            </Field>
          </div>
          <Field label="البورت">
            <input
              dir="ltr"
              className={inputCls}
              inputMode="numeric"
              value={join.port}
              onChange={(e) => setJoin({ ...join, port: Number(e.target.value.replace(/\D/g, "")) })}
            />
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Field label="اسم البوت">
            <input
              dir="ltr"
              className={inputCls}
              value={join.name}
              onChange={(e) => setJoin({ ...join, name: e.target.value.replace(/[^A-Za-z0-9_]/g, "").slice(0, 16) })}
            />
          </Field>
          <Field label="نمط البوت">
            <select
              className={inputCls}
              value={join.mode}
              onChange={(e) => setJoin({ ...join, mode: e.target.value as typeof join.mode })}
            >
              <option value="assistant">مساعد (ينفّذ أوامري)</option>
              <option value="survival">سيرفايفل (مستقل)</option>
              <option value="creative">كرييتف</option>
              <option value="god_mode">God mode</option>
            </select>
          </Field>
        </div>

        <Field label="موديل Ollama (محلي)" hint={info ? `الموصى به لجهازك (${info.ramGb}GB رام): ${info.recommended}` : undefined}>
          <input dir="ltr" list="models-list" className={inputCls} value={join.model} onChange={(e) => setJoin({ ...join, model: e.target.value })} />
          <datalist id="models-list">
            {models.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </datalist>
        </Field>

        <div className="grid grid-cols-2 gap-2">
          <Field label="نسخة اللعبة">
            <input dir="ltr" className={inputCls} value={join.version} onChange={(e) => setJoin({ ...join, version: e.target.value })} placeholder="auto" />
          </Field>
          <Field label="تسجيل الدخول">
            <select className={inputCls} value={join.auth} onChange={(e) => setJoin({ ...join, auth: e.target.value as typeof join.auth })}>
              <option value="offline">Offline (كراك / LAN)</option>
              <option value="microsoft">Microsoft</option>
            </select>
          </Field>
        </div>

        <label className="flex items-start gap-2 rounded-lg bg-amber-500/5 p-2 text-xs text-amber-200/80">
          <input type="checkbox" className="mt-0.5 accent-amber-500" checked={join.coding} onChange={(e) => setJoin({ ...join, coding: e.target.checked })} />
          <span>السماح للبوت يكتب ويشغّل كود (newAction). أقوى لكن خطر — لا تفعّله على سيرفرات عامة.</span>
        </label>

        {err && <p className="rounded-lg bg-rose-500/10 px-3 py-2 text-xs text-rose-300">{err}</p>}

        <div className="flex flex-wrap gap-2">
          <Btn variant="primary" className="flex-1" onClick={doJoin} disabled={busy}>
            <LogIn size={15} /> {busy ? "جاري..." : "ادخل السيرفر"}
          </Btn>
          <Btn onClick={() => b.emit("bot:leave", active ?? undefined)} disabled={!active} title="خروج">
            <LogOut size={15} />
          </Btn>
          <Btn onClick={() => b.emit("bot:restart", active ?? undefined)} disabled={!active} title="ريستارت">
            <RotateCw size={15} />
          </Btn>
          <Btn variant="amber" onClick={() => b.emit("bot:stop", active ?? undefined)} disabled={!active} title="وقف الأكشن">
            <Square size={15} />
          </Btn>
        </div>
        <p className="text-[11px] leading-5 text-zinc-500">
          💡 تقدر كمان تكتبله في الشات: <span className="text-zinc-300">«ادخل السيرفر mc.example.com:25565»</span> وهو هيدخل لوحده.
        </p>
      </div>
    </Card>
  );
}
