/**
 * Motor do jogo: funções puras (estado -> novo estado).
 * O mesmo código roda localmente hoje e pode rodar no servidor quando houver backend.
 */
import { MEDALS } from "./medals";
import {
  CYCLE_FREQUENCIES,
  LEGENDARY_STAGE,
  MAX_CUSTOM_POINTS,
  SANCTUARY_FREQUENCIES,
  SANCTUARY_MISS_DAMAGE,
  TODO_MAX_ITEMS,
  TODO_MAX_LENGTH,
  DAY_MS,
  HEALTHY_STREAK_GOAL,
  PENALTIES,
  PLAYER_IDS,
  WATER_GOAL_ML,
  clampHp,
  cycleEnd,
  cycleKey,
  cycleStart,
  defaultRewardFor,
  hasScheduledDayBetween,
  isScheduledDay,
  normalizeDays,
  parseDayKey,
  dayKey,
  dragonStage,
  dragonStageIndex,
  evoFor,
  levelInfo,
  rankForLevel,
  rewardFor,
} from "./rules";
import { createSeedState } from "./seed";
import type {
  Category,
  CycleFrequency,
  EventKind,
  Frequency,
  GameState,
  PlayerId,
  Quest,
  Reward,
  RewardScope,
  SanctuaryDragon,
  TodoItem,
} from "./types";

export class GameError extends Error {}

export function nowFor(s: Pick<GameState, "devOffsetDays">): Date {
  return new Date(Date.now() + s.devOffsetDays * DAY_MS);
}

export function uid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

const clone = <T>(v: T): T => structuredClone(v);

function pushEvent(s: GameState, kind: EventKind, message: string, now: Date) {
  s.events.unshift({ id: uid(), at: now.toISOString(), kind, message });
  if (s.events.length > 300) s.events.length = 300;
}

export function dragonName(s: GameState): string {
  return s.dragon.name.trim() || "o Dragão";
}

/* ---------------- Consultas ---------------- */

export function isQuestDone(s: GameState, q: Quest, now: Date): boolean {
  return q.completedCycle !== null && q.completedCycle === cycleKey(q.frequency, now, s.guild.biweeklyAnchor);
}

/** Hábito de bem-estar ligado a um dragão do Santuário (regras próprias de HP). */
export function isSanctuaryQuest(q: Quest): boolean {
  return q.sanctuaryId !== null;
}

/** Ordem definida pelo casal (setas ↑ ↓). */
export function byOrder(a: Quest, b: Quest): number {
  return a.order - b.order;
}

export function sortQuests(quests: Quest[]): Quest[] {
  return [...quests].sort(byOrder);
}

/** Tarefas diárias marcadas para o dia (contam para a Missão de Resgate). */
export function dailyQuests(s: GameState, day: Date): Quest[] {
  return s.quests.filter((q) => q.frequency === "daily" && !isSanctuaryQuest(q) && isScheduledDay(q.days, day));
}

/**
 * A missão está valendo hoje? Diárias: só nos dias marcados. Demais frequências: a partir do
 * primeiro dia marcado do ciclo (depois que a missão foi criada). Sem dias marcados = sempre.
 */
export function isQuestDueToday(s: GameState, q: Quest, now: Date): boolean {
  if (q.days.length === 0) return true;
  if (q.frequency === "daily") return isScheduledDay(q.days, now);
  const start = cycleStart(q.frequency, now, s.guild.biweeklyAnchor);
  const created = new Date(q.createdAt);
  const from = start && start > created ? start : created;
  return hasScheduledDayBetween(q.days, from, now);
}

/** Algum dia marcado da missão caiu dentro do ciclo `cycle` (já encerrado), depois de criada? */
function wasScheduledInCycle(s: GameState, q: Quest, f: CycleFrequency, cycle: string): boolean {
  if (q.days.length === 0) return true;
  if (f === "daily") return isScheduledDay(q.days, parseDayKey(cycle));
  const start = parseDayKey(cycle);
  const created = new Date(q.createdAt);
  const from = start > created ? start : created;
  const end = cycleEnd(f, start, s.guild.biweeklyAnchor);
  return !!end && hasScheduledDayBetween(q.days, from, new Date(end.getTime() - 1));
}

