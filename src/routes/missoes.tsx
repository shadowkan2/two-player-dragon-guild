import { createFileRoute } from "@tanstack/react-router";
import { formatDistanceStrict } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Briefcase, Clock, HeartPulse, House, Plus, type LucideIcon } from "lucide-react";
import { useState } from "react";

import { PageHeader } from "@/components/game/AppShell";
import { QuestDialog } from "@/components/game/QuestDialog";
import { QuestItem } from "@/components/game/QuestItem";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { isQuestDone, isQuestDueToday, sortQuests } from "@/lib/game/engine";
import { cycleEnd } from "@/lib/game/rules";
import { useGame } from "@/lib/game/store";
import type { Category, Frequency, Quest } from "@/lib/game/types";

export const Route = createFileRoute("/missoes")({
  head: () => ({
    meta: [
      { title: "Quadro de Missões — Guilda" },
      { name: "description", content: "Hábitos saudáveis, deveres da casa e missões da empresa organizados por frequência." },
      { property: "og:title", content: "Quadro de Missões — Guilda" },
      { property: "og:description", content: "Conclua, edite e crie missões diárias, semanais e quinzenais." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MissionsBoard,
});

const CATS: { id: Category; label: string; icon: LucideIcon }[] = [
  { id: "habit", label: "Hábitos", icon: HeartPulse },
  { id: "house", label: "Casa", icon: House },
  { id: "company", label: "Empresa", icon: Briefcase },
];
const FREQS: (Frequency | "all")[] = ["all", "daily", "weekly", "biweekly", "monthly", "once"];
const FREQ_PLURAL: Record<Frequency | "all", string> = { all: "Todas", daily: "Diárias", weekly: "Semanais", biweekly: "Quinzenais", monthly: "Mensais", once: "Únicas" };
const ORDER: Frequency[] = ["daily", "weekly", "biweekly", "monthly", "once"];

function MissionsBoard() {
  const { state, now, me, partner } = useGame();
  const [cat, setCat] = useState<Category>("habit");
  const [freq, setFreq] = useState<Frequency | "all">("all");

  const inCat = state.quests.filter((q) => q.category === cat && (freq === "all" || q.frequency === freq));
  const count = (c: Category) => state.quests.filter((q) => q.category === c && !isQuestDone(state, q, now) && isQuestDueToday(state, q, now)).length;

  return (
    <>
      <PageHeader
        title="Quadro de Missões"
        subtitle="Toque no quadrado para concluir (de novo desfaz). Use ↑ ↓ para mudar a ordem."
        action={
          <QuestDialog defaults={{ category: cat, frequency: freq === "all" ? "daily" : freq, ownerId: me.id }}>
            <Button variant="sao"><Plus /> Nova Missão</Button>
          </QuestDialog>
        }
      />

      <div className="glass mb-3 grid grid-cols-3 gap-1 rounded-lg p-1" role="tablist" aria-label="Categoria">
        {CATS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            role="tab"
            aria-selected={cat === id}
            onClick={() => setCat(id)}
            className={cn(
              "flex items-center justify-center gap-2 rounded-md px-2 py-2.5 font-display text-sm font-semibold uppercase tracking-wider transition-all sm:text-base",
              cat === id ? "bg-primary/15 text-primary shadow-glow" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="size-4" />
            {label}
            <span className="rounded-sm bg-background/60 px-1.5 text-xs tabular-nums">{count(id)}</span>
          </button>
        ))}
      </div>

      <div className="mb-5 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Frequência">
        {FREQS.map((f) => (
          <button
            key={f}
            onClick={() => setFreq(f)}
            aria-pressed={freq === f}
            className={cn(
              "shrink-0 rounded-full border px-3.5 py-1 text-sm transition-colors",
              freq === f ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {FREQ_PLURAL[f]}
          </button>
        ))}
      </div>

      {cat === "habit" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="glass sao-frame rounded-lg p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold uppercase tracking-wider">Meus hábitos · {me.name}</h2>
            </div>
            <QuestDialog defaults={{ category: "habit", frequency: "daily", ownerId: me.id }}>
              <button className="mb-3 flex w-full items-center justify-center gap-2 rounded-md border-2 border-dashed border-primary/50 bg-primary/5 py-3 font-display font-semibold uppercase tracking-wider text-primary transition-all hover:bg-primary/10 hover:shadow-glow">
                <Plus className="size-5" /> Adicionar Hábito Pessoal
              </button>
            </QuestDialog>
            <QuestList quests={inCat.filter((q) => q.ownerId === me.id)} empty="Nenhum hábito com esse filtro." />
          </section>
          <section className="glass rounded-lg p-4">
            <h2 className="mb-1 font-display text-lg font-bold uppercase tracking-wider">Hábitos de {partner.name}</h2>
            <p className="mb-3 text-xs text-muted-foreground">Acompanhe o progresso. Só {partner.name} pode marcar estes hábitos.</p>
            <QuestList quests={inCat.filter((q) => q.ownerId === partner.id)} empty="Nenhum hábito com esse filtro." />
          </section>
          {inCat.some((q) => q.ownerId === null) && (
            <section className="glass rounded-lg p-4 lg:col-span-2">
              <h2 className="mb-1 font-display text-lg font-bold uppercase tracking-wider">Hábitos do casal</h2>
              <p className="mb-3 text-xs text-muted-foreground">Qualquer um dos dois pode marcar. Os do Santuário mantêm os dragões lendários vivos.</p>
              <QuestList quests={inCat.filter((q) => q.ownerId === null)} empty="Nenhum hábito com esse filtro." />
            </section>
          )}
        </div>
      )}

      {cat !== "habit" && (
        <div className="space-y-4">
          {ORDER.filter((f) => freq === "all" || f === freq).map((f) => {
            const quests = inCat.filter((q) => q.frequency === f);
            if (quests.length === 0 && (freq === "all" || cat === "house")) return null;
            return <FrequencySection key={f} freq={f} quests={quests} showOwner={cat === "company"} />;
          })}
          {inCat.length === 0 && (
            <div className="glass sao-frame rounded-lg p-8 text-center">
              <p className="font-display text-lg uppercase tracking-wider">
                {cat === "company" ? "Nenhuma demanda da empresa ainda" : "Nenhuma missão com esse filtro"}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {cat === "company" ? "Cada sócio cadastra as próprias demandas, com responsável, prazo e frequência." : "Crie uma nova missão para começar."}
              </p>
              <QuestDialog defaults={{ category: cat, frequency: cat === "company" ? "once" : "daily", ownerId: me.id }}>
                <Button variant="sao" className="mt-4"><Plus /> Nova Missão</Button>
              </QuestDialog>
            </div>
          )}
        </div>
      )}
    </>
  );
}

function FrequencySection({ freq, quests, showOwner }: { freq: Frequency; quests: Quest[]; showOwner: boolean }) {
  const { state, now } = useGame();
  const end = cycleEnd(freq, now, state.guild.biweeklyAnchor);
  const done = quests.filter((q) => isQuestDone(state, q, now)).length;
  return (
    <section className="glass rounded-lg p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-lg font-bold uppercase tracking-wider">
          {FREQ_PLURAL[freq]} <span className="text-sm text-muted-foreground">{done}/{quests.length}</span>
        </h2>
        {end && (
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <Clock className="size-3.5" /> Encerra em {formatDistanceStrict(end, now, { locale: ptBR })}
          </span>
        )}
      </div>
      <QuestList quests={quests} showOwner={showOwner} empty="Nada aqui ainda." />
    </section>
  );
}

function QuestList({ quests, showOwner = false, empty }: { quests: Quest[]; showOwner?: boolean; empty: string }) {
  const { state, now } = useGame();
  if (quests.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  const sorted = sortQuests(quests);
  const ids = sorted.map((q) => q.id);
  return (
    <ul className="space-y-2">
      {sorted.map((q) => (
        <QuestItem key={q.id} quest={q} showOwner={showOwner} siblings={ids} />
      ))}
    </ul>
  );
}
