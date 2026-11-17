import { Skull, Sparkles } from "lucide-react";

import { cn } from "@/lib/utils";
import { renameDragon, rescueProgress } from "@/lib/game/engine";
import { DRAGON_STAGES, combinedLevel, dragonStage, dragonStageIndex } from "@/lib/game/rules";
import { useGame } from "@/lib/game/store";

import { DRAGON_IMAGES } from "./assets";
import { HpBar, MeterBar } from "./Bars";
import { EditableName } from "./EditableName";

export function DragonPanel({ className }: { className?: string }) {
  const { state, now, dispatch } = useGame();
  const { dragon } = state;
  const level = combinedLevel(state.players);
  const stage = dragonStageIndex(level);
  const current = dragonStage(stage);
  const next = DRAGON_STAGES[stage + 1];
  const rescue = rescueProgress(state, now);

  return (
    <section
      aria-label="Dragão da Guilda"
      className={cn(
        "glass sao-frame relative flex flex-col items-center overflow-hidden rounded-lg p-5",
        dragon.fainted && "sao-frame-danger animate-danger",
        className,
      )}
    >
      <p className="hud-label">Mascote da Guilda</p>
      <EditableName
        label="Nome do dragão"
        value={dragon.name}
        placeholder="Dar um nome ao dragão"
        onSave={(v) => dispatch((s) => renameDragon(s, v))}
        className="mt-1 font-display text-2xl font-bold uppercase tracking-wider text-glow"
        inputClassName="text-center text-xl"
      />
      <p className={cn("font-display text-sm font-semibold uppercase tracking-[0.2em]", dragon.fainted ? "text-hp-danger" : "text-gold")}>
        {dragon.fainted ? "Desmaiado · Estado Crítico" : current.name}
      </p>

      <div className="relative my-3 flex aspect-square w-full max-w-[280px] items-center justify-center">
        <div className={cn("absolute inset-6 rounded-full blur-3xl", dragon.fainted ? "bg-hp-danger/20" : "bg-primary/15")} />
        <img
          src={DRAGON_IMAGES[stage] ?? DRAGON_IMAGES[0]}
          alt={current.name}
          width={280}
          height={280}
          className={cn("relative h-full w-full object-contain", dragon.fainted ? "dragon-fainted" : "dragon-glow animate-float")}
        />
        {dragon.fainted && <Skull className="absolute size-14 text-hp-danger drop-shadow-lg" aria-hidden />}
      </div>

      <div className="w-full space-y-3">
        <HpBar value={dragon.hp} size="lg" label="HP do Dragão" />
        {next ? (
          <MeterBar
            label={`Evolução → ${next.name}`}
            value={level - current.minLevel}
            max={next.minLevel - current.minLevel}
            right={`Nível do casal ${level}/${next.minLevel}`}
            variant="gold"
          />
        ) : (
          <p className="flex items-center justify-center gap-1.5 font-display text-sm text-gold text-glow-gold">
            <Sparkles className="size-4" /> Forma máxima alcançada
          </p>
        )}
      </div>

      {dragon.fainted && (
        <div className="mt-4 w-full rounded-md border border-hp-danger/50 bg-hp-danger/10 p-3">
          <p className="font-display text-sm font-bold uppercase tracking-wider text-hp-danger">Missão de Resgate</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Concluam 100% das tarefas diárias de hoje para reviver o dragão com 50% de HP.
          </p>
          <MeterBar className="mt-2" label="Diárias concluídas" value={rescue.done} max={rescue.total} />
        </div>
      )}
    </section>
  );
}
