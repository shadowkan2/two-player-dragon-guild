import { useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { upsertQuest } from "@/lib/game/engine";
import { CATEGORY_LABEL, FREQUENCY_LABEL, rewardFor } from "@/lib/game/rules";
import { useGame } from "@/lib/game/store";
import type { Category, Frequency, PlayerId, Quest } from "@/lib/game/types";

interface Defaults {
  category?: Category;
  frequency?: Frequency;
  ownerId?: PlayerId | null;
}

export function QuestDialog({ quest, defaults, children }: { quest?: Quest; defaults?: Defaults; children: ReactNode }) {
  const { state, dispatch } = useGame();
  const [open, setOpen] = useState(false);
  const init = () => ({
    title: quest?.title ?? "",
    category: quest?.category ?? defaults?.category ?? "habit",
    frequency: quest?.frequency ?? defaults?.frequency ?? "daily",
    ownerId: quest?.ownerId ?? defaults?.ownerId ?? state.activePlayer,
    deadline: quest?.deadline ?? "",
  });
  const [form, setForm] = useState(init);
  const set = <K extends keyof ReturnType<typeof init>>(k: K, v: ReturnType<typeof init>[K]) => setForm((f) => ({ ...f, [k]: v }));
  const r = rewardFor(form);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = dispatch((s, now) =>
      upsertQuest(
        s,
        {
          id: quest?.id,
          title: form.title,
          category: form.category,
          frequency: form.frequency,
          ownerId: form.category === "house" ? null : (form.ownerId ?? s.activePlayer),
          deadline: form.deadline || null,
        },
        now,
      ),
    );
    if (ok) setOpen(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) setForm(init());
      }}
    >
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="glass-strong sao-frame max-h-[90dvh] overflow-y-auto">
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle className="font-display text-xl uppercase tracking-wider text-primary">
              {quest ? "Editar Missão" : form.category === "habit" ? "Novo Hábito Pessoal" : "Nova Missão"}
            </DialogTitle>
            <DialogDescription>
              Recompensa: +{r.xp} XP e +{r.coins} moedas
              {r.playerHp ? `, +${r.playerHp} HP` : ""}
              {r.dragonHp ? `, +${r.dragonHp} HP do dragão` : ""}.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-1.5">
            <Label htmlFor="quest-title">Nome</Label>
            <Input id="quest-title" autoFocus value={form.title} maxLength={80} onChange={(e) => set("title", e.target.value)} placeholder="Ex.: Tomar remédio às 9h" />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Categoria</Label>
              <Select value={form.category} onValueChange={(v) => set("category", v as Category)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(Object.keys(CATEGORY_LABEL) as Category[]).map((c) => (
                    <SelectItem key={c} value={c}>{CATEGORY_LABEL[c]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Frequência</Label>
              <Select value={form.frequency} onValueChange={(v) => set("frequency", v as Frequency)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(Object.keys(FREQUENCY_LABEL) as Frequency[]).map((f) => (
                    <SelectItem key={f} value={f}>{FREQUENCY_LABEL[f]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {form.category !== "house" ? (
            <div className="space-y-1.5">
              <Label>{form.category === "habit" ? "Dono do hábito" : "Responsável"}</Label>
              <Select value={form.ownerId ?? state.activePlayer} onValueChange={(v) => set("ownerId", v as PlayerId)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="p1">{state.players.p1.name}</SelectItem>
                  <SelectItem value="p2">{state.players.p2.name}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          ) : (
            <p className="rounded-md border border-border bg-card/40 p-3 text-sm text-muted-foreground">
              Deveres da casa não têm dono: quem concluir recebe o XP e as moedas.
            </p>
          )}

          {form.category === "company" && (
            <div className="space-y-1.5">
              <Label htmlFor="quest-deadline">Prazo (opcional)</Label>
              <Input id="quest-deadline" type="date" value={form.deadline} onChange={(e) => set("deadline", e.target.value)} />
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" variant="sao">{quest ? "Salvar" : "Criar missão"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
