import { Link, createFileRoute } from "@tanstack/react-router";
import { ChevronRight, HeartPulse, Vault } from "lucide-react";

import { PageHeader } from "@/components/game/AppShell";
import { CoinAmount, MeterBar } from "@/components/game/Bars";
import { DragonPanel } from "@/components/game/DragonPanel";
import { SanctuarySummary } from "@/components/game/Sanctuary";
import { PlayerCard } from "@/components/game/PlayerCard";
import { QuestItem } from "@/components/game/QuestItem";
import { WaterTracker } from "@/components/game/WaterTracker";
import { byOrder, isQuestDone, isQuestDueToday, todayHabitProgress } from "@/lib/game/engine";
import { HEALTHY_STREAK_GOAL } from "@/lib/game/rules";
import { useGame } from "@/lib/game/store";
import type { Quest } from "@/lib/game/types";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Quartel-General — Guilda" },
      { name: "description", content: "Painel do casal: avatares, HP, XP, o dragão da guilda e as missões pendentes de hoje." },
      { property: "og:title", content: "Quartel-General — Guilda" },
      { property: "og:description", content: "Avatares, dragão da guilda e missões de hoje em um só painel." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { state, now, me } = useGame();
  const habit = todayHabitProgress(state, now);
  const done = (q: Quest) => isQuestDone(state, q, now);
  // Dias de descanso: a missão só aparece pendente nos dias marcados.
  const today = (q: Quest) => done(q) || isQuestDueToday(state, q, now);

  const myHabits = state.quests.filter((q) => q.category === "habit" && q.ownerId === me.id && q.frequency === "daily" && today(q)).sort(byOrder);
  const houseDaily = state.quests.filter((q) => q.category === "house" && q.frequency === "daily" && today(q)).sort(byOrder);
  const myCompany = state.quests
    .filter((q) => q.category === "company" && q.ownerId === me.id && !done(q) && isQuestDueToday(state, q, now) && (q.frequency !== "once" || q.deadline))
    .sort((a, b) => (a.deadline ?? "9").localeCompare(b.deadline ?? "9"));
  const pendingWeekly = state.quests.filter((q) => q.category === "house" && q.frequency === "weekly" && !done(q) && isQuestDueToday(state, q, now)).length;
  const pendingBiweekly = state.quests.filter((q) => q.category === "house" && q.frequency === "biweekly" && !done(q) && isQuestDueToday(state, q, now)).length;
  const pendingMonthly = state.quests.filter((q) => q.category === "house" && q.frequency === "monthly" && !done(q) && isQuestDueToday(state, q, now)).length;

  return (
    <>
      <PageHeader title="Quartel-General" subtitle={format(now, "EEEE, d 'de' MMMM", { locale: ptBR })} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1.25fr_1fr] lg:items-start">
        <DragonPanel className="order-first sm:col-span-2 lg:order-2 lg:col-span-1" />
        <PlayerCard playerId="p1" className="lg:order-1" />
        <PlayerCard playerId="p2" className="lg:order-3" />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <div className="glass rounded-lg p-4">
          <p className="hud-label flex items-center gap-1.5"><HeartPulse className="size-3.5" /> Dias saudáveis seguidos</p>
          <MeterBar className="mt-2" label="Sequência" value={state.guild.healthyStreak} max={HEALTHY_STREAK_GOAL} right={`${state.guild.healthyStreak}/${HEALTHY_STREAK_GOAL}`} variant="gold" />
        </div>
        <div className="glass rounded-lg p-4">
          <p className="hud-label">Hábitos do casal hoje</p>
          <MeterBar className="mt-2" label="Concluídos" value={habit.done} max={habit.total} />
        </div>
        <Link to="/taverna" className="glass group flex items-center justify-between rounded-lg p-4 transition-colors hover:border-gold/50">
          <div>
            <p className="hud-label flex items-center gap-1.5"><Vault className="size-3.5" /> Baú da Guilda</p>
            <CoinAmount value={state.guild.chest} className="mt-1 text-2xl text-glow-gold" />
          </div>
          <ChevronRight className="size-5 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-gold" />
        </Link>
      </div>

      <SanctuarySummary className="mt-4" />

      <WaterTracker className="mt-4" />

      <section className="glass sao-frame mt-4 rounded-lg p-4 sm:p-5" aria-labelledby="today-title">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 id="today-title" className="font-display text-xl font-bold uppercase tracking-wider">Missões de hoje</h2>
          <Link to="/missoes" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
            Abrir quadro completo <ChevronRight className="size-4" />
          </Link>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <QuestGroup title={`Hábitos de ${me.name}`} quests={myHabits} />
          <QuestGroup title="Casa · Diárias (quem fizer, marca)" quests={houseDaily} />
          {myCompany.length > 0 && <QuestGroup title="Empresa · Minhas demandas" quests={myCompany} />}
        </div>

        {(pendingWeekly > 0 || pendingBiweekly > 0 || pendingMonthly > 0) && (
          <p className="mt-4 text-sm text-muted-foreground">
            Ainda faltam <span className="font-semibold text-foreground">{pendingWeekly} semanais</span>,{" "}
            <span className="font-semibold text-foreground">{pendingBiweekly} quinzenais</span> e{" "}
            <span className="font-semibold text-foreground">{pendingMonthly} mensais</span> da casa.{" "}
            <Link to="/missoes" className="text-primary hover:underline">Ver no quadro</Link>
          </p>
        )}
      </section>
    </>
  );
}

function QuestGroup({ title, quests }: { title: string; quests: Quest[] }) {
  return (
    <div>
      <h3 className="hud-label mb-2">{title}</h3>
      {quests.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nada por aqui.</p>
      ) : (
        <ul className="space-y-2">
          {quests.map((q) => (
            <QuestItem key={q.id} quest={q} compact />
          ))}
        </ul>
      )}
    </div>
  );
}