export function dragonStageNow(s: GameState): number {
  return dragonStageIndex(s.dragon.evo);
}

/** Pontos de evolução que o dragão já ganhou hoje com as missões concluídas. */
export function bondToday(s: GameState, now: Date): number {
  const today = dayKey(now);
  return s.completions.reduce((sum, c) => (dayKey(new Date(c.at)) === today ? sum + (c.evoDelta ?? 0) : sum), 0);
}

export function canAscend(s: GameState): boolean {
  return !s.dragon.fainted && dragonStageNow(s) >= LEGENDARY_STAGE;
}

export function rescueProgress(s: GameState, now: Date) {
  const d = dailyQuests(s, now);
  return { done: d.filter((q) => isQuestDone(s, q, now)).length, total: d.length };
}

export function todayHabitProgress(s: GameState, now: Date) {
  const h = s.quests.filter(
    (q) => q.category === "habit" && q.frequency === "daily" && !isSanctuaryQuest(q) && isScheduledDay(q.days, now),
  );
  return { done: h.filter((q) => isQuestDone(s, q, now)).length, total: h.length };
}

export function isRewardLocked(s: GameState, r: Reward): boolean {
  return r.lock === "healthy7" && s.guild.healthyStreak < HEALTHY_STREAK_GOAL;
}

/* ---------------- Efeitos internos ---------------- */

function damageDragon(s: GameState, amount: number, now: Date) {
  if (s.dragon.fainted) return;
  s.dragon.hp = clampHp(s.dragon.hp - amount);
  if (s.dragon.hp === 0) {
    s.dragon.fainted = true;
    s.dragon.rescueDay = dayKey(now);
    pushEvent(
      s,
      "faint",
      `${dragonName(s)} desmaiou! Missão de Resgate: concluam 100% das tarefas diárias de hoje.`,
      now,
    );
  }
}

function applyPenalty(s: GameState, q: Quest, now: Date) {
  const p = PENALTIES[q.category];
  const targets: PlayerId[] = p.bothPlayers || !q.ownerId ? PLAYER_IDS : [q.ownerId];
  for (const id of targets) s.players[id].hp = clampHp(s.players[id].hp - p.player);
  const who = targets.map((id) => s.players[id].name).join(" e ");
  pushEvent(
    s,
    "penalty",
    `"${q.title}" não foi concluída: -${p.player} HP para ${who} e -${p.dragon} HP para ${dragonName(s)}.`,
    now,
  );
  damageDragon(s, p.dragon, now);
}

function checkRescue(s: GameState, now: Date) {
  if (!s.dragon.fainted || !s.dragon.rescueDay) return;
  if (dayKey(now) < s.dragon.rescueDay) return;
  const { done, total } = rescueProgress(s, now);
  if (total > 0 && done === total) {
    s.dragon.fainted = false;
    s.dragon.hp = 50;
    s.dragon.rescueDay = null;
    pushEvent(s, "rescue", `Missão de Resgate concluída! ${dragonName(s)} voltou com 50% de HP.`, now);
  }
}

function checkMedals(s: GameState, now: Date) {
  const have = new Set(s.medals.map((m) => m.id));
  for (const m of MEDALS) {
    if (!have.has(m.id) && m.check(s)) {
      s.medals.push({ id: m.id, at: now.toISOString() });
      pushEvent(s, "medal", `Medalha desbloqueada: ${m.title}!`, now);
    }
  }
}

function checkProgression(s: GameState, playerId: PlayerId, prevLevel: number, now: Date) {
  const lvl = levelInfo(s.players[playerId].xp).level;
  if (lvl > prevLevel) {
    const prevRank = rankForLevel(prevLevel);
    const rank = rankForLevel(lvl);
    pushEvent(
      s,
      "levelup",
      rank !== prevRank
        ? `${s.players[playerId].name} subiu para o nível ${lvl} e virou ${rank}!`
        : `${s.players[playerId].name} subiu para o nível ${lvl}!`,
      now,
    );
  }
}

function sanctuaryName(d: SanctuaryDragon): string {
  return d.name.trim() || `Dragão Lendário (Geração ${d.generation})`;
}

