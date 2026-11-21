import { cycleKey, dayKey, weekKey } from "./rules";
import type { Frequency, GameState, PlayerId, Quest, Reward } from "./types";

export const SCHEMA_VERSION = 5;

export const WATER_HABIT = "Beber 3L de água";
const HABITS = [WATER_HABIT, "Academia / Cardio", "Dormir até 23h", "Acordar às 8h", "Comer fruta"];

const HOUSE: Record<Exclude<Frequency, "once">, string[]> = {
  daily: ["Arrumar a cama", "Lavar fogão e balcão", "Limpar caixa dos gatos", "Arrumar a sala", "Organizar o quarto"],
  weekly: [
    "Lavar o banheiro do casal",
    "Lavar banheiro social",
    "Trocar roupa de banho e cama",
    "Lavar roupa",
    "Estender a roupa",
    "Recolher e dobrar a roupa",
    "Limpar chão do quarto",
    "Limpar chão da cozinha",
    "Limpar chão da sala",
    "Lavar área de serviço",
    "Tirar pó da sala",
    "Tirar pó da cozinha",
    "Tirar pó do quarto",
    "Tirar pó da área de serviço",
  ],
  biweekly: [
    "Lavar o box do banheiro do casal",
    "Lavar box do banheiro social",
    "Lavar a geladeira",
    "Lavar os espelhos",
    "Lavar os vidros",
    "Lavar a garagem",
  ],
  monthly: ["Limpar o forno e o micro-ondas", "Lavar as cortinas", "Limpar ventiladores e ar-condicionado", "Organizar armários e despensa"],
};

const REWARDS: Reward[] = [
  { id: "reward-massage", title: "Massagem Relaxante", description: "Uma massagem caprichada do seu par.", cost: 100, scope: "individual", lock: null, icon: "hand-heart" },
  { id: "reward-sushi", title: "Noite do Sushi", description: "Jantar especial de sushi a dois.", cost: 300, scope: "guild", lock: null, icon: "fish" },
  { id: "reward-snack", title: "Pedir Lanche", description: "Liberado após uma semana inteira de hábitos saudáveis.", cost: 200, scope: "guild", lock: "healthy7", icon: "sandwich" },
];

/** Estado do Dia 1: missões e recompensas cadastradas, todos zerados (nível 1, 0 XP, 0 moedas, HP cheio). */
export function createSeedState(now: Date = new Date()): GameState {
  const createdAt = now.toISOString();
  const anchor = weekKey(now);
  const quests: Quest[] = [];
  const add = (id: string, title: string, category: Quest["category"], frequency: Frequency, ownerId: PlayerId | null) =>
    quests.push({ id, title, category, frequency, ownerId, deadline: null, createdAt, completedCycle: null, completedBy: null, completedAt: null, penalized: false, tracker: title === WATER_HABIT ? "water" : null, order: quests.length, sanctuaryId: null, days: [], xp: null, coins: null });

  (["p1", "p2"] as const).forEach((owner) => HABITS.forEach((t, i) => add(`habit-${owner}-${i}`, t, "habit", "daily", owner)));
  (Object.keys(HOUSE) as (keyof typeof HOUSE)[]).forEach((f) => HOUSE[f].forEach((t, i) => add(`house-${f}-${i}`, t, "house", f, null)));

  return {
    version: SCHEMA_VERSION,
    guild: { name: "Guilda Aurora", chest: 0, healthyStreak: 0, bestStreak: 0, createdAt, biweeklyAnchor: anchor, restShield: false, restShieldSince: null },
    players: {
      p1: { id: "p1", name: "Jogador 1", hp: 100, xp: 0, coins: 0 },
      p2: { id: "p2", name: "Jogador 2", hp: 100, xp: 0, coins: 0 },
    },
    dragon: { name: "", hp: 100, fainted: false, rescueDay: null, evo: 0, generation: 1 },
    sanctuary: [],
    quests,
    completions: [],
    rewards: REWARDS.map((r) => ({ ...r })),
    redemptions: [],
    events: [],
    medals: [],
    todos: [],
    cycles: {
      daily: cycleKey("daily", now, anchor),
      weekly: cycleKey("weekly", now, anchor),
      biweekly: cycleKey("biweekly", now, anchor),
      monthly: cycleKey("monthly", now, anchor),
    },
    activePlayer: "p1",
    water: {
      p1: { day: dayKey(now), ml: 0, entries: [] },
      p2: { day: dayKey(now), ml: 0, entries: [] },
    },
    devOffsetDays: 0,
  };
}

/** Atualiza dados salvos de versões anteriores sem perder o progresso. */
export function migrateState(raw: unknown, now: Date = new Date()): GameState | null {
  let s = raw as GameState & { version?: number };
  if (!s || typeof s !== "object" || typeof s.version !== "number") return null;
  if (s.version === 1) {
    const fresh = createSeedState(now);
    const monthly = fresh.quests.filter((q) => q.frequency === "monthly");
    s = {
      ...s,
      version: 2,
      quests: [
        ...s.quests.map((q) => ({ ...q, tracker: q.category === "habit" && q.title === WATER_HABIT ? ("water" as const) : null })),
        ...monthly,
      ],
      water: fresh.water,
      cycles: { ...s.cycles, monthly: fresh.cycles.monthly },
    };
  }
  if (s.version === 2) {
    s = {
      ...s,
      version: 3,
      dragon: { ...s.dragon, evo: 0, generation: 1 },
      sanctuary: [],
      quests: s.quests.map((q, i) => ({ ...q, order: i, sanctuaryId: null })),
    };
  }
  if (s.version === 3) {
    s = {
      ...s,
      version: 4,
      quests: s.quests.map((q) => ({ ...q, days: [], xp: null, coins: null })),
    };
  }
  if (s.version === 4) {
    s = {
      ...s,
      version: 5,
      guild: { ...s.guild, restShield: false, restShieldSince: null },
      todos: [],
    };
  }
  return s.version === SCHEMA_VERSION ? s : null;
}
