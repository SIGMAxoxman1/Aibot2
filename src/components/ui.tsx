import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/utils/cn";

export function Card({
  title,
  icon,
  right,
  children,
  className,
  bodyClass,
}: {
  title: string;
  icon?: ReactNode;
  right?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClass?: string;
}) {
  return (
    <section className={cn("rounded-2xl border border-white/10 bg-zinc-900/70 shadow-xl backdrop-blur", className)}>
      <header className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
        <h2 className="flex items-center gap-2 text-sm font-bold text-zinc-100">
          {icon && <span className="text-emerald-400">{icon}</span>}
          {title}
        </h2>
        {right}
      </header>
      <div className={cn("p-4", bodyClass)}>{children}</div>
    </section>
  );
}

export const inputCls =
  "w-full rounded-lg border border-white/10 bg-zinc-950/80 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-500 outline-none transition focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20";

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-medium text-zinc-400">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-zinc-500">{hint}</span>}
    </label>
  );
}

type Variant = "primary" | "danger" | "ghost" | "amber";
export function Btn({
  variant = "ghost",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  const v: Record<Variant, string> = {
    primary: "bg-emerald-500 text-zinc-950 hover:bg-emerald-400 font-bold",
    danger: "bg-rose-500/90 text-white hover:bg-rose-500",
    amber: "bg-amber-500/90 text-zinc-950 hover:bg-amber-400 font-semibold",
    ghost: "border border-white/10 bg-white/5 text-zinc-200 hover:bg-white/10",
  };
  return (
    <button
      {...props}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm transition disabled:cursor-not-allowed disabled:opacity-50",
        v[variant],
        className,
      )}
    />
  );
}

export function Bar({ value, max, color }: { value: number; max: number; color: string }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className="h-2.5 overflow-hidden rounded-full bg-zinc-800">
      <div className={cn("h-full rounded-full transition-all", color)} style={{ width: `${pct}%` }} />
    </div>
  );
}

export const fmtBytes = (n: number) =>
  n > 1024 ** 3 ? `${(n / 1024 ** 3).toFixed(1)} GB` : `${Math.round(n / 1024 ** 2)} MB`;