/** Soma pontos de evolução ao dragão e anuncia quando ele muda de estágio. */
function gainEvo(s: GameState, gain: number, now: Date) {
  if (gain <= 0) return;
  const before = dragonStageIndex(s.dragon.evo);
  s.dragon.evo += gain;
  const after = dragonStageIndex(s.dragon.evo);
  if (after > before) {
    pushEvent(
      s,
      "evolve",
      after >= LEGENDARY_STAGE
        ? `${dragonName(s)} virou ${dragonStage(after).name}! Ele já pode ascender ao Santuário.`
        : `${dragonName(s)} evoluiu para ${dragonStage(after).name}!`,
      now,
    );
  }
}

/** Conclusões que pertencem ao ovo atual (depois da última ascensão ao Santuário). */
function completionsOfCurrentDragon(s: GameState) {
  const lastAscension = s.sanctuary.reduce<string | null>((m, d) => (m === null || d.ascendedAt > m ? d.ascendedAt : m), null);
  return lastAscension ? s.completions.filter((c) => c.at > lastAscension) : s.completions;
}

/** Dragão com 0 de evolução mas com missões já feitas: devolve os pontos do histórico. */
function needsEvoRecovery(s: GameState): boolean {
  return s.dragon.evo === 0 && completionsOfCurrentDragon(s).length > 0;
}

function recoverEvo(s: GameState, now: Date) {
  let total = 0;
  for (const c of completionsOfCurrentDragon(s)) {
    c.evoDelta = evoFor(c);
    total += c.evoDelta;
  }
  if (total <= 0) return;
  pushEvent(s, "info", `${dragonName(s)} recuperou +${total.toLocaleString("pt-BR")} de evolução pelas missões já concluídas.`, now);
  gainEvo(s, total, now);
}

/* ---------------- Ações ---------------- */

export function completeQuest(state: GameState, questId: string, playerId: PlayerId, now: Date): GameState {
  const s = clone(state);
  const q = s.quests.find((x) => x.id === questId);
  if (!q) throw new GameError("Missão não encontrada.");
  if (isQuestDone(s, q, now)) throw new GameError("Essa missão já foi concluída neste ciclo.");
  if (q.category === "habit" && q.ownerId && q.ownerId !== playerId) {
    throw new GameError(`Só ${s.players[q.ownerId].name} pode marcar os próprios hábitos.`);
  }

  const r = rewardFor(q);
  const p = s.players[playerId];
  const prevLevel = levelInfo(p.xp).level;

  const hpBefore = p.hp;
  p.hp = clampHp(p.hp + r.playerHp);
  p.xp += r.xp;
  p.coins += r.coins;

  let dragonDelta = 0;
  if (r.dragonHp > 0 && !s.dragon.fainted) {
    const before = s.dragon.hp;
    s.dragon.hp = clampHp(before + r.dragonHp);
    dragonDelta = s.dragon.hp - before;
  }

  const shrine = q.sanctuaryId ? s.sanctuary.find((d) => d.id === q.sanctuaryId) : undefined;
  if (shrine) {
    if (shrine.hp === 0) pushEvent(s, "rescue", `${sanctuaryName(shrine)} despertou no Santuário!`, now);
    shrine.hp = 100;
  }

  const cycle = cycleKey(q.frequency, now, s.guild.biweeklyAnchor);
  q.completedCycle = cycle;
  q.completedBy = playerId;
  q.completedAt = now.toISOString();

  s.completions.unshift({
    id: uid(),
    questId: q.id,
    questTitle: q.title,
    category: q.category,
    frequency: q.frequency,
    playerId,
    at: now.toISOString(),
    cycle,
    xp: r.xp,
    coins: r.coins,
    hpDelta: p.hp - hpBefore,
    dragonHpDelta: dragonDelta,
    evoDelta: evoFor(q),
  });
  gainEvo(s, evoFor(q), now);

  checkProgression(s, playerId, prevLevel, now);
  checkRescue(s, now);
  checkMedals(s, now);
  return s;
}

