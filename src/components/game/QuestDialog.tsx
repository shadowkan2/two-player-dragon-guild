import { useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { upsertQuest } from "@/lib/game/engine";
import { cn } from "@/lib/utils";
import { CATEGORY_LABEL, FREQUENCY_LABEL, MAX_CUSTOM_POINTS, WEEKDAYS, defaultRewardFor, rewardFor } from "@/lib/game/rules";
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
    days: quest?.days ?? ([] as number[]),
    // null = segue o valor padrão da categoria/frequência
    xp: quest?.xp != null ? String(quest.xp) : (null as string | null),
    coins: quest?.coins != null ? String(quest.coins) : (null as string | null),
  });
  const [form, setForm] = useState(init);
  const set = <K extends keyof ReturnType<typeof init>>(k: K, v: ReturnType<typeof init>[K]) => setForm((f) => ({ ...f, [k]: v }));
  const def = defaultRewardFor(form);
  const toNum = (v: string | null) => (v === null || v.trim() === "" ? null : Number(v));
  const r = rewardFor({ ...form, xp: toNum(form.xp), coins: toNum(form.coins) });
  const customized = form.xp !== null || form.coins !== null;
  const toggleDay = (d: number) =>
    set("days", form.days.includes(d) ? form.days.filter((x) => x !== d) : [...form.days, d]);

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
          days: form.days,
          xp: toNum(form.xp),
          coins: toNum(form.coins),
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

          <fieldset className="space-y-1.5">
            <legend className="text-sm font-medium leading-none">Dias da semana</legend>
            <div className="grid grid-cols-7 gap-1" role="group" aria-label="Dias da semana">
              {WEEKDAYS.map((w) => {
                const on = form.days.includes(w.day);
                return (
                  <button
                    key={w.day}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleDay(w.day)}
                    className={cn(
                      "rounded-md border py-2 font-display text-xs font-semibold uppercase tracking-wider transition-all sm:text-sm",
                      on
                        ? "border-primary bg-primary/15 text-primary shadow-glow"
                        : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground",
                    )}
                  >
                    {w.label}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-muted-foreground">
              {form.days.length === 0 || form.days.length === 7
                ? "Nenhum dia marcado: vale todos os dias, como antes."
                : form.frequency === "daily"
                  ? "Só aparece pendente e só tira HP nos dias marcados. Nos outros dias a missão descansa."
                  : "Só aparece pendente a partir do dia marcado e só tira HP se esse dia passar no ciclo."}
            </p>
          </fieldset>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label>Recompensa</Label>
              {customized && (
                <button
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, xp: null, coins: null }))}
                  className="text-xs text-primary hover:underline"
                >
                  Voltar ao padrão
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="quest-xp" className="hud-label">XP</Label>
                <Input
                  id="quest-xp"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={MAX_CUSTOM_POINTS}
                  step={1}
                  value={form.xp ?? String(def.xp)}
                  onChange={(e) => set("xp", e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="quest-coins" className="hud-label">Moedas</Label>
                <Input
                  id="quest-coins"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={MAX_CUSTOM_POINTS}
                  step={1}
                  value={form.coins ?? String(def.coins)}
                  onChange={(e) => set("coins", e.target.value)}
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Padrão de {CATEGORY_LABEL[form.category]} ({FREQUENCY_LABEL[form.frequency]}): {def.xp} XP e {def.coins} moedas.
            </p>
          </div>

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
