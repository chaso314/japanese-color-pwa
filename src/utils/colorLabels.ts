import type { ColorCategory, Reliability } from "../data/schemas/colorDataSchema";
import type { HarmonyDirection, LightnessTier } from "../domain/harmony/harmonyTypes";

const CATEGORY_LABELS: Readonly<Record<ColorCategory, string>> = {
  traditional: "伝統色",
  modern: "近現代の和色",
  common: "慣用色",
};

const RELIABILITY_LABELS: Readonly<Record<Reliability, string>> = {
  A: "A（公的・学術・複数資料で確認）",
  B: "B（出典明確な単一資料）",
  C: "C（慣用色・通称色等で根拠に制約あり）",
};

const DIRECTION_LABELS: Readonly<Record<HarmonyDirection, string>> = {
  base: "基準色系統",
  plus120: "色相差 +120° 方向",
  minus120: "色相差 -120° 方向",
  complement: "補色（+180° 方向）",
};

const TIER_LABELS: Readonly<Record<LightnessTier, string>> = {
  light: "明",
  medium: "中",
  dark: "暗",
};

export function getCategoryLabel(category: ColorCategory): string {
  return CATEGORY_LABELS[category];
}

export function getReliabilityLabel(reliability: Reliability): string {
  return RELIABILITY_LABELS[reliability];
}

export function getDirectionLabel(direction: HarmonyDirection): string {
  return DIRECTION_LABELS[direction];
}

export function getTierLabel(tier: LightnessTier): string {
  return TIER_LABELS[tier];
}
