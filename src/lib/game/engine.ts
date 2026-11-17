/**
 * Motor do jogo: funções puras (estado -> novo estado).
 * O mesmo código roda localmente hoje e pode rodar no servidor quando houver backend.
 */
import { MEDALS } from "./medals";
import {
  CYCLE_FREQUENCIES,
  DAY_MS,
  HEALTHY_STREAK_GOAL,
  PENALTIES,
  PLAYER_IDS,
  WATER_GOAL_ML,
  clampHp,
  combinedLevel,
  cycleKey,
  dayKey,
  dragonStage,
  dragonStageIndex,
  levelInfo,
  rankForLevel,
  rewardFor,
} from "./rules";
import type {
  Category,
  EventKind,
  Frequency,
  GameState,
  PlayerId,
  Quest,
  Reward,
  RewardScope,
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

export function dailyQuests(s: GameState): Quest[] {
  return s.quests.filter((q) => q.frequency === "daily");
}

export function rescueProgress(s: GameState, now: Date) {
  const d = dailyQuests(s);
  return { done: d.filter((q) => isQuestDone(s, q, now)).length, total: d.length };
}

export function todayHabitProgress(s: GameState, now: Date) {
  const h = s.quests.filter((q) => q.category === "habit" && q.frequency === "daily");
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
  const targets: PlayerId[] = p.bothPlayers ? PLAYER_IDS : [q.ownerId ?? s.activePlayer];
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

function checkProgression(s: GameState, playerId: PlayerId, prevLevel: number, prevStage: number, now: Date) {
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
  const stage = dragonStageIndex(combinedLevel(s.players));
  if (stage > prevStage) {
    pushEvent(s, "evolve", `${dragonName(s)} evoluiu para ${dragonStage(stage).name}!`, now);
  }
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
  const prevStage = dragonStageIndex(combinedLevel(s.players));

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
  });

  checkProgression(s, playerId, prevLevel, prevStage, now);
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
    CYCLE_FREQUENCIES.some((f) => state.cycles[f] !== cycleKey(f, now, anchor)) ||
    state.quests.some(overdueOnce) ||
    rescueExpired;
  if (!needs) return state;

  const s = clone(state);
  for (const f of CYCLE_FREQUENCIES) {
    const cur = cycleKey(f, now, anchor);
    const prev = s.cycles[f];
    if (prev === cur) continue;
    const existedInPrev = (q: Quest) => cycleKey(f, new Date(q.createdAt), anchor) <= prev;

    const missed = s.quests.filter((q) => q.frequency === f && q.completedCycle !== prev && existedInPrev(q));
    for (const q of missed) applyPenalty(s, q, now);

    if (f === "daily") {
      const habits = s.quests.filter((q) => q.category === "habit" && q.frequency === "daily" && existedInPrev(q));
      if (habits.length > 0 && habits.every((q) => q.completedCycle === prev)) {
        s.guild.healthyStreak += 1;
        s.guild.bestStreak = Math.max(s.guild.bestStreak, s.guild.healthyStreak);
        pushEvent(s, "streak", `Dia saudável completo! Sequência: ${s.guild.healthyStreak}/${HEALTHY_STREAK_GOAL}.`, now);
      } else if (s.guild.healthyStreak > 0) {
        s.guild.healthyStreak = 0;
        pushEvent(s, "streak", "A sequência de dias saudáveis foi quebrada. Recomecem hoje!", now);
      }
    }
    s.cycles[f] = cur;
  }

  for (const q of s.quests) {
    if (overdueOnce(q)) {
      q.penalized = true;
      applyPenalty(s, q, now);
    }
  }

  if (s.dragon.fainted && s.dragon.rescueDay && s.dragon.rescueDay < today) {
    s.dragon.rescueDay = today;
    pushEvent(s, "info", `A Missão de Resgate falhou. Nova tentativa hoje para salvar ${dragonName(s)}!`, now);
  }

  checkMedals(s, now);
  return s;
}

export interface QuestInput {
  id?: string | undefined;
  title: string;
  category: Category;
  frequency: Frequency;
  ownerId: PlayerId | null;
  deadline: string | null;
}

export function upsertQuest(state: GameState, input: QuestInput, now: Date): GameState {
  const title = input.title.trim();
  if (!title) throw new GameError("Dê um nome para a missão.");
  const s = clone(state);
  const ownerId = input.category === "house" ? null : (input.ownerId ?? s.activePlayer);
  const deadline = input.category === "company" ? input.deadline || null : null;
  if (input.id) {
    const q = s.quests.find((x) => x.id === input.id);
    if (!q) throw new GameError("Missão não encontrada.");
    const freqChanged = q.frequency !== input.frequency;
    Object.assign(q, { title, category: input.category, frequency: input.frequency, ownerId, deadline });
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
    });
  }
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
