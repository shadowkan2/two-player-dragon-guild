import { createFileRoute } from "@tanstack/react-router";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { FastForward, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/game/AppShell";
import { AVATARS } from "@/components/game/assets";
import { ConfirmButton } from "@/components/game/ConfirmButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { nowFor, processCycles, renameDragon, renameGuild, renamePlayer, resetProgress } from "@/lib/game/engine";
import { useGame } from "@/lib/game/store";

export const Route = createFileRoute("/config")({
  head: () => ({
    meta: [
      { title: "Configurações — Guilda" },
      { name: "description", content: "Edite o nome da guilda, dos jogadores e do dragão, e veja as regras do jogo." },
      { property: "og:title", content: "Configurações — Guilda" },
      { property: "og:description", content: "Personalize a guilda do casal." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Settings,
});

function Settings() {
  const { state, now, dispatch } = useGame();
  const [names, setNames] = useState({
    guild: state.guild.name,
    p1: state.players.p1.name,
    p2: state.players.p2.name,
    dragon: state.dragon.name,
  });

  // Mantém o formulário em dia quando o par renomeia algo em outro aparelho.
  useEffect(() => {
    setNames({ guild: state.guild.name, p1: state.players.p1.name, p2: state.players.p2.name, dragon: state.dragon.name });
  }, [state.guild.name, state.players.p1.name, state.players.p2.name, state.dragon.name]);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = dispatch((s) => renameDragon(renamePlayer(renamePlayer(renameGuild(s, names.guild), "p1", names.p1), "p2", names.p2), names.dragon));
    if (ok) toast.success("Nomes atualizados.");
  };

  return (
    <>
      <PageHeader title="Configurações" subtitle="Dica: você também pode tocar em qualquer nome para editá-lo." />

      <div className="grid gap-4 lg:grid-cols-2">
        <form onSubmit={save} className="glass sao-frame space-y-4 rounded-lg p-5">
          <h2 className="font-display text-lg font-bold uppercase tracking-wider">Identidade da Guilda</h2>
          <div className="space-y-1.5">
            <Label htmlFor="cfg-guild">Nome da Guilda</Label>
            <Input id="cfg-guild" value={names.guild} maxLength={40} onChange={(e) => setNames({ ...names, guild: e.target.value })} />
          </div>
          {(["p1", "p2"] as const).map((id, i) => (
            <div key={id} className="flex items-end gap-3">
              <img src={AVATARS[id]} alt="" width={40} height={40} className="size-10 rounded-md object-cover" />
              <div className="flex-1 space-y-1.5">
                <Label htmlFor={`cfg-${id}`}>Jogador {i + 1}</Label>
                <Input id={`cfg-${id}`} value={names[id]} maxLength={40} onChange={(e) => setNames({ ...names, [id]: e.target.value })} />
              </div>
            </div>
          ))}
          <div className="space-y-1.5">
            <Label htmlFor="cfg-dragon">Nome do Mascote</Label>
            <Input id="cfg-dragon" value={names.dragon} maxLength={40} placeholder="O dragão ainda não tem nome" onChange={(e) => setNames({ ...names, dragon: e.target.value })} />
          </div>
          <Button type="submit" variant="sao">Salvar nomes</Button>
        </form>

        <section className="glass space-y-3 rounded-lg p-5 text-sm">
          <h2 className="font-display text-lg font-bold uppercase tracking-wider">Regras da Guilda</h2>
          <ul className="space-y-1.5 text-muted-foreground">
            <li><span className="text-foreground">Hábito:</span> +5 HP, +10 XP, +5 moedas.</li>
            <li><span className="text-foreground">Casa:</span> diária +15 XP/+10, semanal +40 XP/+25, quinzenal +80 XP/+50, mensal +150 XP/+100 — para quem fez — e +5 HP no dragão.</li>
            <li><span className="text-foreground">Água:</span> registre em ml ao longo do dia; ao somar 3.000 ml o hábito é concluído sozinho.</li>
            <li><span className="text-foreground">Empresa:</span> +50 XP, +30 moedas.</li>
            <li><span className="text-hp-danger">Hábito/empresa não feito:</span> -15 HP no responsável, -10 HP no dragão.</li>
            <li><span className="text-hp-danger">Casa não feita:</span> -10 HP nos dois, -15 HP no dragão.</li>
            <li><span className="text-foreground">Dragão a 0 HP:</span> desmaia. Concluam 100% das diárias do dia seguinte para revivê-lo com 50%.</li>
            <li><span className="text-foreground">Pedir Lanche:</span> libera após 7 dias seguidos com todos os hábitos dos dois. Ao resgatar, a contagem recomeça.</li>
          </ul>
        </section>

        <section className="glass space-y-3 rounded-lg p-5 lg:col-span-2">
          <h2 className="font-display text-lg font-bold uppercase tracking-wider">Ferramentas de teste</h2>
          <p className="text-sm text-muted-foreground">
            Data do jogo: <span className="text-foreground">{format(now, "EEEE, dd/MM/yyyy HH:mm", { locale: ptBR })}</span>
            {state.devOffsetDays > 0 && <span className="text-hp-warn"> (simulando +{state.devOffsetDays} dia{state.devOffsetDays > 1 ? "s" : ""})</span>}
          </p>
          <p className="text-sm text-muted-foreground">
            O progresso da guilda fica salvo na nuvem e sincroniza na hora entre os aparelhos do casal. Cada aparelho lembra qual jogador está usando.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="hud"
              onClick={() =>
                dispatch((s) => {
                  const n = { ...s, devOffsetDays: s.devOffsetDays + 1 };
                  return processCycles(n, nowFor(n));
                })
              }
            >
              <FastForward /> Avançar 1 dia (aplica penalidades)
            </Button>
            <ConfirmButton
              title="Recomeçar do Dia 1?"
              description="Zera o progresso dos dois (nível 1, 0 XP, 0 moedas, HP cheio), o Baú, a sequência, o histórico e o dragão (volta a Ovo, Geração 1). As missões e recompensas cadastradas continuam."
              confirmLabel="Recomeçar"
              onConfirm={() => {
                if (dispatch((s) => resetProgress(s, new Date()))) toast.success("Guilda de volta ao Dia 1. Missões e recompensas mantidas.");
              }}
            >
              <Button variant="destructive"><RotateCcw /> Restaurar progresso (Dia 1)</Button>
            </ConfirmButton>
          </div>
        </section>
      </div>
    </>
  );
}
