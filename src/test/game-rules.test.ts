import { describe, expect, it } from "vitest";

import { completeQuest, processCycles, redeemReward, isRewardLocked, transferToChest } from "@/lib/game/engine";
import { rankForLevel, dragonStageIndex } from "@/lib/game/rules";
import { createSeedState } from "@/lib/game/seed";
import type { GameState } from "@/lib/game/types";

// Wednesday 12:00 local time
const WED = new Date(2026, 10, 18, 12, 0, 0);
const at = (base: Date, days: number, hour = 12) => new Date(base.getFullYear(), base.getMonth(), base.getDate() + days, hour);
const quest = (s: GameState, title: string, owner?: string) =>
  s.quests.find((q) => q.title === title && (owner ? q.ownerId === owner : true))!;

describe("rewards", () => {
  it("habit gives +5 HP, +10 XP and +5 coins to the owner", () => {
    let s = createSeedState(WED);
    s.players.p1.hp = 80;
    s = completeQuest(s, quest(s, "Beber 3L de água", "p1").id, "p1", WED);
    expect(s.players.p1).toMatchObject({ hp: 85, xp: 10, coins: 5 });
  });

  it("house tasks reward whoever completed them and heal the dragon +5", () => {
    let s = createSeedState(WED);
    s.dragon.hp = 50;
    s = completeQuest(s, quest(s, "Arrumar a cama").id, "p2", WED);
    expect(s.players.p2).toMatchObject({ xp: 15, coins: 10 });
    expect(s.players.p1.xp).toBe(0);
    expect(s.dragon.hp).toBe(55);
    s = completeQuest(s, quest(s, "Lavar roupa").id, "p2", WED);
    expect(s.players.p2).toMatchObject({ xp: 55, coins: 35 });
    s = completeQuest(s, quest(s, "Lavar a geladeira").id, "p1", WED);
    expect(s.players.p1).toMatchObject({ xp: 80, coins: 50 });
  });

  it("company missions give +50 XP and +30 coins", async () => {
    const { upsertQuest } = await import("@/lib/game/engine");
    let s = createSeedState(WED);
    s = upsertQuest(s, { title: "Enviar proposta", category: "company", frequency: "once", ownerId: "p2", deadline: null }, WED);
    s = completeQuest(s, quest(s, "Enviar proposta").id, "p2", WED);
    expect(s.players.p2).toMatchObject({ xp: 50, coins: 30 });
  });

  it("a player cannot complete the partner's habit", () => {
    const s = createSeedState(WED);
    expect(() => completeQuest(s, quest(s, "Comer fruta", "p2").id, "p1", WED)).toThrow();
  });
});

describe("penalties", () => {
  it("missed habit at day end: -15 HP owner, -10 HP dragon; missed daily chore: -10 both, -15 dragon", () => {
    let s = createSeedState(WED);
    // Do everything except one habit of p1 and one daily chore
    for (const q of s.quests.filter((q) => q.frequency === "daily")) {
      if (q.title === "Comer fruta" && q.ownerId === "p1") continue;
      if (q.title === "Arrumar a sala") continue;
      s = completeQuest(s, q.id, q.ownerId ?? "p1", WED);
    }
    const before = { p1: s.players.p1.hp, p2: s.players.p2.hp, dragon: s.dragon.hp };
    s = processCycles(s, at(WED, 1, 9));
    expect(s.players.p1.hp).toBe(before.p1 - 15 - 10);
    expect(s.players.p2.hp).toBe(before.p2 - 10);
    expect(s.dragon.hp).toBe(before.dragon - 10 - 15);
  });

  it("weekly chores only cause damage when the week ends (Sunday -> Monday)", () => {
    let s = createSeedState(WED);
    const hitLaundry = (st: GameState) => st.events.some((e) => e.kind === "penalty" && e.message.includes('"Lavar roupa"'));
    s = processCycles(s, at(WED, 4, 23)); // Sunday 23:00
    expect(hitLaundry(s)).toBe(false);
    s = processCycles(s, at(WED, 5, 8)); // Monday 08:00
    expect(hitLaundry(s)).toBe(true);
  });

  it("never closes a cycle backwards (a synced device whose clock is behind causes no damage)", () => {
    const ahead = createSeedState(at(WED, 1, 1)); // saved by a device already on Thursday
    const s = processCycles(ahead, at(WED, 0, 23)); // opened on a device still on Wednesday
    expect(s.events.some((e) => e.kind === "penalty")).toBe(false);
    expect(s.players.p1.hp).toBe(100);
    expect(s.dragon.hp).toBe(100);
    expect(s.cycles.daily).toBe(ahead.cycles.daily);
  });
});

