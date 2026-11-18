import { dragonStageIndex, levelInfo } from "./rules";
import type { GameState } from "./types";

export interface MedalDef {
  id: string;
  title: string;
  description: string;
  icon: string;
  check: (s: GameState) => boolean;
}

const count = (s: GameState, cat?: string) =>
  cat ? s.completions.filter((c) => c.category === cat).length : s.completions.length;

export const MEDALS: MedalDef[] = [
  { id: "first_quest", title: "Primeiro Passo", description: "Conclua a primeira missão.", icon: "footprints", check: (s) => count(s) >= 1 },
  { id: "quests_25", title: "Veterano", description: "Conclua 25 missões.", icon: "swords", check: (s) => count(s) >= 25 },
  { id: "quests_100", title: "Lenda Viva", description: "Conclua 100 missões.", icon: "crown", check: (s) => count(s) >= 100 },
  { id: "home_10", title: "Guardião do Lar", description: "Conclua 10 deveres da casa.", icon: "home", check: (s) => count(s, "house") >= 10 },
  { id: "company_10", title: "Sócio Implacável", description: "Conclua 10 missões da empresa.", icon: "briefcase", check: (s) => count(s, "company") >= 10 },
  { id: "health_7", title: "Corpo São", description: "7 dias seguidos com todos os hábitos.", icon: "heart-pulse", check: (s) => s.guild.bestStreak >= 7 },
  { id: "level_5", title: "Aventureiro", description: "Um jogador alcança o nível 5.", icon: "star", check: (s) => levelInfo(s.players.p1.xp).level >= 5 || levelInfo(s.players.p2.xp).level >= 5 },
  { id: "dragon_young", title: "Domador de Dragões", description: "O dragão chega ao estágio Jovem.", icon: "flame", check: (s) => s.sanctuary.length > 0 || dragonStageIndex(s.dragon.evo) >= 2 },
  { id: "ascension", title: "Guardiões do Santuário", description: "Um Dragão Lendário ascende ao Santuário.", icon: "crown", check: (s) => s.sanctuary.length >= 1 },
  { id: "first_reward", title: "Primeiro Banquete", description: "Resgate o primeiro prêmio.", icon: "gift", check: (s) => s.redemptions.length >= 1 },
  { id: "chest_300", title: "Tesouro da Guilda", description: "Junte 300 moedas no Baú da Guilda.", icon: "gem", check: (s) => s.guild.chest >= 300 },
  { id: "rescue", title: "Ressurreição", description: "Reviva o dragão com a Missão de Resgate.", icon: "sparkles", check: (s) => s.events.some((e) => e.kind === "rescue") },
];
