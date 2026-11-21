import type { Category, CycleFrequency, Frequency, Player, PlayerId, Quest } from "./types";

export const DAY_MS = 86_400_000;
export const PLAYER_IDS: PlayerId[] = ["p1", "p2"];

/* ---------------- Datas e ciclos ---------------- */

export function dayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function parseDayKey(k: string): Date {
  const [y = 1970, m = 1, d = 1] = k.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function addDays(d: Date, n: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

/** Segunda-feira da semana (semana vai de segunda a domingo). */
export function weekKey(d: Date): string {
  const offset = (d.getDay() + 6) % 7;
  return dayKey(addDays(startOfDay(d), -offset));
}

export function biweeklyKey(d: Date, anchor: string): string {
  const a = parseDayKey(anchor);
  const diff = Math.round((startOfDay(d).getTime() - a.getTime()) / DAY_MS);
  const period = Math.floor(diff / 14);
  return dayKey(addDays(a, period * 14));
}

/** Primeiro dia do mês. */
export function monthKey(d: Date): string {
  return dayKey(new Date(d.getFullYear(), d.getMonth(), 1));
}

export function cycleKey(freq: Frequency, d: Date, anchor: string): string {
  switch (freq) {
    case "daily":
      return dayKey(d);
    case "weekly":
      return weekKey(d);
    case "biweekly":
      return biweeklyKey(d, anchor);
    case "monthly":
      return monthKey(d);
    case "once":
      return "once";
  }
}

/** Momento em que o ciclo atual termina (null para missões únicas). */
export function cycleEnd(freq: Frequency, d: Date, anchor: string): Date | null {
  switch (freq) {
    case "daily":
      return addDays(startOfDay(d), 1);
    case "weekly":
      return addDays(parseDayKey(weekKey(d)), 7);
    case "biweekly":
      return addDays(parseDayKey(biweeklyKey(d, anchor)), 14);
    case "monthly":
      return new Date(d.getFullYear(), d.getMonth() + 1, 1);
    case "once":
      return null;
  }
}

/** Início do ciclo atual (null para missões únicas). */
export function cycleStart(freq: Frequency, d: Date, anchor: string): Date | null {
  switch (freq) {
    case "daily":
      return startOfDay(d);
    case "weekly":
      return parseDayKey(weekKey(d));
    case "biweekly":
      return parseDayKey(biweeklyKey(d, anchor));
    case "monthly":
      return new Date(d.getFullYear(), d.getMonth(), 1);
    case "once":
      return null;
  }
}

/* ---------------- Dias da semana ---------------- */

/** Ordem de exibição Seg → Dom (valores de Date.getDay()). */
export const WEEKDAYS = [
  { day: 1, label: "Seg" },
  { day: 2, label: "Ter" },
  { day: 3, label: "Qua" },
  { day: 4, label: "Qui" },
  { day: 5, label: "Sex" },
  { day: 6, label: "Sáb" },
  { day: 0, label: "Dom" },
] as const;

/** Limpa a lista de dias: únicos, 0..6; marcar os 7 é o mesmo que não marcar nenhum. */
export function normalizeDays(days: readonly number[] | undefined): number[] {
  const set = [...new Set((days ?? []).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))];
  return set.length === 7 ? [] : set.sort((a, b) => a - b);
}

/** Sem dias marcados = todos os dias. */
export function isScheduledDay(days: readonly number[], d: Date): boolean {
  return days.length === 0 || days.includes(d.getDay());
}

/** Algum dia marcado cai entre `from` e `to` (inclusive, por dia)? */
export function hasScheduledDayBetween(days: readonly number[], from: Date, to: Date): boolean {
  if (days.length === 0) return startOfDay(from) <= startOfDay(to);
  for (let d = startOfDay(from), i = 0; d <= to && i < 62; d = addDays(d, 1), i++) {
    if (days.includes(d.getDay())) return true;
  }
  return false;
}

export function daysLabel(days: readonly number[]): string {
  return WEEKDAYS.filter((w) => days.includes(w.day)).map((w) => w.label).join(" · ");
}

export const MAX_CUSTOM_POINTS = 10_000;

export const CYCLE_FREQUENCIES: CycleFrequency[] = ["daily", "weekly", "biweekly", "monthly"];

export const WATER_GOAL_ML = 3000;

/* ---------------- Progressão ---------------- */

export function xpForLevel(level: number): number {
  return 100 + (level - 1) * 50;
}

export function levelInfo(xp: number) {
  let level = 1;
  let rest = Math.max(0, xp);
  while (rest >= xpForLevel(level)) {
    rest -= xpForLevel(level);
    level++;
  }
  return { level, current: rest, needed: xpForLevel(level) };
}

export const RANKS = [
  { name: "Aprendiz", minLevel: 1 },
  { name: "Aventureiro", minLevel: 5 },
  { name: "Cavaleiro", minLevel: 10 },
  { name: "Estrategista", minLevel: 15 },
  { name: "Mestre da Guilda", minLevel: 25 },
] as const;

export function rankForLevel(level: number): string {
  let name: string = RANKS[0].name;
  for (const r of RANKS) if (level >= r.minLevel) name = r.name;
  return name;
}

/**
 * Evolução do dragão: cada missão concluída soma pontos (evo) na hora.
 * Lendário em 5.000 pontos.
 */
export const EVO_HABIT = 15;
export const EVO_COMPANY = 35;
export const EVO_HOUSE: Record<Frequency, number> = {
  daily: 20,
  weekly: 40,
  biweekly: 80,
  monthly: 150,
  once: 20,
};

/** Pontos de evolução que o dragão ganha quando esta missão é concluída. */
export function evoFor(q: Pick<Quest, "category" | "frequency">): number {
  switch (q.category) {
    case "habit":
      return EVO_HABIT;
    case "house":
      return EVO_HOUSE[q.frequency];
    case "company":
      return EVO_COMPANY;
  }
}

export const DRAGON_STAGES = [
  { name: "Ovo de Dragão", short: "Ovo", minEvo: 0 },
  { name: "Dragão Filhote", short: "Filhote", minEvo: 500 },
  { name: "Dragão Jovem", short: "Jovem", minEvo: 1500 },
  { name: "Dragão Guardião", short: "Guardião", minEvo: 3000 },
  { name: "Dragão Lendário", short: "Lendário", minEvo: 5000 },
] as const;

export const LEGENDARY_STAGE = DRAGON_STAGES.length - 1;

export function combinedLevel(players: Record<PlayerId, Player>): number {
  return levelInfo(players.p1.xp).level + levelInfo(players.p2.xp).level;
}

export function dragonStage(index: number) {
  return DRAGON_STAGES[Math.max(0, Math.min(DRAGON_STAGES.length - 1, index))]!;
}

export function dragonStageIndex(evo: number): number {
  let idx = 0;
  DRAGON_STAGES.forEach((s, i) => {
    if (evo >= s.minEvo) idx = i;
  });
  return idx;
}

/** Santuário: cumprir o hábito de bem-estar enche o HP do lendário; negligenciar tira este tanto. */
export const SANCTUARY_MISS_DAMAGE = 25;
export const SANCTUARY_FREQUENCIES = ["daily", "weekly"] as const;

/* ---------------- Recompensas e dano ---------------- */

export const HOUSE_REWARDS: Record<Frequency, { xp: number; coins: number }> = {
  daily: { xp: 15, coins: 10 },
  weekly: { xp: 40, coins: 25 },
  biweekly: { xp: 80, coins: 50 },
  monthly: { xp: 150, coins: 100 },
  once: { xp: 15, coins: 10 },
};

export interface QuestReward {
  xp: number;
  coins: number;
  playerHp: number;
  dragonHp: number;
}

/** Recompensa da missão: valor padrão da categoria, ou XP/moedas customizados quando definidos. */
export function rewardFor(q: Pick<Quest, "category" | "frequency"> & Partial<Pick<Quest, "xp" | "coins">>): QuestReward {
  const base = defaultRewardFor(q);
  return { ...base, xp: q.xp ?? base.xp, coins: q.coins ?? base.coins };
}

export function defaultRewardFor(q: Pick<Quest, "category" | "frequency">): QuestReward {
  switch (q.category) {
    case "habit":
      return { xp: 10, coins: 5, playerHp: 5, dragonHp: 0 };
    case "house":
      return { ...HOUSE_REWARDS[q.frequency], playerHp: 0, dragonHp: 5 };
    case "company":
      return { xp: 50, coins: 30, playerHp: 0, dragonHp: 0 };
  }
}

export const PENALTIES: Record<Category, { player: number; dragon: number; bothPlayers: boolean }> = {
  habit: { player: 15, dragon: 10, bothPlayers: false },
  company: { player: 15, dragon: 10, bothPlayers: false },
  house: { player: 10, dragon: 15, bothPlayers: true },
};

export const HEALTHY_STREAK_GOAL = 7;

/** Pendências: tamanho máximo do texto e da lista. */
export const TODO_MAX_LENGTH = 140;
export const TODO_MAX_ITEMS = 200;

export function clampHp(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

export type HpTone = "good" | "warn" | "danger";
export function hpTone(hp: number): HpTone {
  if (hp >= 60) return "good";
  if (hp >= 30) return "warn";
  return "danger";
}

/* ---------------- Rótulos ---------------- */

export const CATEGORY_LABEL: Record<Category, string> = {
  habit: "Hábito Saudável",
  house: "Dever da Casa",
  company: "Missão da Empresa",
};

export const FREQUENCY_LABEL: Record<Frequency, string> = {
  daily: "Diária",
  weekly: "Semanal",
  biweekly: "Quinzenal",
  monthly: "Mensal",
  once: "Única",
};
