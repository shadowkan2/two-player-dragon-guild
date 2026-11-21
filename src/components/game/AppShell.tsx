import { Link } from "@tanstack/react-router";
import { Beer, Castle, ScrollText, Settings, Shield, Trophy, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";
import { renameGuild } from "@/lib/game/engine";
import { PLAYER_IDS } from "@/lib/game/rules";
import { useGame } from "@/lib/game/store";

import { AVATARS } from "./assets";
import { EditableName } from "./EditableName";

type NavPath = "/" | "/missoes" | "/taverna" | "/arquivo";
const NAV: { to: NavPath; label: string; short: string; icon: LucideIcon }[] = [
  { to: "/", label: "Quartel-General", short: "QG", icon: Castle },
  { to: "/missoes", label: "Quadro de Missões", short: "Missões", icon: ScrollText },
  { to: "/taverna", label: "Taverna", short: "Taverna", icon: Beer },
  { to: "/arquivo", label: "Arquivo de Conquistas", short: "Arquivo", icon: Trophy },
];

function PlayerSwitcher({ compact = false }: { compact?: boolean }) {
  const { state, dispatch } = useGame();
  return (
    <div role="radiogroup" aria-label="Jogando como" className="flex items-center gap-1 rounded-md border border-border bg-background/40 p-1">
      {PLAYER_IDS.map((id) => {
        const active = state.activePlayer === id;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => dispatch((s) => ({ ...s, activePlayer: id }))}
            className={cn(
              "flex min-w-0 items-center gap-2 rounded-sm px-1.5 py-1 text-sm transition-all",
              active ? "bg-primary/15 text-primary shadow-glow" : "text-muted-foreground hover:text-foreground",
              !compact && "flex-1",
            )}
          >
            <img src={AVATARS[id]} alt="" width={24} height={24} className={cn("size-6 rounded-sm object-cover", !active && "opacity-60 grayscale")} />
            {!compact && <span className="truncate font-display font-semibold">{state.players[id].name}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { state, dispatch } = useGame();

  return (
    <div className="min-h-dvh lg:pl-64">
      {/* Navegação lateral (desktop) */}
      <aside className="glass-strong fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-y-0 border-l-0 p-4 pt-[max(1rem,env(safe-area-inset-top))] lg:flex">
        <div className="flex items-center gap-2.5 px-1">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-md border border-primary/50 bg-primary/10 shadow-glow">
            <Shield className="size-5 text-primary" />
          </div>
          <div className="min-w-0">
            <p className="hud-label">Guilda</p>
            <EditableName
              label="Nome da guilda"
              value={state.guild.name}
              onSave={(v) => dispatch((s) => renameGuild(s, v))}
              className="font-display text-lg font-bold uppercase tracking-wide"
            />
          </div>
        </div>

        <nav aria-label="Principal" className="mt-8 flex flex-col gap-1">
          {NAV.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              activeOptions={{ exact: to === "/" }}
              className="group relative flex items-center gap-3 rounded-md px-3 py-2.5 font-display text-base font-semibold uppercase tracking-wider text-muted-foreground transition-colors hover:bg-primary/5 hover:text-foreground data-[status=active]:bg-primary/10 data-[status=active]:text-primary"
            >
              <Icon className="size-5" />
              {label}
            </Link>
          ))}
        </nav>

        <div className="mt-auto space-y-3">
          <div>
            <p className="hud-label mb-1.5 px-1">Jogando como</p>
            <PlayerSwitcher />
          </div>
          <Link
            to="/config"
            className="flex items-center gap-2 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-primary data-[status=active]:text-primary"
          >
            <Settings className="size-4" /> Configurações
          </Link>
        </div>
      </aside>

      {/* Topo (celular) */}
      <header className="glass-strong sticky top-0 z-20 flex items-center gap-2 border-x-0 border-t-0 pb-2 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] pt-[max(0.5rem,env(safe-area-inset-top))] lg:hidden">
        <Shield className="size-5 shrink-0 text-primary" />
        <div className="min-w-0 flex-1">
          <EditableName
            label="Nome da guilda"
            value={state.guild.name}
            onSave={(v) => dispatch((s) => renameGuild(s, v))}
            className="font-display text-base font-bold uppercase tracking-wide"
          />
        </div>
        <PlayerSwitcher compact />
        <Link to="/config" aria-label="Configurações" className="rounded-md p-2 text-muted-foreground hover:text-primary data-[status=active]:text-primary">
          <Settings className="size-5" />
        </Link>
      </header>

      <main className="mx-auto w-full max-w-6xl px-3 pb-28 pt-4 sm:px-6 lg:pb-12 lg:pt-8">{children}</main>

      {/* Navegação inferior (celular) */}
      <nav aria-label="Principal" className="glass-strong pb-safe fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-x-0 border-b-0 pt-1.5 lg:hidden">
        {NAV.map(({ to, short, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            activeOptions={{ exact: to === "/" }}
            className="flex flex-col items-center gap-0.5 py-1 font-display text-[11px] font-semibold uppercase tracking-wider text-muted-foreground transition-colors data-[status=active]:text-primary data-[status=active]:text-glow"
          >
            <Icon className="size-5" />
            {short}
          </Link>
        ))}
      </nav>
    </div>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-2xl font-bold uppercase tracking-wider text-glow sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
