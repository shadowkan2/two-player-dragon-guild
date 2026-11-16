import { useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { upsertReward } from "@/lib/game/engine";
import { useGame } from "@/lib/game/store";
import type { Reward, RewardScope } from "@/lib/game/types";

import { REWARD_ICONS } from "./assets";

export function RewardDialog({ reward, children }: { reward?: Reward; children: ReactNode }) {
  const { dispatch } = useGame();
  const [open, setOpen] = useState(false);
  const init = () => ({
    title: reward?.title ?? "",
    description: reward?.description ?? "",
    cost: String(reward?.cost ?? 100),
    scope: (reward?.scope ?? "guild") as RewardScope,
    icon: reward?.icon ?? "gift",
  });
  const [form, setForm] = useState(init);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = dispatch((s) => upsertReward(s, { id: reward?.id, ...form, cost: Number(form.cost) }));
    if (ok) setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) setForm(init()); }}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="glass-strong sao-frame max-h-[90dvh] overflow-y-auto">
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle className="font-display text-xl uppercase tracking-wider text-gold">
              {reward ? "Editar Recompensa" : "Nova Recompensa"}
            </DialogTitle>
            <DialogDescription>Prêmios reais que vocês trocam por moedas.</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="reward-title">Nome</Label>
            <Input id="reward-title" autoFocus value={form.title} maxLength={60} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Ex.: Cinema no domingo" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reward-desc">Descrição</Label>
            <Input id="reward-desc" value={form.description} maxLength={120} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="reward-cost">Custo (moedas)</Label>
              <Input id="reward-cost" type="number" min={1} inputMode="numeric" value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Pago com</Label>
              <Select value={form.scope} onValueChange={(v) => setForm({ ...form, scope: v as RewardScope })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="individual">Moedas individuais</SelectItem>
                  <SelectItem value="guild">Baú do Casal</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Ícone</Label>
            <div className="flex flex-wrap gap-2">
              {Object.entries(REWARD_ICONS).map(([key, Icon]) => (
                <button
                  key={key}
                  type="button"
                  aria-label={key}
                  aria-pressed={form.icon === key}
                  onClick={() => setForm({ ...form, icon: key })}
                  className={cn(
                    "flex size-10 items-center justify-center rounded-md border transition-colors",
                    form.icon === key ? "border-gold bg-gold/15 text-gold" : "border-border text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className="size-5" />
                </button>
              ))}
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" variant="gold">{reward ? "Salvar" : "Criar recompensa"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