/** Desfaz uma conclusão do ciclo atual (clique por engano). */
export function undoQuest(state: GameState, questId: string, now: Date): GameState {
  const s = clone(state);
  const q = s.quests.find((x) => x.id === questId);
  if (!q || !isQuestDone(s, q, now)) throw new GameError("Nada para desfazer.");
  const idx = s.completions.findIndex((c) => c.questId === q.id && c.cycle === q.completedCycle);
  const c = idx >= 0 ? s.completions[idx] : undefined;
  if (c) {
    const p = s.players[c.playerId];
    if (p.coins < c.coins) throw new GameError("As moedas dessa missão já foram gastas.");
    p.coins -= c.coins;
    p.xp = Math.max(0, p.xp - c.xp);
    p.hp = clampHp(p.hp - c.hpDelta);
    s.dragon.hp = clampHp(s.dragon.hp - c.dragonHpDelta);
    s.dragon.evo = Math.max(0, s.dragon.evo - (c.evoDelta ?? 0));
    s.completions.splice(idx, 1);
  }
  q.completedCycle = null;
  q.completedBy = null;
  q.completedAt = null;
  return s;
}

/**
 * Fecha ciclos vencidos: aplica dano por procrastinação, atualiza a sequência de hábitos
 * e a Missão de Resgate. Retorna o mesmo objeto quando não há nada a fazer.
 */
export function processCycles(state: GameState, now: Date): GameState {
  const anchor = state.guild.biweeklyAnchor;
  const today = dayKey(now);
  const overdueOnce = (q: Quest) =>
    q.frequency === "once" && !!q.deadline && q.deadline < today && q.completedCycle === null && !q.penalized;
  const rescueExpired = state.dragon.fainted && !!state.dragon.rescueDay && state.dragon.rescueDay < today;
  const needs =
    // Só fecha ciclos para frente: um aparelho com relógio/fuso "atrasado" nunca reaplica dano.
    CYCLE_FREQUENCIES.some((f) => cycleKey(f, now, anchor) > state.cycles[f]) ||
    state.quests.some(overdueOnce) ||
    rescueExpired ||
    needsEvoRecovery(state);
  if (!needs) return state;

  const s = clone(state);
  // Escudo de Descanso: os ciclos fecham normalmente, mas sem dano e sem quebrar a sequência.
  const shield = s.guild.restShield;
  let shielded = 0;
  if (needsEvoRecovery(s)) recoverEvo(s, now);
  for (const f of CYCLE_FREQUENCIES) {
    const cur = cycleKey(f, now, anchor);
    const prev = s.cycles[f];
    if (cur <= prev) continue;
    const existedInPrev = (q: Quest) => cycleKey(f, new Date(q.createdAt), anchor) <= prev;

    // Dias de descanso (dias não marcados) não tiram HP.
    const missed = s.quests.filter(
      (q) => q.frequency === f && q.completedCycle !== prev && existedInPrev(q) && wasScheduledInCycle(s, q, f, prev),
    );
    for (const q of missed) {
      if (shield) shielded += 1;
      else if (isSanctuaryQuest(q)) damageSanctuary(s, q, now);
      else applyPenalty(s, q, now);
    }

    if (f === "daily") {
      const prevDay = parseDayKey(prev);
      const daily = s.quests.filter(
        (q) => q.frequency === "daily" && !isSanctuaryQuest(q) && existedInPrev(q) && isScheduledDay(q.days, prevDay),
      );
      const habits = daily.filter((q) => q.category === "habit");
      if (habits.length > 0 && habits.every((q) => q.completedCycle === prev)) {
        s.guild.healthyStreak += 1;
        s.guild.bestStreak = Math.max(s.guild.bestStreak, s.guild.healthyStreak);
        pushEvent(s, "streak", `Dia saudável completo! Sequência: ${s.guild.healthyStreak}/${HEALTHY_STREAK_GOAL}.`, now);
      } else if (s.guild.healthyStreak > 0 && !shield) {
        s.guild.healthyStreak = 0;
        pushEvent(s, "streak", "A sequência de dias saudáveis foi quebrada. Recomecem hoje!", now);
      }
    }
    s.cycles[f] = cur;
  }

  for (const q of s.quests) {
    if (overdueOnce(q)) {
      q.penalized = true;
      if (shield) shielded += 1;
      else applyPenalty(s, q, now);
    }
  }

  if (shielded > 0) {
    pushEvent(
      s,
      "info",
      `Escudo de Descanso: ${shielded} ${shielded === 1 ? "missão ficou" : "missões ficaram"} para trás sem tirar HP de ninguém.`,
      now,
    );
  }

  if (s.dragon.fainted && s.dragon.rescueDay && s.dragon.rescueDay < today) {
    s.dragon.rescueDay = today;
    pushEvent(s, "info", `A Missão de Resgate falhou. Nova tentativa hoje para salvar ${dragonName(s)}!`, now);
  }

  checkMedals(s, now);
  return s;
}