describe("dragon faint and rescue", () => {
  it("dragon at 0 HP faints and revives at 50 HP after 100% of the next day's daily tasks", () => {
    let s = createSeedState(WED);
    s.dragon.hp = 10;
    s = processCycles(s, at(WED, 1, 8)); // nothing done Wednesday
    expect(s.dragon.fainted).toBe(true);
    expect(s.dragon.hp).toBe(0);
    const thu = at(WED, 1, 10);
    for (const q of s.quests.filter((q) => q.frequency === "daily")) s = completeQuest(s, q.id, q.ownerId ?? "p2", thu);
    expect(s.dragon.fainted).toBe(false);
    expect(s.dragon.hp).toBe(50);
  });
});

describe("Pedir Lanche lock", () => {
  it("stays locked until 7 consecutive healthy days, then unlocks", () => {
    let s = createSeedState(WED);
    const snack = s.rewards.find((r) => r.lock === "healthy7")!;
    for (let d = 0; d < 7; d++) {
      const day = at(WED, d, 10);
      s = processCycles(s, day);
      expect(isRewardLocked(s, snack)).toBe(true);
      for (const q of s.quests.filter((q) => q.category === "habit")) s = completeQuest(s, q.id, q.ownerId!, day);
    }
    s = processCycles(s, at(WED, 7, 10));
    expect(s.guild.healthyStreak).toBe(7);
    expect(isRewardLocked(s, snack)).toBe(false);
    s = transferToChest(s, "p1", 100, at(WED, 7, 10));
    s = transferToChest(s, "p2", 120, at(WED, 7, 10));
    s = redeemReward(s, snack.id, "p1", at(WED, 7, 10));
    expect(s.guild.chest).toBe(20); // 0 + 220 deposited - 200
    expect(s.guild.healthyStreak).toBe(0); // buying resets the streak
  });
});

describe("progression labels", () => {
  it("ranks follow level thresholds and dragon stages follow evolution points", () => {
    expect(rankForLevel(1)).toBe("Aprendiz");
    expect(rankForLevel(5)).toBe("Aventureiro");
    expect(rankForLevel(10)).toBe("Cavaleiro");
    expect(rankForLevel(15)).toBe("Estrategista");
    expect(rankForLevel(25)).toBe("Mestre da Guilda");
    expect(dragonStageIndex(0)).toBe(0);
    expect(dragonStageIndex(499)).toBe(0);
    expect(dragonStageIndex(500)).toBe(1);
    expect(dragonStageIndex(1500)).toBe(2);
    expect(dragonStageIndex(3000)).toBe(3);
    expect(dragonStageIndex(5000)).toBe(4);
  });
});

describe("monthly chores", () => {
  it("give +150 XP / +100 coins and only cause damage when the month ends", async () => {
    let s = createSeedState(WED);
    const monthly = s.quests.find((q) => q.frequency === "monthly")!;
    s = completeQuest(s, monthly.id, "p1", WED);
    expect(s.players.p1).toMatchObject({ xp: 150, coins: 100 });
    const other = s.quests.find((q) => q.frequency === "monthly" && q.id !== monthly.id)!;
    const hit = (st: GameState) => st.events.some((e) => e.kind === "penalty" && e.message.includes(`"${other.title}"`));
    s = processCycles(s, new Date(2026, 10, 30, 22)); // Nov 30
    expect(hit(s)).toBe(false);
    s = processCycles(s, new Date(2026, 11, 1, 8)); // Dec 1
    expect(hit(s)).toBe(true);
  });
});

