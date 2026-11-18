import { Link } from "@tanstack/react-router";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { ChevronRight, Moon } from "lucide-react";

import { cn } from "@/lib/utils";
import { isQuestDone } from "@/lib/game/engine";
import { FREQUENCY_LABEL, LEGENDARY_STAGE } from "@/lib/game/rules";
import { useGame } from "@/lib/game/store";
import type { SanctuaryDragon } from "@/lib/game/types";

import { DRAGON_IMAGES } from "./assets";
import { HpBar } from "./Bars";
import { QuestItem } from "./QuestItem";

const LEGENDARY_IMAGE = DRAGON_IMAGES[LEGENDARY_STAGE]!;

function displayName(d: SanctuaryDragon) {
  return d.name.trim() || `Dragão Lendário (Geração ${d.generation})`;
}

/** Santuário completo (Arquivo de Conquistas). */
export function SanctuaryPanel({ className }: { className?: string }) {
  const { state } = useGame();
  return (
    <section aria-labelledby="sanctuary-title" className={cn("glass sao-frame rounded-lg p-4 sm:p-5", className)}>
      <h2 id="sanctuary-title" className="font-display text-xl font-bold uppercase tracking-wider text-gold text-glow-gold">
        Santuário dos Dragões
      </h2>
      {state.sanctuary.length === 0 ? (
        <p className="mt-1 text-sm text-muted-foreground">
          Quando o dragão de vocês chegar ao estágio Lendário, ele pode ascender para cá — e continua vivo enquanto vocês cuidarem de um hábito
          de bem-estar.
        </p>
      ) : (
        <ul className="mt-4 grid gap-4 md:grid-cols-2">
          {state.sanctuary.map((d) => (
            <SanctuaryCard key={d.id} dragon={d} />
          ))}
        </ul>
      )}
    </section>
  );
}

function SanctuaryCard({ dragon }: { dragon: SanctuaryDragon }) {
  const { state } = useGame();
  const quest = state.quests.find((q) => q.id === dragon.questId);
  const asleep = dragon.hp === 0;
  return (
    <li className={cn("rounded-lg border bg-card/40 p-4", asleep ? "border-hp-danger/50" : "border-gold/40")}>
      <div className="flex items-center gap-4">
        <div className="relative size-24 shrink-0">
          <div className={cn("absolute inset-2 rounded-full blur-2xl", asleep ? "bg-hp-danger/15" : "bg-gold/20")} />
          <img
            src={LEGENDARY_IMAGE}
            alt={displayName(dragon)}
            width={96}
            height={96}
            className={cn("relative size-full object-contain", asleep ? "dragon-fainted" : "dragon-glow animate-float")}
          />
          {asleep && <Moon className="absolute right-0 top-0 size-6 text-hp-danger" aria-hidden />}
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <p className="truncate font-display text-lg font-bold uppercase tracking-wide text-gold">{displayName(dragon)}</p>
          <p className="text-xs text-muted-foreground">
            Geração {dragon.generation} · ascendeu em {format(new Date(dragon.ascendedAt), "dd/MM/yyyy", { locale: ptBR })}
          </p>
          <HpBar value={dragon.hp} size="sm" label={asleep ? "Adormecido" : "HP"} />
        </div>
      </div>
      {quest && (
        <div className="mt-3">
          <p className="hud-label mb-1.5">Guardado pelo hábito ({FREQUENCY_LABEL[quest.frequency]})</p>
          <ul>
            <QuestItem quest={quest} compact />
          </ul>
        </div>
      )}
    </li>
  );
}

/** Resumo do Santuário no Quartel-General. */
export function SanctuarySummary({ className }: { className?: string }) {
  const { state, now } = useGame();
  if (state.sanctuary.length === 0) return null;
  return (
    <section aria-label="Santuário" className={cn("glass rounded-lg p-4", className)}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="hud-label text-gold">Santuário · {state.sanctuary.length} lendário{state.sanctuary.length > 1 ? "s" : ""}</p>
        <Link to="/arquivo" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
          Ver Santuário <ChevronRight className="size-4" />
        </Link>
      </div>
      <ul className="grid gap-2 sm:grid-cols-2">
        {state.sanctuary.map((d) => {
          const quest = state.quests.find((q) => q.id === d.questId);
          const done = quest ? isQuestDone(state, quest, now) : false;
          return (
            <li key={d.id} className="flex items-center gap-3 rounded-md border border-border bg-card/40 p-2">
              <img src={LEGENDARY_IMAGE} alt="" width={40} height={40} className={cn("size-10 object-contain", d.hp === 0 && "dragon-fainted")} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-sm font-semibold uppercase">{displayName(d)}</p>
                <HpBar value={d.hp} size="sm" />
                {quest && (
                  <p className={cn("mt-0.5 truncate text-xs", done ? "text-hp-good" : "text-muted-foreground")}>
                    {done ? "✓ " : ""}
                    {quest.title}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
