import { format } from "date-fns";
import { Droplets, GlassWater, Minus, Undo2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { addWater, undoLastWater, waterToday } from "@/lib/game/engine";
import { PLAYER_IDS, WATER_GOAL_ML } from "@/lib/game/rules";
import { useGame } from "@/lib/game/store";
import type { PlayerId } from "@/lib/game/types";

import { AVATARS } from "./assets";

const nf = new Intl.NumberFormat("pt-BR");
export const formatMl = (ml: number) => `${nf.format(ml)} ml`;

const QUICK = [200, 300, 500];

function WaterBar({ ml, className }: { ml: number; className?: string }) {
  const pct = Math.min(100, (ml / WATER_GOAL_ML) * 100);
  return (
    <div className={cn("bar-track h-3", className)}>
      <div className={cn("h-full transition-[width] duration-700 ease-out", ml >= WATER_GOAL_ML ? "bar-good" : "bar-xp")} style={{ width: `${pct}%` }} />
    </div>
  );
}

/** Mini barra usada dentro do item do hábito de água. */
export function WaterMini({ playerId }: { playerId: PlayerId }) {
  const { state, now } = useGame();
  const w = waterToday(state, playerId, now);
  return (
    <div className="mt-1.5 flex items-center gap-2">
      <WaterBar ml={w.ml} className="h-1.5 flex-1" />
      <span className="shrink-0 font-display text-xs font-semibold tabular-nums text-primary">
        {formatMl(w.ml)} / {formatMl(WATER_GOAL_ML)}
      </span>
    </div>
  );
}

export function WaterTracker({ className }: { className?: string }) {
  const { state, now, me, dispatch } = useGame();
  const [custom, setCustom] = useState("");
  const mine = waterToday(state, me.id, now);
  const missing = Math.max(0, WATER_GOAL_ML - mine.ml);

  const add = (ml: number) => dispatch((s, n) => addWater(s, s.activePlayer, ml, n));

  return (
    <section aria-labelledby="water-title" className={cn("glass sao-frame rounded-lg p-4 sm:p-5", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="water-title" className="flex items-center gap-2 font-display text-xl font-bold uppercase tracking-wider">
          <Droplets className="size-5 text-primary" /> Água de hoje
        </h2>
        <span className="hud-label">Meta {formatMl(WATER_GOAL_ML)} por jogador</span>
      </div>

      <div className="mt-4 grid gap-5 md:grid-cols-[1.4fr_1fr]">
        <div>
          <p className="hud-label">{me.name} · você</p>
          <p className="mt-1 font-display text-4xl font-bold tabular-nums text-primary text-glow">
            {nf.format(mine.ml)}
            <span className="text-lg text-muted-foreground"> / {formatMl(WATER_GOAL_ML)}</span>
          </p>
          <WaterBar ml={mine.ml} className="mt-2 h-4" />
          <p className="mt-1.5 text-sm text-muted-foreground">
            {missing > 0 ? <>Faltam <span className="font-semibold text-foreground">{formatMl(missing)}</span> para concluir o hábito.</> : <span className="font-semibold text-hp-good">Meta batida! Hábito concluído.</span>}
          </p>

          <div className="mt-3 flex flex-wrap gap-2">
            {QUICK.map((ml) => (
              <Button key={ml} variant="sao" size="sm" onClick={() => add(ml)}>
                <GlassWater /> +{ml} ml
              </Button>
            ))}
          </div>
          <form
            className="mt-2 flex flex-wrap items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (add(Number(custom))) setCustom("");
            }}
          >
            <Input
              aria-label="Outra quantidade em ml"
              type="number"
              inputMode="numeric"
              min={1}
              step={50}
              placeholder="Outro valor (ml)"
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              className="w-40"
            />
            <Button type="submit" variant="hud" size="sm" disabled={!custom}>Somar</Button>
            <Button type="button" variant="ghost" size="sm" disabled={mine.entries.length === 0} onClick={() => dispatch((s, n) => undoLastWater(s, s.activePlayer, n))}>
              <Undo2 /> Desfazer último
            </Button>
          </form>
        </div>

        <div className="space-y-4">
          {PLAYER_IDS.filter((id) => id !== me.id).map((id) => {
            const w = waterToday(state, id, now);
            return (
              <div key={id}>
                <div className="mb-1 flex items-center gap-2">
                  <img src={AVATARS[id]} alt="" width={24} height={24} className="size-6 rounded-sm object-cover" />
                  <span className="hud-label flex-1 truncate">{state.players[id].name}</span>
                  <span className="font-display text-sm font-semibold tabular-nums text-primary">{formatMl(w.ml)}</span>
                </div>
                <WaterBar ml={w.ml} />
              </div>
            );
          })}

          <div>
            <p className="hud-label mb-1.5">Seus registros de hoje</p>
            {mine.entries.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum copo registrado ainda.</p>
            ) : (
              <ul className="max-h-32 space-y-1 overflow-y-auto pr-1 text-sm">
                {mine.entries.map((e, i) => (
                  <li key={`${e.at}-${i}`} className="flex items-center justify-between rounded-sm bg-background/40 px-2 py-1">
                    <span className="text-muted-foreground">{format(new Date(e.at), "HH:mm")}</span>
                    <span className={cn("inline-flex items-center gap-1 font-display font-semibold tabular-nums", e.ml < 0 ? "text-hp-danger" : "text-primary")}>
                      {e.ml < 0 && <Minus className="size-3" />}
                      {e.ml > 0 ? "+" : ""}
                      {formatMl(Math.abs(e.ml))}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