describe("water log", () => {
  it("sums ml and auto-completes the 3L habit at 3000 ml, resetting the next day", async () => {
    const { addWater, waterToday, isQuestDone } = await import("@/lib/game/engine");
    let s = createSeedState(WED);
    const water = (st: GameState) => st.quests.find((q) => q.tracker === "water" && q.ownerId === "p1")!;
    s = addWater(s, "p1", 500, WED);
    s = addWater(s, "p1", 2000, WED);
    expect(waterToday(s, "p1", WED).ml).toBe(2500);
    expect(isQuestDone(s, water(s), WED)).toBe(false);
    s = addWater(s, "p1", 500, WED);
    expect(waterToday(s, "p1", WED).ml).toBe(3000);
    expect(isQuestDone(s, water(s), WED)).toBe(true);
    expect(s.players.p1.xp).toBe(10);
    expect(waterToday(s, "p1", at(WED, 1)).ml).toBe(0);
  });
});

describe("restore progress (Day 1)", () => {
  it("zeroes all progress but keeps the couple's quests and rewards", async () => {
    const { resetProgress, upsertQuest, upsertReward } = await import("@/lib/game/engine");
    let s = createSeedState(WED);
    s = upsertQuest(s, { title: "Tomar remédio", category: "habit", frequency: "daily", ownerId: "p1", deadline: null }, WED);
    s = upsertReward(s, { title: "Cinema", description: "", cost: 150, scope: "guild", icon: "gift" });
    s = completeQuest(s, quest(s, "Arrumar a cama").id, "p1", WED);
    s.players.p1 = { ...s.players.p1, xp: 900, coins: 400, hp: 30 };
    s.players.p2 = { ...s.players.p2, xp: 300, coins: 80, hp: 60 };
    s.guild = { ...s.guild, chest: 250, healthyStreak: 5, bestStreak: 5 };
    s.dragon = { ...s.dragon, hp: 20, evo: 3200, generation: 3 };

    const r = resetProgress(s, at(WED, 2));
    for (const id of ["p1", "p2"] as const) expect(r.players[id]).toMatchObject({ xp: 0, coins: 0, hp: 100 });
    expect(r.guild).toMatchObject({ chest: 0, healthyStreak: 0, bestStreak: 0 });
    expect(r.dragon).toMatchObject({ hp: 100, evo: 0, generation: 1, fainted: false });
    expect(dragonStageIndex(r.dragon.evo)).toBe(0);
    expect(r.completions).toHaveLength(0);
    expect(r.quests.some((q) => q.title === "Tomar remédio")).toBe(true);
    expect(r.quests.every((q) => q.completedCycle === null)).toBe(true);
    expect(r.rewards.some((rw) => rw.title === "Cinema")).toBe(true);
    expect(r.quests).toHaveLength(s.quests.length);
  });
});