function damageSanctuary(s: GameState, q: Quest, now: Date) {
  const d = s.sanctuary.find((x) => x.id === q.sanctuaryId);
  if (!d || d.hp === 0) return;
  d.hp = clampHp(d.hp - SANCTUARY_MISS_DAMAGE);
  pushEvent(
    s,
    "penalty",
    d.hp === 0
      ? `"${q.title}" ficou para trás e ${sanctuaryName(d)} adormeceu no Santuário. Cumpram o hábito para despertá-lo.`
      : `"${q.title}" ficou para trás: -${SANCTUARY_MISS_DAMAGE} HP para ${sanctuaryName(d)} no Santuário.`,
    now,
  );
}

export interface QuestInput {
  id?: string | undefined;
  title: string;
  category: Category;
  frequency: Frequency;
  ownerId: PlayerId | null;
  deadline: string | null;
  /** Dias da semana marcados (vazio/ausente = todos os dias). */
  days?: number[] | undefined;
  /** XP/moedas customizados; null/ausente = valor padrão. */
  xp?: number | null | undefined;
  coins?: number | null | undefined;
}

function customPoints(value: number | null | undefined, fallback: number, what: string): number | null {
  if (value === null || value === undefined) return null;
  const n = Math.floor(value);
  if (!Number.isFinite(n) || n < 0) throw new GameError(`${what} precisa ser um número igual ou maior que zero.`);
  if (n > MAX_CUSTOM_POINTS) throw new GameError(`${what} pode ir até ${MAX_CUSTOM_POINTS.toLocaleString("pt-BR")}.`);
  return n === fallback ? null : n;
}

export function upsertQuest(state: GameState, input: QuestInput, now: Date): GameState {
  const title = input.title.trim();
  if (!title) throw new GameError("Dê um nome para a missão.");
  const s = clone(state);
  let ownerId = input.category === "house" ? null : (input.ownerId ?? s.activePlayer);
  const deadline = input.category === "company" ? input.deadline || null : null;
  const days = normalizeDays(input.days);
  const def = defaultRewardFor(input);
  const xp = customPoints(input.xp, def.xp, "O XP");
  const coins = customPoints(input.coins, def.coins, "As moedas");
  if (input.id) {
    const q = s.quests.find((x) => x.id === input.id);
    if (!q) throw new GameError("Missão não encontrada.");
    let category = input.category;
    if (isSanctuaryQuest(q)) {
      // O hábito do Santuário é sempre do casal.
      category = "habit";
      ownerId = null;
    } else if (q.category === "habit" && q.ownerId === null && category === "habit") {
      ownerId = null;
    }
    const freqChanged = q.frequency !== input.frequency;
    const ownDef = defaultRewardFor({ category, frequency: input.frequency });
    Object.assign(q, {
      title,
      category,
      frequency: input.frequency,
      ownerId,
      deadline: category === "company" ? deadline : null,
      days,
      xp: input.xp === undefined ? q.xp : customPoints(input.xp, ownDef.xp, "O XP"),
      coins: input.coins === undefined ? q.coins : customPoints(input.coins, ownDef.coins, "As moedas"),
    });
    if (freqChanged) Object.assign(q, { completedCycle: null, completedBy: null, completedAt: null, penalized: false });
  } else {
    s.quests.push({
      id: uid(),
      title,
      category: input.category,
      frequency: input.frequency,
      ownerId,
      deadline,
      createdAt: now.toISOString(),
      completedCycle: null,
      completedBy: null,
      completedAt: null,
      penalized: false,
      tracker: null,
      order: nextOrder(s),
      sanctuaryId: null,
      days,
      xp,
      coins,
    });
  }
  return s;
}

function nextOrder(s: GameState): number {
  return s.quests.reduce((m, q) => Math.max(m, q.order), -1) + 1;
}

/**
 * Move uma missão uma posição para cima (-1) ou para baixo (+1) dentro da lista em que aparece.
 * `siblingIds` é a lista exibida, já ordenada.
 */
