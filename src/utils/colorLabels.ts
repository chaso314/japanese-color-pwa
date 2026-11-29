import type { ColorCategory, Reliability } from "../data/schemas/colorDataSchema";
import type { HarmonyDirection, LightnessTier } from "../domain/harmony/harmonyTypes";
import type { Locale } from "../i18n/localeTypes";

const CATEGORY_LABELS: Readonly<Record<Locale, Readonly<Record<ColorCategory, string>>>> = {
  ja: {
    traditional: "伝統色",
    modern: "近現代の和色",
    common: "慣用色",
  },
  en: {
    traditional: "Traditional",
    modern: "Modern Japanese",
    common: "Conventional",
  },
};

const RELIABILITY_LABELS: Readonly<Record<Locale, Readonly<Record<Reliability, string>>>> = {
  ja: {
    A: "A（公的・学術・複数資料で確認）",
    B: "B（出典明確な単一資料）",
    C: "C（慣用色・通称色等で根拠に制約あり）",
  },
  en: {
    A: "A (Verified across official / academic / multiple sources)",
    B: "B (Single clearly documented source)",
    C: "C (Conventional / popular name with limited primary backing)",
  },
};

const DIRECTION_LABELS: Readonly<Record<Locale, Readonly<Record<HarmonyDirection, string>>>> = {
  ja: {
    base: "基準色系統",
    plus120: "色相差 +120° 方向",
    minus120: "色相差 -120° 方向",
    complement: "補色（+180° 方向）",
  },
  en: {
    base: "Base Color Group",
    plus120: "Triadic +120° Hue",
    minus120: "Triadic -120° Hue",
    complement: "Complementary (+180°)",
  },
};

const TIER_LABELS: Readonly<Record<Locale, Readonly<Record<LightnessTier, string>>>> = {
  ja: {
    light: "明",
    medium: "中",
    dark: "暗",
  },
  en: {
    light: "Light",
    medium: "Medium",
    dark: "Dark",
  },
};

export function getCategoryLabel(category: ColorCategory, locale: Locale = "ja"): string {
  return CATEGORY_LABELS[locale][category];
}

export function getReliabilityLabel(reliability: Reliability, locale: Locale = "ja"): string {
  return RELIABILITY_LABELS[locale][reliability];
}

export function getDirectionLabel(direction: HarmonyDirection, locale: Locale = "ja"): string {
  return DIRECTION_LABELS[locale][direction];
}

export function getTierLabel(tier: LightnessTier, locale: Locale = "ja"): string {
  return TIER_LABELS[locale][tier];
}