describe("dragon evolution (evo)", () => {
  it("each completed quest adds evo immediately: habit 15, daily chore 20, weekly 40, biweekly 80, monthly 150, company 35", async () => {
    const { upsertQuest } = await import("@/lib/game/engine");
    let s = createSeedState(WED);
    s = completeQuest(s, quest(s, "Comer fruta", "p1").id, "p1", WED);
    expect(s.dragon.evo).toBe(15);
    s = completeQuest(s, quest(s, "Arrumar a cama").id, "p2", WED);
    expect(s.dragon.evo).toBe(35);
    s = completeQuest(s, quest(s, "Lavar roupa").id, "p1", WED);
    expect(s.dragon.evo).toBe(75);
    s = completeQuest(s, quest(s, "Lavar a geladeira").id, "p1", WED);
    expect(s.dragon.evo).toBe(155);
    s = completeQuest(s, s.quests.find((q) => q.frequency === "monthly")!.id, "p2", WED);
    expect(s.dragon.evo).toBe(305);
    s = upsertQuest(s, { title: "Enviar proposta", category: "company", frequency: "once", ownerId: "p2", deadline: null }, WED);
    s = completeQuest(s, quest(s, "Enviar proposta").id, "p2", WED);
    expect(s.dragon.evo).toBe(340);
  });

  it("Legendary still needs 5000 evo", () => {
    expect(dragonStageIndex(4999)).toBe(3);
    expect(dragonStageIndex(5000)).toBe(4);
  });

  it("closing the day adds no extra evo (no double counting)", () => {
    let s = createSeedState(WED);
    for (const q of s.quests.filter((q) => q.frequency === "daily")) s = completeQuest(s, q.id, q.ownerId ?? "p1", WED);
    const evo = s.dragon.evo;
    expect(evo).toBe(10 * 15 + 5 * 20);
    s = processCycles(s, at(WED, 1, 9));
    expect(s.dragon.evo).toBe(evo);
  });

  it("undoing a quest removes its evo", async () => {
    const { undoQuest } = await import("@/lib/game/engine");
    let s = createSeedState(WED);
    s = completeQuest(s, quest(s, "Lavar roupa").id, "p1", WED);
    s = undoQuest(s, quest(s, "Lavar roupa").id, WED);
    expect(s.dragon.evo).toBe(0);
  });

  it("on load, a dragon with 0 evo recovers the evo of quests already in the history", () => {
    let s = createSeedState(WED);
    s = completeQuest(s, quest(s, "Comer fruta", "p1").id, "p1", WED); // 15
    s = completeQuest(s, quest(s, "Lavar roupa").id, "p2", WED); // 40
    s = completeQuest(s, quest(s, "Arrumar a cama").id, "p2", at(WED, 1)); // 20 (next day)
    // simulate a save from before this change: no evo and no evoDelta on records
    s.dragon.evo = 0;
    s.completions = s.completions.map(({ evoDelta: _e, ...c }) => c);
    const r = processCycles(s, at(WED, 1, 13));
    expect(r.dragon.evo).toBe(75);
    // runs only once
    expect(processCycles(r, at(WED, 1, 14)).dragon.evo).toBe(75);
  });
});

