import type { CalculatedColor, HueReliability } from "../color/colorTypes";

export type HarmonyDirection = "base" | "plus120" | "minus120" | "complement";

export type LightnessTier = "light" | "medium" | "dark";

/**
 * 各系統で独立して選定する明度3段階の参照目標 L*（暫定値・decision-log 準拠）。
 * 色の生成目標ではなく、収録済み和色から近い明度帯を選ぶための参照値。
 */
export const LIGHTNESS_TARGETS: Readonly<Record<LightnessTier, number>> = {
  light: 75,
  medium: 55,
  dark: 35,
};

export const HARMONY_DIRECTIONS: readonly HarmonyDirection[] = [
  "base",
  "plus120",
  "minus120",
  "complement",
];

export const LIGHTNESS_TIERS: readonly LightnessTier[] = ["light", "medium", "dark"];

/**
 * 配色選定アルゴリズムへ渡す収録済み和色アイテム。
 */
export interface HarmonySourceItem {
  colorId: string;
  colorValueId: string;
  calculated: CalculatedColor;
}

/**
 * 選定された和色候補（必ず収録済み和色のいずれか）。
 */
export interface HarmonyCandidate {
  colorId: string;
  colorValueId: string;
  direction: HarmonyDirection;
  tier: LightnessTier;
  isBaseColor: boolean;
  hueDistance?: number;
  deltaE00: number;
  lightnessDifference: number;
  chromaDifference: number;
}

export interface HarmonySlot {
  direction: HarmonyDirection;
  tier: LightnessTier;
  targetLightness: number;
  candidate: HarmonyCandidate | null;
  missingReason?: string;
}

export interface HarmonyGroup {
  direction: HarmonyDirection;
  targetHue?: number;
  hueReferenceOnly: boolean;
  referenceNote?: string;
  slots: readonly HarmonySlot[];
}

export interface HarmonyResult {
  baseColorId: string;
  baseColorValueId: string;
  baseHue: number;
  baseChroma: number;
  baseReliability: HueReliability;
  seed: number;
  groups: readonly HarmonyGroup[];
}

export interface HarmonySelectionOptions {
  seed?: number;
  candidatePoolSize?: number;
  randomPoolSize?: number;
  maxHueDistance?: number;
}
