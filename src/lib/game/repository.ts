import type { RealtimeChannel } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

import { migrateState } from "./seed";
import type { GameState, PlayerId } from "./types";

/**
 * Porta de persistência: carregar, salvar e ouvir mudanças feitas em outro aparelho/aba.
 * O resto do app só conhece esta interface.
 */
export interface GameRepository {
  load(): Promise<GameState | null>;
  save(state: GameState): Promise<void>;
  /** Recebe o estado quando outro aparelho/aba altera os dados. */
  subscribe(onRemote: (state: GameState) => void): () => void;
}

/** Guilda compartilhada pelo casal (linha da tabela guild_saves). */
export const GUILD_ID = "guilda-casal-principal";

const KEY = "guilda-sao:state";
/** Cada aparelho guarda quem está jogando nele; isso não vai para a nuvem compartilhada. */
const ACTIVE_KEY = "guilda-sao:active-player";

function parse(raw: unknown): GameState | null {
  if (raw == null) return null;
  try {
    return migrateState(typeof raw === "string" ? JSON.parse(raw) : raw);
  } catch {
    return null;
  }
}

const hasWindow = () => typeof window !== "undefined";

/* ---------------- Armazenamento local (cache offline + sincronização entre abas) ---------------- */

export const localRepository: GameRepository = {
  async load() {
    if (!hasWindow()) return null;
    return parse(window.localStorage.getItem(KEY));
  },
  async save(state) {
    if (!hasWindow()) return;
    currentPlayer = state.activePlayer;
    window.localStorage.setItem(KEY, JSON.stringify(state));
    window.localStorage.setItem(ACTIVE_KEY, state.activePlayer);
  },
  subscribe(onRemote) {
    if (!hasWindow()) return () => {};
    const handler = (e: StorageEvent) => {
      if (e.key !== KEY) return;
      const s = parse(e.newValue);
      if (s) onRemote(withLocalPlayer(s));
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  },
};

/** Jogador desta aba (em memória), para que duas abas possam ser um jogador cada. */
let currentPlayer: PlayerId | null = null;

function localPlayer(): PlayerId | null {
  if (currentPlayer) return currentPlayer;
  if (!hasWindow()) return null;
  const v = window.localStorage.getItem(ACTIVE_KEY);
  return v === "p1" || v === "p2" ? v : null;
}

function withLocalPlayer(state: GameState): GameState {
  const p = localPlayer();
  return p && p !== state.activePlayer ? { ...state, activePlayer: p } : state;
}

/** Conteúdo compartilhado (sem a escolha de jogador deste aparelho), para comparar versões. */
function sharedJson(state: GameState): string {
  const { activePlayer: _ignored, ...shared } = state;
  return JSON.stringify(shared);
}

/* ---------------- Supabase (tabela guild_saves + aviso em tempo real) ---------------- */

/** As regras de acesso da tabela exigem o código da guilda neste cabeçalho. */
const withKey = <T extends { setHeader(name: string, value: string): T }>(q: T) => q.setHeader("x-guild-key", GUILD_ID);

const CHANNEL = `guild-sync:${GUILD_ID}`;

/** Revisão do servidor que este aparelho conhece (0 = guilda ainda não existe na nuvem). */
let revision = 0;
let lastRemote = "";
let channel: RealtimeChannel | null = null;
const listeners = new Set<(state: GameState) => void>();

/** Erro de quando a nuvem não respondeu e este aparelho não tem nenhuma cópia da guilda. */
export class CloudUnavailableError extends Error {
  constructor() {
    super("Não foi possível falar com a nuvem da guilda.");
    this.name = "CloudUnavailableError";
  }
}

const LOAD_TIMEOUT_MS = 8000;
const LOAD_RETRY_DELAYS_MS = [0, 700, 1500, 3000];

async function fetchRemote(timeoutMs = LOAD_TIMEOUT_MS): Promise<{ state: GameState; revision: number } | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const { data, error } = await withKey(supabase.rpc("guild_load", { _key: GUILD_ID })).abortSignal(ctrl.signal);
    if (error) throw error;
    return readRow(data);
  } finally {
    clearTimeout(timer);
  }
}

function readRow(data: unknown): { state: GameState; revision: number } | null {
  const row = data as { state?: unknown; revision?: number } | null;
  if (!row || typeof row.revision !== "number") return null;
  const state = parse(row.state);
  if (!state) throw new Error("Dados da guilda na nuvem ilegíveis.");
  return { state, revision: row.revision };
}

