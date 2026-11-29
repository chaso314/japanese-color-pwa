/**
 * 8bit sRGB 色空間の RGB 表現（各成分 0..255 の整数）。
 */
export interface RGB {
  r: number;
  g: number;
  b: number;
}

/**
 * UI表示・色相関係・3Dパレット配置用の HSV 表現。
 * h: 0 <= h < 360, s: 0..1, v: 0..1
 */
export interface HSV {
  h: number;
  s: number;
  v: number;
}

/**
 * CIELAB 表現（Color.js 標準の D50 / CIE 1931 2° 基準）。
 */
export interface Lab {
  l: number;
  a: number;
  b: number;
}

/**
 * 原本 sRGB HEX と、実行時に計算された派生色値のセット。
 */
export interface CalculatedColor {
  hex: string;
  rgb: RGB;
  hsv: HSV;
  lab: Lab;
}

/**
 * Lab 色度 C*ab に基づく色相信頼度区分。
 */
export type HueReliability = "achromatic" | "low-chroma" | "reliable";

/**
 * 色相・色度・信頼度の解析結果。
 */
export interface HueAnalysis {
  hue: number;
  chroma: number;
  reliability: HueReliability;
}

/**
 * アプリ全体で統一する色変換・色差計算条件（D-019）。
 */
export const COLOR_SPACE_CONDITION = {
  rgbSpace: "sRGB",
  labSpace: "lab",
  whitePoint: "D50",
  standardObserver: "CIE 1931 2°",
  chromaticAdaptation: "Bradford",
  deltaEMethod: "CIEDE2000",
} as const;