export function moveQuest(state: GameState, id: string, dir: -1 | 1, siblingIds: string[]): GameState {
  const idx = siblingIds.indexOf(id);
  const target = idx + dir;
  if (idx < 0 || target < 0 || target >= siblingIds.length) return state;
  const s = clone(state);
  const byId = new Map(s.quests.map((q) => [q.id, q]));
  const siblings = siblingIds.map((x) => byId.get(x)).filter((q): q is Quest => !!q);
  if (siblings.length !== siblingIds.length) throw new GameError("Missão não encontrada.");
  // Reaproveita as posições já ocupadas pela lista, para não bagunçar as outras listas.
  const slots = siblings.map((q) => q.order).sort((a, b) => a - b);
  const unique = new Set(slots).size === slots.length;
  const positions = unique ? slots : siblings.map((_, i) => slots[0]! + i);
  const arranged = [...siblings];
  [arranged[idx], arranged[target]] = [arranged[target]!, arranged[idx]!];
  if (!unique) {
    // Abre espaço para as posições novas sem colidir com outras missões.
    const shift = siblings.length;
    for (const q of s.quests) if (!siblingIds.includes(q.id) && q.order >= slots[0]!) q.order += shift;
  }
  arranged.forEach((q, i) => (q.order = positions[i]!));
  return s;
}

/* ---------------- Água do dia ---------------- */

export function waterToday(s: GameState, playerId: PlayerId, now: Date) {
  const w = s.water[playerId];
  const today = dayKey(now);
  return w && w.day === today ? w : { day: today, ml: 0, entries: [] };
}

/** Soma (ou remove, com valor negativo) ml de água. Ao chegar na meta, conclui o hábito de água. */
export function addWater(state: GameState, playerId: PlayerId, ml: number, now: Date): GameState {
  const n = Math.round(ml);
  if (!Number.isFinite(n) || n === 0) throw new GameError("Informe uma quantidade em ml.");
  if (Math.abs(n) > 5000) throw new GameError("Quantidade grande demais para um registro.");
  let s = clone(state);
  const cur = waterToday(s, playerId, now);
  if (n < 0 && cur.ml === 0) throw new GameError("Ainda não há água registrada hoje.");
  const before = cur.ml;
  const after = Math.max(0, before + n);
  s.water[playerId] = { day: cur.day, ml: after, entries: [{ at: now.toISOString(), ml: after - before }, ...cur.entries].slice(0, 60) };

  const quest = s.quests.find((q) => q.tracker === "water" && q.ownerId === playerId);
  if (quest) {
    const done = isQuestDone(s, quest, now);
    if (!done && after >= WATER_GOAL_ML) s = completeQuest(s, quest.id, playerId, now);
    else if (done && after < WATER_GOAL_ML && quest.completedBy === playerId) {
      try {
        s = undoQuest(s, quest.id, now);
      } catch {
        /* moedas já gastas: mantém a conclusão */
      }
    }
  }
  return s;
}

/** Desfaz o último registro de água de hoje. */
export function undoLastWater(state: GameState, playerId: PlayerId, now: Date): GameState {
  const last = waterToday(state, playerId, now).entries[0];
  if (!last) throw new GameError("Nenhum registro de água hoje.");
  const s = addWater(state, playerId, -last.ml, now);
  // remove o registro desfeito e o registro de correção
  s.water[playerId].entries = s.water[playerId].entries.slice(2);
  return s;
}

export function deleteQuest(state: GameState, id: string): GameState {
  const target = state.quests.find((q) => q.id === id);
  if (target && isSanctuaryQuest(target)) {
    throw new GameError("Este hábito mantém um dragão do Santuário vivo e não pode ser excluído. Você pode editá-lo.");
  }
  const s = clone(state);
  s.quests = s.quests.filter((q) => q.id !== id);
  return s;
}

export function transferToChest(state: GameState, playerId: PlayerId, amount: number, now: Date): GameState {
  const n = Math.floor(amount);
  if (!Number.isFinite(n) || n <= 0) throw new GameError("Informe uma quantidade válida.");
  const s = clone(state);
  const p = s.players[playerId];
  if (p.coins < n) throw new GameError("Moedas insuficientes.");
  p.coins -= n;
  s.guild.chest += n;
  pushEvent(s, "transfer", `${p.name} depositou ${n} moedas no Baú da Guilda.`, now);
  checkMedals(s, now);
  return s;
}