/** Tenta algumas vezes (rede do celular pode demorar a acordar ao abrir o app). */
async function fetchRemoteRetrying() {
  let lastErr: unknown;
  for (const delay of LOAD_RETRY_DELAYS_MS) {
    if (delay) await new Promise((r) => setTimeout(r, delay));
    try {
      return await fetchRemote();
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}

function emit(state: GameState) {
  const s = withLocalPlayer(state);
  if (hasWindow()) window.localStorage.setItem(KEY, JSON.stringify(s));
  listeners.forEach((fn) => fn(s));
}

/** Busca a versão da nuvem e entrega para a tela se ela for mais nova que a deste aparelho. */
async function refresh() {
  try {
    const remote = await fetchRemote();
    if (!remote || remote.revision <= revision) return;
    revision = remote.revision;
    lastRemote = sharedJson(remote.state);
    emit(remote.state);
  } catch (err) {
    console.warn("[guilda] não foi possível atualizar da nuvem", err);
  }
}

async function pushRemote(state: GameState): Promise<void> {
  const shared = sharedJson(state);
  if (shared === lastRemote) return;
  const { data, error } = await withKey(
    supabase.rpc("guild_save", { _key: GUILD_ID, _state: state as unknown as Json, _expected: revision }),
  );
  if (error) throw error;
  if (typeof data === "number" && data > 0) {
    revision = data;
    lastRemote = shared;
    void channel?.send({ type: "broadcast", event: "saved", payload: { revision } });
    return;
  }
  // Outro aparelho salvou antes: adota a versão mais nova da nuvem.
  await refresh();
}

// Salvamentos em fila (um por vez), sempre com o estado mais recente.
let pending: GameState | null = null;
let running: Promise<void> | null = null;

function queueRemote(state: GameState): Promise<void> {
  pending = state;
  if (!running) {
    running = (async () => {
      while (pending) {
        const next = pending;
        pending = null;
        try {
          await pushRemote(next);
        } catch (err) {
          console.warn("[guilda] não foi possível salvar na nuvem (fica salvo neste aparelho)", err);
        }
      }
    })().finally(() => {
      running = null;
    });
  }
  return running;
}

export const supabaseRepository: GameRepository = {
  /**
   * Sempre lê a guilda da nuvem primeiro. Só devolve null (e o app cria o Dia 1) quando a nuvem
   * confirmou que a guilda ainda não existe. Sem resposta da nuvem: usa a cópia deste aparelho, ou
   * lança CloudUnavailableError se não houver cópia — nunca abre um Ovo zerado por falta de rede.
   */
  async load() {
    const local = await localRepository.load();
    try {
      const remote = await fetchRemoteRetrying();
      if (remote) {
        revision = remote.revision;
        lastRemote = sharedJson(remote.state);
        const s = withLocalPlayer(remote.state);
        window.localStorage.setItem(KEY, JSON.stringify(s));
        return s;
      }
      revision = 0; // ainda não existe na nuvem: o primeiro salvamento cria a guilda
      return local;
    } catch (err) {
      console.warn("[guilda] sem conexão com a nuvem", err);
      if (local) return local; // ao reconectar, a versão mais nova da nuvem é adotada
      throw new CloudUnavailableError();
    }
  },
  async save(state) {
    await localRepository.save(state);
    await queueRemote(state);
  },
  subscribe(onRemote) {
    if (!hasWindow()) return () => {};
    // Outras abas e aparelhos avisam pelo canal em tempo real (não pelo armazenamento local),
    // assim a revisão conhecida por esta aba fica sempre em dia.
    listeners.add(onRemote);

    if (!channel) {
      channel = supabase
        .channel(CHANNEL, { config: { broadcast: { self: false } } })
        .on("broadcast", { event: "saved" }, ({ payload }) => {
          const rev = (payload as { revision?: number } | undefined)?.revision;
          if (typeof rev !== "number" || rev > revision) void refresh();
        })
        .subscribe((status) => {
          // Ao (re)conectar, confere se perdeu alguma mudança.
          if (status === "SUBSCRIBED") void refresh();
        });
    }
    const onVisible = () => document.visibilityState === "visible" && void refresh();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", refresh);

    return () => {
      listeners.delete(onRemote);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", refresh);
      if (listeners.size === 0 && channel) {
        void supabase.removeChannel(channel);
        channel = null;
      }
    };
  },
};
