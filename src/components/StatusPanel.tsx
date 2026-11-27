import { Activity, Drumstick, Heart, MapPin } from "lucide-react";
import type { Bridge } from "@/lib/useBridge";
import { cn } from "@/utils/cn";
import { Bar, Card } from "./ui";

export default function StatusPanel({
  b,
  active,
  setActive,
}: {
  b: Bridge;
  active: string | null;
  setActive: (n: string) => void;
}) {
  const agent = b.agents.find((a) => a.name === active);
  const st = active ? b.states[active] : undefined;
  const g = st?.gameplay;
  const inv = st?.inventory;
  const items = inv ? Object.entries(inv.counts).sort((x, y) => y[1] - x[1]) : [];

  return (
    <Card
      title="حالة البوت"
      icon={<Activity size={16} />}
      right={
        <div className="flex items-center gap-2">
          {b.agents.length > 1 && (
            <select
              className="rounded-md border border-white/10 bg-zinc-950 px-2 py-1 text-xs text-zinc-200"
              value={active ?? ""}
              onChange={(e) => setActive(e.target.value)}
            >
              {b.agents.map((a) => (
                <option key={a.name}>{a.name}</option>
              ))}
            </select>
          )}
          <span
            className={cn(
              "rounded-full px-2.5 py-0.5 text-[11px] font-bold",
              agent?.in_game ? "bg-emerald-500/15 text-emerald-300" : agent ? "bg-amber-500/15 text-amber-300" : "bg-zinc-700/50 text-zinc-400",
            )}
          >
            {agent?.in_game ? "في اللعبة" : agent ? "بيدخل..." : "مفيش بوت"}
          </span>
        </div>
      }
    >
      {!g ? (
        <p className="py-6 text-center text-sm text-zinc-500">
          {agent ? "مستني البوت يدخل اللعبة..." : "اضغط «ادخل السيرفر» عشان يظهر البوت هنا."}
        </p>
      ) : (
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs text-zinc-300">
              <Heart size={14} className="text-rose-400" />
              <div className="flex-1">
                <Bar value={g.health} max={20} color="bg-rose-500" />
              </div>
              <span className="w-10 text-left font-mono">{g.health}/20</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-zinc-300">
              <Drumstick size={14} className="text-amber-400" />
              <div className="flex-1">
                <Bar value={g.hunger} max={20} color="bg-amber-500" />
              </div>
              <span className="w-10 text-left font-mono">{g.hunger}/20</span>
            </div>
          </div>

          <div className="rounded-lg bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">
            ⚙️ {st?.action?.current ?? "—"}
          </div>

          <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
            <Info label="الإحداثيات" value={`${Math.round(g.position.x)}, ${Math.round(g.position.y)}, ${Math.round(g.position.z)}`} icon={<MapPin size={12} />} mono />
            <Info label="البُعد" value={g.dimension} />
            <Info label="البيوم" value={g.biome} />
            <Info label="الوضع" value={g.gamemode} />
            <Info label="الوقت" value={g.timeLabel} />
            <Info label="الطقس" value={g.weather} />
          </dl>

          {st?.nearby && (st.nearby.humanPlayers.length > 0 || st.nearby.entityTypes.length > 0) && (
            <div className="text-xs text-zinc-400">
              {st.nearby.humanPlayers.length > 0 && <p>👥 قريب: <span className="text-zinc-200">{st.nearby.humanPlayers.join(", ")}</span></p>}
              {st.nearby.entityTypes.length > 0 && <p className="mt-1">🐾 كائنات: {[...new Set(st.nearby.entityTypes)].slice(0, 8).join(", ")}</p>}
            </div>
          )}

          <div>
            <p className="mb-1.5 text-xs font-semibold text-zinc-400">
              🎒 الشنطة ({inv?.stacksUsed ?? 0} خانة) {inv?.equipment.mainHand && <span className="text-zinc-500">— في إيده: {inv.equipment.mainHand}</span>}
            </p>
            {items.length === 0 ? (
              <p className="text-xs text-zinc-500">فاضية</p>
            ) : (
              <div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto">
                {items.map(([name, n]) => (
                  <span key={name} className="rounded-md bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-200">
                    {name.replace(/_/g, " ")} <b className="text-emerald-400">×{n}</b>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}

function Info({ label, value, icon, mono }: { label: string; value: string; icon?: React.ReactNode; mono?: boolean }) {
  return (
    <div>
      <dt className="flex items-center gap-1 text-zinc-500">
        {icon}
        {label}
      </dt>
      <dd className={cn("truncate text-zinc-100", mono && "font-mono")} dir="ltr" style={{ textAlign: "right" }}>
        {value}
      </dd>
    </div>
  );
}
