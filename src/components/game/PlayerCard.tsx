import { AlertTriangle } from "lucide-react";

import { cn } from "@/lib/utils";
import { renamePlayer } from "@/lib/game/engine";
import { hpTone, levelInfo, rankForLevel } from "@/lib/game/rules";
import { useGame } from "@/lib/game/store";
import type { PlayerId } from "@/lib/game/types";

import { AVATARS } from "./assets";
import { CoinAmount, HpBar, MeterBar } from "./Bars";
import { EditableName } from "./EditableName";

export function PlayerCard({ playerId, className }: { playerId: PlayerId; className?: string }) {
  const { state, dispatch } = useGame();
  const p = state.players[playerId];
  const lvl = levelInfo(p.xp);
  const isMe = state.activePlayer === playerId;
  const critical = hpTone(p.hp) === "danger";

  return (
    <section
      aria-label={`Status de ${p.name}`}
      className={cn("glass sao-frame rounded-lg p-4", critical && "sao-frame-danger", className)}
    >
      <div className="flex items-center gap-3">
        <div className={cn("relative shrink-0 rounded-md p-0.5", isMe ? "bg-primary shadow-glow" : "bg-border")}>
          <img src={AVATARS[playerId]} alt={`Avatar de ${p.name}`} width={64} height={64} className="size-14 rounded-[5px] object-cover sm:size-16" />
          <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-sm bg-background px-1.5 font-display text-[11px] font-bold text-primary">
            Nv.{lvl.level}
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <EditableName
            label="Nome do jogador"
            value={p.name}
            onSave={(v) => dispatch((s) => renamePlayer(s, playerId, v))}
            className="font-display text-lg font-bold uppercase tracking-wide"
          />
          <p className="font-display text-sm text-primary">{rankForLevel(lvl.level)}</p>
          <div className="mt-0.5 flex items-center gap-2">
            <CoinAmount value={p.coins} className="text-sm" />
            {isMe && <span className="rounded-sm border border-primary/40 px-1.5 text-[10px] font-semibold uppercase tracking-widest text-primary">Você</span>}
          </div>
        </div>
      </div>
      <div className="mt-4 space-y-2.5">
        <HpBar value={p.hp} />
        <MeterBar label="XP" value={lvl.current} max={lvl.needed} />
      </div>
      {critical && (
        <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-hp-danger">
          <AlertTriangle className="size-3.5" /> HP crítico — cumpra hábitos para se curar
        </p>
      )}
    </section>
  );
}
