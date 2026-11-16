import { Coins } from "lucide-react";

import { cn } from "@/lib/utils";
import { hpTone } from "@/lib/game/rules";

const TONE_BAR = { good: "bar-good", warn: "bar-warn", danger: "bar-danger" } as const;
const TONE_TEXT = { good: "text-hp-good", warn: "text-hp-warn", danger: "text-hp-danger" } as const;

export function HpBar({ value, label = "HP", className, size = "md" }: { value: number; label?: string; className?: string; size?: "sm" | "md" | "lg" }) {
  const tone = hpTone(value);
  return (
    <div className={className}>
      <div className="mb-1 flex items-baseline justify-between">
        <span className="hud-label">{label}</span>
        <span className={cn("font-display text-sm font-bold tabular-nums", TONE_TEXT[tone])}>
          {value}
          <span className="text-muted-foreground">/100</span>
        </span>
      </div>
      <div className={cn("bar-track", size === "sm" ? "h-2" : size === "lg" ? "h-4" : "h-3")}>
        <div className={cn("h-full transition-[width] duration-700 ease-out", TONE_BAR[tone])} style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

export function MeterBar({
  value,
  max,
  label,
  right,
  variant = "xp",
  className,
}: {
  value: number;
  max: number;
  label: string;
  right?: string;
  variant?: "xp" | "gold";
  className?: string;
}) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className={className}>
      <div className="mb-1 flex items-baseline justify-between">
        <span className="hud-label">{label}</span>
        <span className={cn("font-display text-xs font-semibold tabular-nums", variant === "gold" ? "text-gold" : "text-primary")}>
          {right ?? `${value}/${max}`}
        </span>
      </div>
      <div className="bar-track h-2">
        <div className={cn("h-full transition-[width] duration-700 ease-out", variant === "gold" ? "bar-gold" : "bar-xp")} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function CoinAmount({ value, className, prefix = "" }: { value: number; className?: string; prefix?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 font-display font-bold tabular-nums text-gold", className)}>
      <Coins className="size-[1em]" aria-hidden />
      {prefix}
      {value}
    </span>
  );
}