export function redeemReward(state: GameState, rewardId: string, playerId: PlayerId, now: Date): GameState {
  const s = clone(state);
  const r = s.rewards.find((x) => x.id === rewardId);
  if (!r) throw new GameError("Recompensa não encontrada.");
  if (isRewardLocked(s, r)) {
    throw new GameError(`Bloqueado: completem ${HEALTHY_STREAK_GOAL} dias saudáveis seguidos.`);
  }
  if (r.scope === "individual") {
    if (s.players[playerId].coins < r.cost) throw new GameError("Moedas insuficientes.");
    s.players[playerId].coins -= r.cost;
  } else {
    if (s.guild.chest < r.cost) throw new GameError("O Baú da Guilda não tem moedas suficientes.");
    s.guild.chest -= r.cost;
  }
  s.redemptions.unshift({
    id: uid(),
    rewardId: r.id,
    title: r.title,
    cost: r.cost,
    scope: r.scope,
    playerId,
    at: now.toISOString(),
  });
  if (r.lock === "healthy7") s.guild.healthyStreak = 0;
  checkMedals(s, now);
  return s;
}

export interface RewardInput {
  id?: string | undefined;
  title: string;
  description: string;
  cost: number;
  scope: RewardScope;
  icon: string;
}

export function upsertReward(state: GameState, input: RewardInput): GameState {
  const title = input.title.trim();
  if (!title) throw new GameError("Dê um nome para a recompensa.");
  const cost = Math.floor(input.cost);
  if (!Number.isFinite(cost) || cost <= 0) throw new GameError("Defina um custo maior que zero.");
  const s = clone(state);
  if (input.id) {
    const r = s.rewards.find((x) => x.id === input.id);
    if (!r) throw new GameError("Recompensa não encontrada.");
    Object.assign(r, { title, description: input.description.trim(), cost, scope: input.scope, icon: input.icon });
  } else {
    s.rewards.push({ id: uid(), title, description: input.description.trim(), cost, scope: input.scope, icon: input.icon, lock: null });
  }
  return s;
}

export function deleteReward(state: GameState, id: string): GameState {
  const s = clone(state);
  s.rewards = s.rewards.filter((r) => r.id !== id);
  return s;
}

export function renameGuild(state: GameState, name: string): GameState {
  const v = name.trim();
  if (!v) throw new GameError("O nome não pode ficar vazio.");
  return { ...state, guild: { ...state.guild, name: v } };
}

export function renamePlayer(state: GameState, id: PlayerId, name: string): GameState {
  const v = name.trim();
  if (!v) throw new GameError("O nome não pode ficar vazio.");
  return { ...state, players: { ...state.players, [id]: { ...state.players[id], name: v } } };
}

export function renameDragon(state: GameState, name: string): GameState {
  return { ...state, dragon: { ...state.dragon, name: name.trim() } };
}

/* ---------------- Santuário ---------------- */

export interface AscendInput {
  title: string;
  frequency: (typeof SANCTUARY_FREQUENCIES)[number];
}

/**
 * O Dragão Lendário ascende ao Santuário, ligado a um novo hábito de bem-estar do casal,
 * e um novo ovo (geração +1) nasce. Moedas, XP e histórico continuam.
 */
export function ascendDragon(state: GameState, input: AscendInput, now: Date): GameState {
  if (!canAscend(state)) throw new GameError("Só um Dragão Lendário (e acordado) pode ascender ao Santuário.");
  const title = input.title.trim();
  if (!title) throw new GameError("Cadastre o hábito de bem-estar que vai manter o dragão vivo.");
  if (!SANCTUARY_FREQUENCIES.includes(input.frequency)) throw new GameError("Escolha diária ou semanal.");
  const s = clone(state);
  const shrineId = uid();
  const questId = uid();
  const name = s.dragon.name.trim() || `Dragão Lendário (Geração ${s.dragon.generation})`;
  s.sanctuary.push({ id: shrineId, name, generation: s.dragon.generation, ascendedAt: now.toISOString(), hp: 100, questId });
  s.quests.push({
    id: questId,
    title,
    category: "habit",
    frequency: input.frequency,
    ownerId: null,
    deadline: null,
    createdAt: now.toISOString(),
    completedCycle: null,
    completedBy: null,
    completedAt: null,
    penalized: false,
    tracker: null,
    order: nextOrder(s),
    sanctuaryId: shrineId,
    days: [],
    xp: null,
    coins: null,
  });
  const generation = s.dragon.generation + 1;
  s.dragon = { name: "", hp: 100, fainted: false, rescueDay: null, evo: 0, generation };
  pushEvent(s, "evolve", `${name} ascendeu ao Santuário, guardado pelo hábito "${title}". Um novo ovo (Geração ${generation}) chocou no QG!`, now);
  checkMedals(s, now);
  return s;
}

