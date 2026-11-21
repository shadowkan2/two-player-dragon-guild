import * as React from "react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { GameError, nowFor, processCycles } from "./engine";
import { CloudUnavailableError, supabaseRepository, type GameRepository } from "./repository";
import { createSeedState } from "./seed";
import type { EventKind, GameState, Player } from "./types";

type Updater = (s: GameState, now: Date) => GameState;

interface GameContextValue {
  state: GameState;
  now: Date;
  me: Player;
  partner: Player;
  /** Aplica uma ação do motor. Retorna false (e mostra o erro) se a ação foi recusada. */
  dispatch: (fn: Updater) => boolean;
}

// Um único contexto mesmo quando o módulo é recarregado (hot reload): sem isso, o provedor já
// montado e os componentes recarregados apontariam para contextos diferentes.
const globalForGame = globalThis as typeof globalThis & {
  __guildGameContext?: React.Context<GameContextValue | null>;
};
const GameContext = (globalForGame.__guildGameContext ??= createContext<GameContextValue | null>(null));

const TOAST_KINDS: Partial<Record<EventKind, "error" | "success" | "info" | "warning">> = {
  penalty: "error",
  faint: "error",
  rescue: "success",
  levelup: "success",
  evolve: "success",
  medal: "success",
  streak: "info",
  info: "warning",
};

export function GameProvider({
  children,
  fallback,
  renderOffline,
  repository = supabaseRepository,
}: {
  children: ReactNode;
  fallback: ReactNode;
  /** Tela quando a nuvem não responde e o aparelho ainda não tem a guilda (continua tentando). */
  renderOffline?: (retry: () => void) => ReactNode;
  repository?: GameRepository;
}) {
  const [state, setState] = useState<GameState | null>(null);
  const [offline, setOffline] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [tick, setTick] = useState(0);
  const stateRef = useRef<GameState | null>(null);
  const seen = useRef<Set<string> | null>(null);
  const lastSaved = useRef<string>("");

  const commit = useCallback((next: GameState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  // Carga inicial: lê a guilda da nuvem antes de qualquer coisa. O Dia 1 (createSeedState) só é
  // criado quando a nuvem confirma que a guilda ainda não existe.
  useEffect(() => {
    if (stateRef.current) return;
    let alive = true;
    let retryTimer: number | undefined;
    repository.load().then(
      (loaded) => {
        if (!alive || stateRef.current) return;
        const base = loaded ?? createSeedState(new Date());
        seen.current = new Set(base.events.map((e) => e.id));
        setOffline(false);
        commit(processCycles(base, nowFor(base)));
      },
      (err) => {
        if (!alive || stateRef.current) return;
        if (!(err instanceof CloudUnavailableError)) console.error(err);
        setOffline(true);
        retryTimer = window.setTimeout(() => setAttempt((a) => a + 1), 5000);
      },
    );
    return () => {
      alive = false;
      window.clearTimeout(retryTimer);
    };
  }, [repository, commit, attempt]);

  // Mudanças vindas de outros aparelhos/abas.
  useEffect(() => {
    const unsub = repository.subscribe((remote) => {
      lastSaved.current = JSON.stringify(remote);
      seen.current ??= new Set(remote.events.map((e) => e.id));
      setOffline(false);
      commit(remote);
    });
    const interval = window.setInterval(() => setTick((t) => t + 1), 30_000);
    const onVisible = () => document.visibilityState === "visible" && setTick((t) => t + 1);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      unsub();
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [repository, commit]);

  // Fecha ciclos vencidos periodicamente.
  useEffect(() => {
    const s = stateRef.current;
    if (!s) return;
    const next = processCycles(s, nowFor(s));
    if (next !== s) commit(next);
  }, [tick, commit]);

  // Persistência.
  useEffect(() => {
    if (!state) return;
    const raw = JSON.stringify(state);
    if (raw === lastSaved.current) return;
    lastSaved.current = raw;
    void repository.save(state);
  }, [state, repository]);

  // Avisos para eventos novos (dano, evolução, medalhas...).
  useEffect(() => {
    if (!state || !seen.current) return;
    const fresh = state.events.filter((e) => !seen.current!.has(e.id));
    fresh.reverse().forEach((e) => {
      seen.current!.add(e.id);
      const kind = TOAST_KINDS[e.kind];
      if (kind) toast[kind](e.message);
    });
  }, [state]);

  const dispatch = useCallback(
    (fn: Updater) => {
      const s = stateRef.current;
      if (!s) return false;
      try {
        commit(fn(s, nowFor(s)));
        return true;
      } catch (err) {
        toast.error(err instanceof GameError ? err.message : "Algo deu errado. Tente novamente.");
        if (!(err instanceof GameError)) console.error(err);
        return false;
      }
    },
    [commit],
  );

  const value = useMemo<GameContextValue | null>(() => {
    if (!state) return null;
    const partnerId = state.activePlayer === "p1" ? "p2" : "p1";
    return {
      state,
      now: nowFor(state),
      me: state.players[state.activePlayer],
      partner: state.players[partnerId],
      dispatch,
    };
    // tick mantém o "agora" atualizado
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, dispatch, tick]);

  if (!value) return <>{offline && renderOffline ? renderOffline(() => setAttempt((a) => a + 1)) : fallback}</>;
  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error("useGame precisa estar dentro de <GameProvider>");
  return ctx;
}
