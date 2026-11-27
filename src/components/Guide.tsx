import { BookOpen, ExternalLink } from "lucide-react";
import type { Bridge } from "@/lib/useBridge";
import { Card } from "./ui";

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-xs font-bold text-emerald-300">{n}</span>
      <div className="text-sm leading-6 text-zinc-300">{children}</div>
    </li>
  );
}

const A = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-emerald-400 underline-offset-2 hover:underline">
    {children} <ExternalLink size={11} />
  </a>
);

export default function Guide({ b }: { b: Bridge }) {
  const repo = b.settings.repo.trim();
  const gh = repo ? `https://github.com/${repo}` : "https://github.com";
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card title="الطريقة 1: Codespace (الأسهل)" icon={<BookOpen size={16} />}>
        <ol className="space-y-3">
          <Step n={1}>
            افتح الريبو واضغط <b>Code ← Codespaces ← Create</b> (اختار جهاز <b>4-core</b> على الأقل، والأفضل 8-core).{" "}
            {repo && <A href={`https://codespaces.new/${repo}`}>افتح Codespace</A>}
          </Step>
          <Step n={2}>
            استنى التجهيز (بيثبّت Ollama + Mindcraft ويحمّل الموديل) — وبعدها البوت بيشتغل لوحده.
          </Step>
          <Step n={3}>
            في التيرمنال اكتب: <code className="rounded bg-black/50 px-1.5 py-0.5 text-xs" dir="ltr">cat .bridge-token</code> عشان تاخد التوكن.
          </Step>
          <Step n={4}>
            من تبويب <b>PORTS</b> انسخ رابط بورت <b>8787</b> (لازم يكون Public) وحطه هنا مع التوكن ← <b>اتصال</b>.
          </Step>
        </ol>
      </Card>

      <Card title="الطريقة 2: GitHub Workflow" icon={<BookOpen size={16} />}>
        <ol className="space-y-3">
          <Step n={1}>
            في الريبو: <b>Settings ← Secrets and variables ← Actions</b> اعمل Secret اسمه <code className="rounded bg-black/50 px-1.5 text-xs">BRIDGE_TOKEN</code> وقيمته أي كلمة سر طويلة.{" "}
            <A href={`${gh}/settings/secrets/actions`}>افتح الإعدادات</A>
          </Step>
          <Step n={2}>
            من تبويب <b>Actions</b> شغّل <b>Run Minecraft Bot</b> (تقدر تسيب IP السيرفر فاضي وتقوله من هنا).{" "}
            <A href={`${gh}/actions/workflows/bot.yml`}>افتح الـ Workflow</A>
          </Step>
          <Step n={3}>
            اكتب اسم الريبو <code className="rounded bg-black/50 px-1.5 text-xs">owner/repo</code> + التوكن ← اضغط <b>اكتشاف</b> ← <b>اتصال</b>.
          </Step>
          <Step n={4}>
            قوله في الشات: <b>«ادخل السيرفر IP:PORT»</b> وخلاص ✨
          </Step>
        </ol>
        <p className="mt-3 rounded-lg bg-amber-500/10 p-2 text-[11px] leading-5 text-amber-200/80">
          الـ Workflow بيشتغل لحد 6 ساعات كحد أقصى، وبعدها شغّله تاني.
        </p>
      </Card>
    </div>
  );
}
