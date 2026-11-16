import { createFileRoute } from "@tanstack/react-router";
import { ArrowRight, Lock, Pencil, Plus, Trash2, Vault } from "lucide-react";
import { useState } from "react";

import { PageHeader } from "@/components/game/AppShell";
import { AVATARS, REWARD_ICONS } from "@/components/game/assets";
import { CoinAmount, MeterBar } from "@/components/game/Bars";
import { ConfirmButton } from "@/components/game/ConfirmButton";
import { RewardDialog } from "@/components/game/RewardDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { deleteReward, isRewardLocked, redeemReward, transferToChest } from "@/lib/game/engine";
import { HEALTHY_STREAK_GOAL, PLAYER_IDS } from "@/lib/game/rules";
import { useGame } from "@/lib/game/store";
import type { Reward } from "@/lib/game/types";
import { toast } from "sonner";

export const Route = createFileRoute("/taverna")({
  head: () => ({
    meta: [
      { title: "Taverna — Guilda" },
      { name: "description", content: "Troque moedas por recompensas reais, deposite no Baú da Guilda e desbloqueie prêmios por mérito." },
      { property: "og:title", content: "Taverna — Guilda" },
      { property: "og:description", content: "Loja de recompensas reais do casal com Baú da Guilda." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Tavern,
});

function Tavern() {
  const { state, me, dispatch } = useGame();
  const [amount, setAmount] = useState("");

  const deposit = (n: number) => {
    if (dispatch((s, now) => transferToChest(s, s.activePlayer, n, now))) {
      toast.success(`${n} moedas foram para o Baú da Guilda.`);
      setAmount("");
    }
  };

  return (
    <>
      <PageHeader
        title="Taverna"
        subtitle="Troque o suor das missões por prêmios de verdade."
        action={
          <RewardDialog>
            <Button variant="gold"><Plus /> Nova Recompensa</Button>
          </RewardDialog>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_1fr_1.4fr]">
        {PLAYER_IDS.map((id) => {
          const p = state.players[id];
          return (
            <div key={id} className={cn("glass flex items-center gap-3 rounded-lg p-4", id === me.id && "border-primary/40")}>
              <img src={AVATARS[id]} alt="" width={48} height={48} className="size-12 rounded-md object-cover" />
              <div className="min-w-0">
                <p className="hud-label truncate">{p.name}{id === me.id && " · você"}</p>
                <CoinAmount value={p.coins} className="text-2xl" />
              </div>
            </div>
          );
        })}

        <div className="glass sao-frame rounded-lg p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="hud-label flex items-center gap-1.5"><Vault className="size-3.5" /> Baú da Guilda</p>
              <CoinAmount value={state.guild.chest} className="text-3xl text-glow-gold" />
            </div>
          </div>
          <form
            className="mt-3 flex flex-wrap items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              deposit(Number(amount));
            }}
          >
            <Input
              aria-label="Quantidade para depositar"
              type="number"
              min={1}
              inputMode="numeric"
              placeholder="Qtd."
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-24"
            />
            <Button type="submit" variant="sao" size="sm" disabled={!amount}>
              Depositar <ArrowRight />
            </Button>
            {[10, 50, 100].map((n) => (
              <Button key={n} type="button" variant="hud" size="sm" onClick={() => deposit(n)} disabled={me.coins < n}>
                +{n}
              </Button>
            ))}
          </form>
          <p className="mt-2 text-xs text-muted-foreground">Depositando como {me.name}. Prêmios do casal usam o baú.</p>
        </div>
      </div>

      <h2 className="mb-3 mt-8 font-display text-xl font-bold uppercase tracking-wider">Prêmios</h2>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {state.rewards.map((r) => (
          <RewardCard key={r.id} reward={r} />
        ))}
        <li>
          <RewardDialog>
            <button className="flex h-full min-h-48 w-full flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-gold/40 text-gold transition-all hover:bg-gold/5 hover:shadow-glow-gold">
              <Plus className="size-7" />
              <span className="font-display font-semibold uppercase tracking-wider">Nova Recompensa</span>
            </button>
          </RewardDialog>
        </li>
      </ul>
    </>
  );
}

function RewardCard({ reward: r }: { reward: Reward }) {
  const { state, me, dispatch } = useGame();
  const Icon = REWARD_ICONS[r.icon] ?? REWARD_ICONS.gift;
  const locked = isRewardLocked(state, r);
  const balance = r.scope === "individual" ? me.coins : state.guild.chest;
  const affordable = balance >= r.cost;

  return (
    <li className={cn("glass sao-frame relative flex flex-col overflow-hidden rounded-lg p-4", locked && "opacity-95")}>
      <div className="flex items-start gap-3">
        <div className={cn("flex size-12 shrink-0 items-center justify-center rounded-md border", locked ? "border-border text-muted-foreground" : "border-gold/50 bg-gold/10 text-gold shadow-glow-gold")}>
          {locked ? <Lock className="size-6" /> : <Icon className="size-6" />}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-lg font-bold uppercase leading-tight tracking-wide">{r.title}</h3>
          <span className={cn("mt-1 inline-block rounded-sm px-1.5 text-[10px] font-semibold uppercase tracking-widest", r.scope === "guild" ? "bg-gold/15 text-gold" : "bg-primary/15 text-primary")}>
            {r.scope === "guild" ? "Baú do Casal" : "Individual"}
          </span>
        </div>
        <div className="flex shrink-0">
          <RewardDialog reward={r}>
            <button className="rounded-md p-1.5 text-muted-foreground hover:bg-primary/10 hover:text-primary" aria-label={`Editar ${r.title}`}>
              <Pencil className="size-4" />
            </button>
          </RewardDialog>
          <ConfirmButton title="Excluir recompensa?" description={`"${r.title}" sairá da Taverna.`} onConfirm={() => dispatch((s) => deleteReward(s, r.id))}>
            <button className="rounded-md p-1.5 text-muted-foreground hover:bg-destructive/15 hover:text-destructive" aria-label={`Excluir ${r.title}`}>
              <Trash2 className="size-4" />
            </button>
          </ConfirmButton>
        </div>
      </div>

      {r.description && <p className="mt-3 text-sm text-muted-foreground">{r.description}</p>}

      {r.lock === "healthy7" && (
        <div className={cn("mt-3 rounded-md border p-2.5", locked ? "border-border bg-background/40" : "border-hp-good/40 bg-hp-good/10")}>
          <MeterBar
            label={locked ? "Bloqueio por mérito" : "Desbloqueado!"}
            value={Math.min(state.guild.healthyStreak, HEALTHY_STREAK_GOAL)}
            max={HEALTHY_STREAK_GOAL}
            right={`${Math.min(state.guild.healthyStreak, HEALTHY_STREAK_GOAL)}/${HEALTHY_STREAK_GOAL} dias saudáveis`}
            variant="gold"
          />
          {locked && <p className="mt-1.5 text-xs text-muted-foreground">Os dois precisam cumprir todos os hábitos por 7 dias seguidos.</p>}
        </div>
      )}

      <div className="mt-auto flex items-center justify-between gap-2 pt-4">
        <CoinAmount value={r.cost} className="text-xl" />
        <Button
          variant={locked ? "hud" : "gold"}
          size="sm"
          disabled={locked || !affordable}
          onClick={() => {
            if (dispatch((s, now) => redeemReward(s, r.id, s.activePlayer, now))) toast.success(`Resgatado: ${r.title}! Aproveitem.`);
          }}
        >
          {locked ? <><Lock /> Bloqueado</> : affordable ? "Resgatar" : r.scope === "guild" ? "Baú insuficiente" : "Sem moedas"}
        </Button>
      </div>
    </li>
  );
}
