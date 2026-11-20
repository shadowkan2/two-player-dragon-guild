import { formatDistanceStrict, format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { ArrowDown, ArrowUp, Check, Lock, Pencil, Trash2 } from "lucide-react";

import { cn } from "@/lib/utils";
import { completeQuest, deleteQuest, isQuestDone, isQuestDueToday, isSanctuaryQuest, moveQuest, undoQuest } from "@/lib/game/engine";
import { FREQUENCY_LABEL, dayKey, daysLabel, rewardFor } from "@/lib/game/rules";
import { useGame } from "@/lib/game/store";
import type { Quest } from "@/lib/game/types";

import { AVATARS } from "./assets";
import { CoinAmount } from "./Bars";
import { ConfirmButton } from "./ConfirmButton";
import { QuestDialog } from "./QuestDialog";
import { WaterMini } from "./WaterTracker";

export function QuestItem({
  quest,
  showOwner = false,
  compact = false,
  siblings,
}: {
  quest: Quest;
  showOwner?: boolean;
  compact?: boolean;
  /** Ids da lista onde a missão aparece (em ordem); mostra as setas ↑ ↓. */
  siblings?: string[];
}) {
  const { state, now, dispatch } = useGame();
  const done = isQuestDone(state, quest, now);
  const r = rewardFor(quest);
  const resting = !done && !isQuestDueToday(state, quest, now);
  const lockedForMe = quest.category === "habit" && quest.ownerId !== null && quest.ownerId !== state.activePlayer;
  const pos = siblings ? siblings.indexOf(quest.id) : -1;
  const move = (dir: -1 | 1) => siblings && dispatch((s) => moveQuest(s, quest.id, dir, siblings));
  const owner = quest.ownerId ? state.players[quest.ownerId] : null;
  const doneBy = quest.completedBy ? state.players[quest.completedBy] : null;
  const overdue = !done && quest.deadline && quest.deadline < dayKey(now);

  const toggle = () =>
    dispatch((s, n) => (done ? undoQuest(s, quest.id, n) : completeQuest(s, quest.id, s.activePlayer, n)));

  return (
    <li
      className={cn(
        "group flex items-center gap-3 rounded-md border border-border bg-card/50 px-3 py-2.5 transition-colors",
        done ? "border-hp-good/30 bg-hp-good/5" : "hover:border-primary/40",
        overdue && "border-hp-danger/50",
      )}
    >
      {siblings && !compact && (
        <div className="-ml-1.5 flex shrink-0 flex-col">
          <button
            type="button"
            onClick={() => move(-1)}
            disabled={pos <= 0}
            aria-label={`Subir ${quest.title}`}
            className="rounded-sm p-0.5 text-muted-foreground transition-colors hover:text-primary disabled:pointer-events-none disabled:opacity-25"
          >
            <ArrowUp className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={() => move(1)}
            disabled={pos < 0 || pos >= siblings.length - 1}
            aria-label={`Descer ${quest.title}`}
            className="rounded-sm p-0.5 text-muted-foreground transition-colors hover:text-primary disabled:pointer-events-none disabled:opacity-25"
          >
            <ArrowDown className="size-3.5" />
          </button>
        </div>
      )}
      <button
        type="button"
        onClick={toggle}
        disabled={lockedForMe}
        aria-pressed={done}
        aria-label={done ? `Desfazer: ${quest.title}` : `Concluir: ${quest.title}`}
        title={lockedForMe ? `Só ${owner?.name} pode marcar este hábito` : done ? "Clique para desfazer" : "Concluir missão"}
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-md border-2 transition-all",
          done
            ? "border-hp-good bg-hp-good text-primary-foreground"
            : "border-primary/60 text-primary hover:bg-primary/15 hover:shadow-glow",
          lockedForMe && "cursor-not-allowed border-border text-muted-foreground opacity-60 hover:bg-transparent hover:shadow-none",
        )}
      >
        {done ? <Check className="size-5" strokeWidth={3} /> : lockedForMe ? <Lock className="size-4" /> : null}
      </button>

      <div className="min-w-0 flex-1">
        <p className={cn("truncate font-medium", done && "text-muted-foreground line-through decoration-hp-good/60")}>{quest.title}</p>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
          {!compact && <span className="uppercase tracking-wider">{FREQUENCY_LABEL[quest.frequency]}</span>}
          {quest.days.length > 0 && <span className="text-foreground/70">{daysLabel(quest.days)}</span>}
          {resting && <span className="rounded-sm border border-border px-1 uppercase tracking-wider">Descanso hoje</span>}
          {isSanctuaryQuest(quest) && <span className="text-gold">Santuário</span>}
          <span className="text-primary">+{r.xp} XP</span>
          <CoinAmount value={r.coins} prefix="+" className="text-xs" />
          {r.playerHp > 0 && <span className="text-hp-good">+{r.playerHp} HP</span>}
          {r.dragonHp > 0 && <span className="text-hp-good">+{r.dragonHp} HP dragão</span>}
          {quest.deadline && (
            <span className={cn(overdue ? "font-semibold text-hp-danger" : "text-foreground/70")}>
              Prazo {format(new Date(quest.deadline + "T12:00:00"), "dd/MM", { locale: ptBR })}
              {!done && !overdue && ` · ${formatDistanceStrict(new Date(quest.deadline + "T23:59:59"), now, { locale: ptBR })}`}
            </span>
          )}
        </div>
        {quest.tracker === "water" && quest.ownerId && <WaterMini playerId={quest.ownerId} />}
      </div>

      {(showOwner && owner) || (done && doneBy) ? (
        <img
          src={AVATARS[(done && doneBy ? doneBy : owner)!.id]}
          alt={done && doneBy ? `Feito por ${doneBy.name}` : `Responsável: ${owner?.name}`}
          title={done && doneBy ? `Feito por ${doneBy.name}` : `Responsável: ${owner?.name}`}
          width={28}
          height={28}
          className={cn("size-7 shrink-0 rounded-sm object-cover ring-1", done ? "ring-hp-good" : "ring-border")}
        />
      ) : null}

      {!compact && (
        <div className="flex shrink-0 items-center">
          <QuestDialog quest={quest}>
            <button type="button" className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary" aria-label={`Editar ${quest.title}`}>
              <Pencil className="size-4" />
            </button>
          </QuestDialog>
          {!isSanctuaryQuest(quest) && (
          <ConfirmButton
            title="Excluir missão?"
            description={`"${quest.title}" será removida do quadro. O histórico de conclusões continua salvo.`}
            onConfirm={() => dispatch((s) => deleteQuest(s, quest.id))}
          >
            <button type="button" className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-destructive/15 hover:text-destructive" aria-label={`Excluir ${quest.title}`}>
              <Trash2 className="size-4" />
            </button>
          </ConfirmButton>
          )}
        </div>
      )}
    </li>
  );
}
