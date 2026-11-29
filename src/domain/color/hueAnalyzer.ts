import type { CalculatedColor, HueAnalysis, HueReliability, Lab } from "./colorTypes";

export interface ChromaThresholds {
  /** 無彩色とみなす上限（未満）。 */
  achromaticMax: number;
  /** 低彩度参考領域とみなす上限（未満）。これ以上が通常色。 */
  lowChromaMax: number;
}

/**
 * 低彩度・色相信頼度判定の暫定閾値（decision-log 暫定値。検証により調整可）。
 */
export const DEFAULT_CHROMA_THRESHOLDS: Readonly<ChromaThresholds> = {
  achromaticMax: 5,
  lowChromaMax: 12,
};

/**
 * 色相角を 0 以上 360 未満へ正規化する。
 */
export function normalizeHue(hue: number): number {
  if (!Number.isFinite(hue)) {
    return 0;
  }
  const mod = ((hue % 360) + 360) % 360;
  return mod === 0 ? 0 : mod;
}

/**
 * 2つの色相角の円環距離（0..180）を算出する。
 */
export function hueDistance(h1: number, h2: number): number {
  const n1 = normalizeHue(h1);
  const n2 = normalizeHue(h2);
  const diff = Math.abs(n1 - n2);
  return Math.min(diff, 360 - diff);
}

/**
 * D50 Lab 空間における色度 C*ab を算出する。
 */
export function calculateChroma(lab: Lab): number {
  return Math.hypot(lab.a, lab.b);
}

/**
 * C*ab に基づき色相信頼度を判定する。
 */
export function classifyHueReliability(
  chroma: number,
  thresholds: Readonly<ChromaThresholds> = DEFAULT_CHROMA_THRESHOLDS,
): HueReliability {
  if (chroma < thresholds.achromaticMax) {
    return "achromatic";
  }
  if (chroma < thresholds.lowChromaMax) {
    return "low-chroma";
  }
  return "reliable";
}

/**
 * 計算済み色値から色相・色度・信頼度を解析する。
 */
export function analyzeHue(
  color: Pick<CalculatedColor, "hsv" | "lab">,
  thresholds: Readonly<ChromaThresholds> = DEFAULT_CHROMA_THRESHOLDS,
): HueAnalysis {
  const chroma = calculateChroma(color.lab);
  return {
    hue: normalizeHue(color.hsv.h),
    chroma,
    reliability: classifyHueReliability(chroma, thresholds),
  };
}