describe("weekday schedule", () => {
  const GYM = "Academia / Cardio";
  const MON_TUE_THU_FRI = [1, 2, 4, 5];
  const gymPenalty = (st: GameState) =>
    st.events.some((e) => e.kind === "penalty" && e.message.includes(`"${GYM}"`) && e.message.includes(st.players.p1.name));

  it("a daily habit only shows as pending and only costs HP on the marked days", async () => {
    const { upsertQuest, isQuestDueToday } = await import("@/lib/game/engine");
    let s = createSeedState(WED);
    const gym = quest(s, GYM, "p1");
    s = upsertQuest(s, { id: gym.id, title: GYM, category: "habit", frequency: "daily", ownerId: "p1", deadline: null, days: MON_TUE_THU_FRI }, WED);
    expect(isQuestDueToday(s, quest(s, GYM, "p1"), WED)).toBe(false); // Wednesday = rest day
    expect(isQuestDueToday(s, quest(s, GYM, "p1"), at(WED, 1))).toBe(true); // Thursday
    // Wednesday: gym not done -> no damage
    s = processCycles(s, at(WED, 1, 8));
    expect(gymPenalty(s)).toBe(false);
    // Thursday: gym not done -> damage on Friday morning
    s = processCycles(s, at(WED, 2, 8));
    expect(gymPenalty(s)).toBe(true);
  });

  it("rest-day habits don't break the healthy streak", async () => {
    const { upsertQuest } = await import("@/lib/game/engine");
    let s = createSeedState(WED);
    for (const owner of ["p1", "p2"] as const) {
      const gym = quest(s, GYM, owner);
      s = upsertQuest(s, { id: gym.id, title: GYM, category: "habit", frequency: "daily", ownerId: owner, deadline: null, days: MON_TUE_THU_FRI }, WED);
    }
    for (const q of s.quests.filter((q) => q.category === "habit" && q.title !== GYM)) s = completeQuest(s, q.id, q.ownerId!, WED);
    s = processCycles(s, at(WED, 1, 8));
    expect(s.guild.healthyStreak).toBe(1);
  });

  it("a weekly chore marked for Friday is pending from Friday and only costs HP if a Friday passed in the week", async () => {
    const { upsertQuest, isQuestDueToday } = await import("@/lib/game/engine");
    let s = createSeedState(WED);
    s = upsertQuest(s, { title: "Faxina de sexta", category: "house", frequency: "weekly", ownerId: null, deadline: null, days: [5] }, WED);
    const q = () => quest(s, "Faxina de sexta");
    expect(isQuestDueToday(s, q(), WED)).toBe(false);
    expect(isQuestDueToday(s, q(), at(WED, 2))).toBe(true); // Friday
    expect(isQuestDueToday(s, q(), at(WED, 3))).toBe(true); // Saturday, still pending
    s = processCycles(s, at(WED, 5, 8)); // Monday
    expect(s.events.some((e) => e.kind === "penalty" && e.message.includes('"Faxina de sexta"'))).toBe(true);

    // created on Saturday, after this week's Friday -> no damage when the week closes
    let t = createSeedState(at(WED, 3));
    t = upsertQuest(t, { title: "Faxina de sexta", category: "house", frequency: "weekly", ownerId: null, deadline: null, days: [5] }, at(WED, 3));
    t = processCycles(t, at(WED, 5, 8));
    expect(t.events.some((e) => e.kind === "penalty" && e.message.includes('"Faxina de sexta"'))).toBe(false);
  });

  it("no marked days works as before", async () => {
    const { isQuestDueToday } = await import("@/lib/game/engine");
    const s = createSeedState(WED);
    expect(s.quests.every((q) => isQuestDueToday(s, q, WED))).toBe(true);
  });
});

describe("custom XP and coins", () => {
  it("a quest with custom values pays them instead of the category default", async () => {
    const { upsertQuest } = await import("@/lib/game/engine");
    let s = createSeedState(WED);
    s = upsertQuest(s, { title: "Mudança de escritório", category: "company", frequency: "once", ownerId: "p1", deadline: null, xp: 300, coins: 200 }, WED);
    expect(quest(s, "Mudança de escritório")).toMatchObject({ xp: 300, coins: 200 });
    s = completeQuest(s, quest(s, "Mudança de escritório").id, "p1", WED);
    expect(s.players.p1).toMatchObject({ xp: 300, coins: 200 });
  });

  it("values equal to the default (or empty) keep following the category default", async () => {
    const { upsertQuest } = await import("@/lib/game/engine");
    let s = createSeedState(WED);
    s = upsertQuest(s, { title: "Ligar pro contador", category: "company", frequency: "once", ownerId: "p2", deadline: null, xp: 50, coins: null }, WED);
    expect(quest(s, "Ligar pro contador")).toMatchObject({ xp: null, coins: null });
    s = completeQuest(s, quest(s, "Ligar pro contador").id, "p2", WED);
    expect(s.players.p2).toMatchObject({ xp: 50, coins: 30 });
  });

  it("rejects negative values", async () => {
    const { upsertQuest } = await import("@/lib/game/engine");
    const s = createSeedState(WED);
    expect(() => upsertQuest(s, { title: "X", category: "habit", frequency: "daily", ownerId: "p1", deadline: null, xp: -5 }, WED)).toThrow();
  });
});
