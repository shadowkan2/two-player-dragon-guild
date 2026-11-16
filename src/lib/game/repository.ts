import { SCHEMA_VERSION } from "./seed";
import type { GameState } from "./types";

/**
 * Porta de persistência. Hoje: armazenamento local do navegador (com sincronização entre abas).
 * Amanhã: uma implementação com banco + tempo real que obedece a mesma interface.
 */
export interface GameRepository {
  load(): Promise<GameState | null>;
  save(state: GameState): Promise<void>;
  /** Recebe o estado quando outro aparelho/aba altera os dados. */
  subscribe(onRemote: (state: GameState) => void): () => void;
}

const KEY = "guilda-sao:state";

function parse(raw: string | null): GameState | null {
  if (!raw) return null;
  try {
    const s = JSON.parse(raw) as GameState;
    return s?.version === SCHEMA_VERSION ? s : null;
  } catch {
    return null;
  }
}

export const localRepository: GameRepository = {
  async load() {
    if (typeof window === "undefined") return null;
    return parse(window.localStorage.getItem(KEY));
  },
  async save(state) {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(KEY, JSON.stringify(state));
  },
  subscribe(onRemote) {
    if (typeof window === "undefined") return () => {};
    const handler = (e: StorageEvent) => {
      if (e.key !== KEY) return;
      const s = parse(e.newValue);
      if (s) onRemote(s);
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  },
};
