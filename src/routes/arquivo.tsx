import { createFileRoute } from "@tanstack/react-router";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useState } from "react";

import { PageHeader } from "@/components/game/AppShell";
import { AVATARS, medalIcon, rewardIcon } from "@/components/game/assets";
import { CoinAmount } from "@/components/game/Bars";
import { SanctuaryPanel } from "@/components/game/Sanctuary";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { MEDALS } from "@/lib/game/medals";
import { CATEGORY_LABEL, PLAYER_IDS } from "@/lib/game/rules";
import { useGame } from "@/lib/game/store";
import type { EventKind, PlayerId } from "@/lib/game/types";

export const Route = createFileRoute("/arquivo")({
  head: () => ({
    meta: [
      { title: "Arquivo de Conquistas — Guilda" },
      { name: "description", content: "Histórico de missões concluídas, prêmios resgatados, medalhas e diário de bordo da guilda." },
      { property: "og:title", content: "Arquivo de Conquistas — Guilda" },
      { property: "og:description", content: "Quem fez o quê, quando, e quantos pontos ganhou." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Archive,
});

const when = (iso: string) => format(new Date(iso), "dd/MM/yy · HH:mm", { locale: ptBR });

const EVENT_TONE: Record<EventKind, string> = {
  penalty: "border-hp-danger text-hp-danger",
  faint: "border-hp-danger text-hp-danger",
  rescue: "border-hp-good text-hp-good",
  streak: "border-gold text-gold",
  levelup: "border-primary text-primary",
  evolve: "border-gold text-gold",
  medal: "border-gold text-gold",
  transfer: "border-primary text-primary",
  info: "border-hp-warn text-hp-warn",
};

function Archive() {
  const { state } = useGame();
  const [who, setWho] = useState<PlayerId | "all">("all");
  const list = state.completions.filter((c) => who === "all" || c.playerId === who);
  const unlocked = new Map(state.medals.map((m) => [m.id, m.at]));

  return (
    <>
      <PageHeader title="Arquivo de Conquistas" subtitle="Tudo o que a guilda já realizou." />

      <div className="mb-5 grid grid-cols-2 gap-3">
        {PLAYER_IDS.map((id) => {
          const mine = state.completions.filter((c) => c.playerId === id);
          return (
            <div key={id} className="glass flex items-center gap-3 rounded-lg p-3">
              <img src={AVATARS[id]} alt="" width={40} height={40} className="size-10 rounded-md object-cover" />
              <div className="min-w-0">
                <p className="truncate font-display font-semibold uppercase">{state.players[id].name}</p>
                <p className="text-xs text-muted-foreground">
                  <span className="text-foreground">{mine.length}</span> missões · <span className="text-primary">{mine.reduce((a, c) => a + c.xp, 0)} XP</span>
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <SanctuaryPanel className="mb-5" />

      <Tabs defaultValue="missions">
        <TabsList className="glass h-auto w-full flex-wrap justify-start gap-1 p-1">
          <TabsTrigger value="missions">Missões</TabsTrigger>
          <TabsTrigger value="rewards">Prêmios</TabsTrigger>
          <TabsTrigger value="medals">Medalhas {state.medals.length}/{MEDALS.length}</TabsTrigger>
          <TabsTrigger value="log">Diário de bordo</TabsTrigger>
        </TabsList>

        <TabsContent value="missions" className="mt-4">
          <div className="mb-3 flex gap-2">
            {(["all", ...PLAYER_IDS] as const).map((id) => (
              <button
                key={id}
                onClick={() => setWho(id)}
                aria-pressed={who === id}
                className={cn("rounded-full border px-3 py-1 text-sm", who === id ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground")}
              >
                {id === "all" ? "Todos" : state.players[id].name}
              </button>
            ))}
          </div>
          {list.length === 0 ? (
            <Empty text="Nenhuma missão concluída ainda. A primeira conquista está a um clique!" />
          ) : (
            <ul className="glass divide-y divide-border rounded-lg">
              {list.map((c) => (
                <li key={c.id} className="flex items-center gap-3 px-3 py-2.5">
                  <img src={AVATARS[c.playerId]} alt={state.players[c.playerId].name} width={32} height={32} className="size-8 shrink-0 rounded-sm object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{c.questTitle}</p>
                    <p className="text-xs text-muted-foreground">
                      {state.players[c.playerId].name} · {CATEGORY_LABEL[c.category]} · {when(c.at)}
                    </p>
                  </div>
                  <div className="shrink-0 text-right text-xs">
                    <p className="font-display font-bold text-primary">+{c.xp} XP</p>
                    <CoinAmount value={c.coins} prefix="+" className="text-xs" />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="rewards" className="mt-4">
          {state.redemptions.length === 0 ? (
            <Empty text="Nenhum prêmio resgatado ainda. Visitem a Taverna!" />
          ) : (
            <ul className="glass divide-y divide-border rounded-lg">
              {state.redemptions.map((r) => {
                const Icon = rewardIcon(state.rewards.find((x) => x.id === r.rewardId)?.icon ?? "gift");
                return (
                  <li key={r.id} className="flex items-center gap-3 px-3 py-2.5">
                    <Icon className="size-6 shrink-0 text-gold" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{r.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {r.scope === "guild" ? "Baú do Casal" : "Individual"} · por {state.players[r.playerId].name} · {when(r.at)}
                      </p>
                    </div>
                    <CoinAmount value={r.cost} prefix="-" className="text-sm" />
                  </li>
                );
              })}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="medals" className="mt-4">
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {MEDALS.map((m) => {
              const Icon = medalIcon(m.icon);
              const at = unlocked.get(m.id);
              return (
                <li key={m.id} className={cn("glass flex flex-col items-center rounded-lg p-4 text-center", at ? "sao-frame border-gold/40" : "opacity-50")}>
                  <div className={cn("flex size-14 items-center justify-center rounded-full border-2", at ? "border-gold bg-gold/10 text-gold shadow-glow-gold" : "border-border text-muted-foreground")}>
                    <Icon className="size-7" />
                  </div>
                  <p className="mt-2 font-display font-bold uppercase tracking-wide">{m.title}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{m.description}</p>
                  {at && <p className="mt-1.5 text-[11px] text-gold">{format(new Date(at), "dd/MM/yy", { locale: ptBR })}</p>}
                </li>
              );
            })}
          </ul>
        </TabsContent>

        <TabsContent value="log" className="mt-4">
          {state.events.length === 0 ? (
            <Empty text="O diário registra dano, evoluções, depósitos e medalhas." />
          ) : (
            <ul className="space-y-2">
              {state.events.map((e) => (
                <li key={e.id} className={cn("glass rounded-md border-l-2 px-3 py-2", EVENT_TONE[e.kind])}>
                  <p className="text-sm text-foreground">{e.message}</p>
                  <p className="text-[11px] text-muted-foreground">{when(e.at)}</p>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>
      </Tabs>
    </>
  );
}

function Empty({ text }: { text: string }) {
  return <div className="glass rounded-lg p-8 text-center text-sm text-muted-foreground">{text}</div>;
}
