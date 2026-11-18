import { useState, type ReactNode } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { ascendDragon, dragonName, type AscendInput } from "@/lib/game/engine";
import { SANCTUARY_MISS_DAMAGE } from "@/lib/game/rules";
import { useGame } from "@/lib/game/store";

const FREQS: { id: AscendInput["frequency"]; label: string }[] = [
  { id: "daily", label: "Diária" },
  { id: "weekly", label: "Semanal" },
];

export function AscendDialog({ children }: { children: ReactNode }) {
  const { state, dispatch } = useGame();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [frequency, setFrequency] = useState<AscendInput["frequency"]>("daily");
  const name = dragonName(state);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const gen = state.dragon.generation + 1;
    if (dispatch((s, now) => ascendDragon(s, { title, frequency }, now))) {
      setOpen(false);
      toast.success(`Um novo ovo (Geração ${gen}) chocou no Quartel-General!`);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) {
          setTitle("");
          setFrequency("daily");
        }
      }}
    >
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="glass-strong sao-frame max-h-[90dvh] overflow-y-auto">
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle className="font-display text-xl uppercase tracking-wider text-gold">Ascender ao Santuário</DialogTitle>
            <DialogDescription>
              {name} vai morar no Santuário e continuar vivo enquanto vocês cuidarem de um novo hábito de bem-estar ou lazer. Cumprir o hábito
              mantém o HP dele cheio; deixar passar tira {SANCTUARY_MISS_DAMAGE} HP. Moedas e histórico continuam, e um novo ovo nasce no QG.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="ascend-habit">Novo hábito de bem-estar do casal</Label>
            <Input
              id="ascend-habit"
              autoFocus
              required
              value={title}
              maxLength={60}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: Meditar 10 minutos, ler juntos, tocar violão"
            />
          </div>
          <div className="space-y-1.5">
            <Label id="ascend-freq">Frequência</Label>
            <div role="radiogroup" aria-labelledby="ascend-freq" className="grid grid-cols-2 gap-2">
              {FREQS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  role="radio"
                  aria-checked={frequency === f.id}
                  onClick={() => setFrequency(f.id)}
                  className={cn(
                    "rounded-md border px-3 py-2 font-display font-semibold uppercase tracking-wider transition-all",
                    frequency === f.id ? "border-gold bg-gold/10 text-gold shadow-glow-gold" : "border-border text-muted-foreground hover:text-foreground",
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" variant="gold" disabled={!title.trim()}>
              Ascender e chocar novo ovo
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
