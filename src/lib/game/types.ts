/**
 * Modelo de dados da Guilda.
 * Cada interface espelha uma tabela planejada para o backend (ver docs/supabase-integration.md),
 * por isso os campos são planos e serializáveis.
 */
export type PlayerId = "p1" | "p2";
export type Category = "habit" | "house" | "company";
export type Frequency = "daily" | "weekly" | "biweekly" | "monthly" | "once";
export type CycleFrequency = Exclude<Frequency, "once">;

export interface Player {
  id: PlayerId;
  name: string;
  hp: number; // 0..100
  xp: number; // XP total acumulado
  coins: number;
}

export interface Dragon {
  name: string; // vazio = ainda sem nome
  hp: number; // 0..100
  fainted: boolean;
  /** Dia (YYYY-MM-DD) a partir do qual a Missão de Resgate vale. */
  rescueDay: string | null;
  /** Pontos de evolução acumulados com a consistência diária do casal. */
  evo: number;
  /** Geração do ovo atual (sobe a cada ascensão ao Santuário). */
  generation: number;
}

/** Dragão Lendário que ascendeu ao Santuário, mantido vivo por um hábito de bem-estar. */
export interface SanctuaryDragon {
  id: string;
  name: string;
  generation: number;
  ascendedAt: string;
  hp: number; // 0..100 (0 = adormecido)
  questId: string;
}

export interface Guild {
  name: string;
  chest: number; // Baú da Guilda
  healthyStreak: number; // dias seguidos com 100% dos hábitos
  bestStreak: number;
  createdAt: string;
  /** Segunda-feira que inicia a contagem dos ciclos quinzenais. */
  biweeklyAnchor: string;
  /** Escudo de Descanso (férias/folga): fechamento de ciclos não tira HP nem quebra a sequência. */
  restShield: boolean;
  restShieldSince: string | null;
}

export interface Quest {
  id: string;
  title: string;
  category: Category;
  frequency: Frequency;
  /** Dono do hábito ou responsável pela missão da empresa. Casa = null (quem fizer, marca). */
  ownerId: PlayerId | null;
  deadline: string | null; // YYYY-MM-DD (missões únicas da empresa)
  createdAt: string;
  completedCycle: string | null;
  completedBy: PlayerId | null;
  completedAt: string | null;
  penalized: boolean; // missões únicas que já sofreram dano por atraso
  /** Hábito ligado a um contador (ex.: água do dia), concluído automaticamente na meta. */
  tracker: "water" | null;
  /** Posição na lista (menor aparece primeiro). */
  order: number;
  /** Hábito de bem-estar que mantém um dragão do Santuário vivo. */
  sanctuaryId: string | null;
  /** Dias da semana marcados (0 = domingo … 6 = sábado). Vazio = todos os dias. */
  days: number[];
  /** XP e moedas customizados (null = valor padrão da categoria/frequência). */
  xp: number | null;
  coins: number | null;
}

export interface WaterEntry {
  at: string;
  ml: number;
}

/** Registro de água do dia de um jogador (zera quando o dia muda). */
export interface WaterDay {
  day: string;
  ml: number;
  entries: WaterEntry[];
}

export interface Completion {
  id: string;
  questId: string;
  questTitle: string;
  category: Category;
  frequency: Frequency;
  playerId: PlayerId;
  at: string;
  cycle: string;
  xp: number;
  coins: number;
  hpDelta: number;
  dragonHpDelta: number;
  /** Pontos de evolução que esta conclusão deu ao dragão (ausente em registros antigos). */
  evoDelta?: number;
}

export type RewardScope = "individual" | "guild";
export type RewardLock = "healthy7" | null;

export interface Reward {
  id: string;
  title: string;
  description: string;
  cost: number;
  scope: RewardScope;
  lock: RewardLock;
  icon: string;
}

export interface Redemption {
  id: string;
  rewardId: string;
  title: string;
  cost: number;
  scope: RewardScope;
  playerId: PlayerId;
  at: string;
}

export type EventKind =
  | "penalty"
  | "faint"
  | "rescue"
  | "streak"
  | "levelup"
  | "evolve"
  | "medal"
  | "transfer"
  | "info";

export interface GameEvent {
  id: string;
  at: string;
  kind: EventKind;
  message: string;
}

/** Item da lista de Pendências: nota rápida sem XP, moedas ou penalidade. */
export interface TodoItem {
  id: string;
  text: string;
  createdBy: PlayerId;
  createdAt: string;
}

export interface MedalUnlock {
  id: string;
  at: string;
}

export interface GameState {
  version: number;
  guild: Guild;
  players: Record<PlayerId, Player>;
  dragon: Dragon;
  sanctuary: SanctuaryDragon[];
  quests: Quest[];
  completions: Completion[];
  rewards: Reward[];
  redemptions: Redemption[];
  events: GameEvent[];
  medals: MedalUnlock[];
  /** Pendências: lista rápida compartilhada, fora do sistema de pontos. */
  todos: TodoItem[];
  /** Última chave de ciclo processada para cada frequência. */
  cycles: Record<CycleFrequency, string>;
  /** Jogador usando este aparelho (cada aparelho guarda a própria escolha). */
  activePlayer: PlayerId;
  water: Record<PlayerId, WaterDay>;
  /** Dias simulados à frente (ferramenta de teste). */
  devOffsetDays: number;
}