/* ---------------- Escudo de Descanso ---------------- */

/**
 * Liga/desliga o Escudo de Descanso. Antes de mudar, fecha os ciclos vencidos com a regra
 * que valia até agora (ex.: dias de férias já passados continuam protegidos ao desligar).
 */
export function setRestShield(state: GameState, active: boolean, now: Date): GameState {
  const s = clone(processCycles(state, now));
  if (s.guild.restShield === active) return s;
  s.guild.restShield = active;
  s.guild.restShieldSince = active ? now.toISOString() : null;
  pushEvent(
    s,
    "info",
    active
      ? "Escudo de Descanso ativado: penalidades pausadas e a sequência fica protegida."
      : "Escudo de Descanso desativado: as penalidades voltam a valer a partir de agora.",
    now,
  );
  return s;
}

/* ---------------- Pendências ---------------- */

export function addTodo(state: GameState, text: string, playerId: PlayerId, now: Date): GameState {
  const t = text.trim().replace(/\s+/g, " ");
  if (!t) throw new GameError("Escreva a pendência.");
  if (t.length > TODO_MAX_LENGTH) throw new GameError(`Use até ${TODO_MAX_LENGTH} caracteres.`);
  if (state.todos.length >= TODO_MAX_ITEMS) throw new GameError("A lista de pendências está cheia. Conclua alguns itens primeiro.");
  const item: TodoItem = { id: uid(), text: t, createdBy: playerId, createdAt: now.toISOString() };
  return { ...state, todos: [item, ...state.todos] };
}

/** Conclui (apaga) uma pendência. Não mexe em XP, moedas nem HP. */
export function removeTodo(state: GameState, id: string): GameState {
  return { ...state, todos: state.todos.filter((t) => t.id !== id) };
}

/** Desfaz a conclusão, devolvendo o item à posição em que estava. */
export function restoreTodo(state: GameState, item: TodoItem, index: number): GameState {
  if (state.todos.some((t) => t.id === item.id)) return state;
  const todos = [...state.todos];
  todos.splice(Math.max(0, Math.min(index, todos.length)), 0, item);
  return { ...state, todos };
}

/* ---------------- Recomeçar ---------------- */

/**
 * Volta ao Dia 1: jogadores no nível 1 com 0 XP, 0 moedas e HP cheio; baú e sequência zerados;
 * dragão de volta a Ovo (geração 1) com HP cheio. Mantém só as missões e recompensas cadastradas (e os nomes).
 */
export function resetProgress(state: GameState, now: Date): GameState {
  const fresh = createSeedState(now);
  const createdAt = now.toISOString();
  return {
    ...fresh,
    guild: { ...fresh.guild, name: state.guild.name },
    players: {
      p1: { ...fresh.players.p1, name: state.players.p1.name },
      p2: { ...fresh.players.p2, name: state.players.p2.name },
    },
    dragon: { ...fresh.dragon, name: state.dragon.name },
    quests: sortQuests(state.quests).map((q, i) => ({
      ...q,
      createdAt,
      completedCycle: null,
      completedBy: null,
      completedAt: null,
      penalized: false,
      order: i,
      // O Santuário recomeça vazio; o hábito de bem-estar continua como hábito do casal.
      sanctuaryId: null,
    })),
    rewards: structuredClone(state.rewards),
    // Pendências são anotações do casal, não progresso: continuam na lista.
    todos: structuredClone(state.todos),
    activePlayer: state.activePlayer,
  };
}
