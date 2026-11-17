import {
  Briefcase,
  Coffee,
  Crown,
  Film,
  Fish,
  Flame,
  Footprints,
  Gamepad2,
  Gem,
  Gift,
  HandHeart,
  HeartPulse,
  House,
  IceCreamCone,
  Pizza,
  Plane,
  Popcorn,
  Sandwich,
  Sparkles,
  Star,
  Swords,
  Wine,
  type LucideIcon,
} from "lucide-react";

import avatarP1 from "@/assets/avatar-player1.jpg";
import avatarP2 from "@/assets/avatar-player2.jpg";
import dragonEgg from "@/assets/dragon-egg.png";
import dragonBaby from "@/assets/dragon-baby.png";
import dragonYoung from "@/assets/dragon-young.png";
import dragonGuardian from "@/assets/dragon-guardian.png";
import dragonLegendary from "@/assets/dragon-legendary.png";
import type { PlayerId } from "@/lib/game/types";

export const AVATARS: Record<PlayerId, string> = { p1: avatarP1, p2: avatarP2 };
export const DRAGON_IMAGES = [dragonEgg, dragonBaby, dragonYoung, dragonGuardian, dragonLegendary];

export const REWARD_ICONS: Record<string, LucideIcon> = {
  gift: Gift,
  "hand-heart": HandHeart,
  fish: Fish,
  sandwich: Sandwich,
  pizza: Pizza,
  "ice-cream": IceCreamCone,
  popcorn: Popcorn,
  film: Film,
  wine: Wine,
  coffee: Coffee,
  gamepad: Gamepad2,
  plane: Plane,
};

export function rewardIcon(key: string): LucideIcon {
  return REWARD_ICONS[key] ?? Gift;
}

export function medalIcon(key: string): LucideIcon {
  return MEDAL_ICONS[key] ?? Star;
}

export const MEDAL_ICONS: Record<string, LucideIcon> = {
  footprints: Footprints,
  swords: Swords,
  crown: Crown,
  home: House,
  briefcase: Briefcase,
  "heart-pulse": HeartPulse,
  star: Star,
  flame: Flame,
  gift: Gift,
  gem: Gem,
  sparkles: Sparkles,
};
