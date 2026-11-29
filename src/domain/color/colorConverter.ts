import Color from "colorjs.io";
import type { Coords } from "colorjs.io";
import type { CalculatedColor, HSV, Lab, RGB } from "./colorTypes";
import { assertValidRgb, normalizeHex } from "./colorValidator";
import { normalizeHue } from "./hueAnalyzer";

function normalizeZero(value: number): number {
  return Object.is(value, -0) || value === 0 ? 0 : value;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function extractCoords(coords: Coords): readonly [number, number, number] {
  const [c0, c1, c2] = coords;
  const toFinite = (value: number | null | undefined): number => {
    if (value === null || value === undefined || Number.isNaN(value)) {
      return 0;
    }
    return normalizeZero(value);
  };
  return [toFinite(c0), toFinite(c1), toFinite(c2)];
}

function srgbUnitCoordsToHex(coords: Coords): string {
  const [rUnit, gUnit, bUnit] = extractCoords(coords);
  const toByte = (unit: number): string =>
    Math.round(clamp(unit, 0, 1) * 255)
      .toString(16)
      .padStart(2, "0")
      .toUpperCase();
  return `#${toByte(rUnit)}${toByte(gUnit)}${toByte(bUnit)}`;
}

/**
 * 正規化済み sRGB HEX から 8bit RGB を算出する。
 */
export function hexToRgb(hex: string): RGB {
  const normalized = normalizeHex(hex);
  const srgb = new Color(normalized).to("srgb");
  const [rUnit, gUnit, bUnit] = extractCoords(srgb.coords);
  return {
    r: Math.round(clamp(rUnit, 0, 1) * 255),
    g: Math.round(clamp(gUnit, 0, 1) * 255),
    b: Math.round(clamp(bUnit, 0, 1) * 255),
  };
}

/**
 * 8bit RGB から正規化済み sRGB HEX（#RRGGBB）を算出する。
 */
export function rgbToHex(rgb: RGB): string {
  assertValidRgb(rgb);
  const color = new Color("srgb", [rgb.r / 255, rgb.g / 255, rgb.b / 255]);
  return srgbUnitCoordsToHex(color.coords);
}

/**
 * sRGB HEX から UI表示・3D配置用の HSV（h: 0..360未満, s: 0..1, v: 0..1）を算出する。
 * Color.js は無彩色時に hue を null、s/v を 0..100 で返すため境界で正規化する。
 */
export function hexToHsv(hex: string): HSV {
  const normalized = normalizeHex(hex);
  const hsvColor = new Color(normalized).to("hsv");
  const [rawHue, rawSat, rawVal] = extractCoords(hsvColor.coords);
  return {
    h: normalizeHue(rawHue),
    s: normalizeZero(clamp(rawSat / 100, 0, 1)),
    v: normalizeZero(clamp(rawVal / 100, 0, 1)),
  };
}

/**
 * sRGB HEX から D50 基準の CIELAB（Color.js 標準 "lab"）を算出する。
 */
export function hexToLab(hex: string): Lab {
  const normalized = normalizeHex(hex);
  const labColor = new Color(normalized).to("lab");
  const [l, a, b] = extractCoords(labColor.coords);
  return { l, a, b };
}

export interface LabToHexOptions {
  /** sRGB 色域外値の処理方法（既定値: "clip"）。 */
  gamutMethod?: "clip" | "css";
}

/**
 * D50 CIELAB から sRGB HEX（#RRGGBB）へ変換する。
 */
export function labToHex(lab: Lab, options?: LabToHexOptions): string {
  const gamutMethod = options?.gamutMethod ?? "clip";
  const srgb = new Color("lab", [lab.l, lab.a, lab.b])
    .toGamut({ space: "srgb", method: gamutMethod })
    .to("srgb");
  return srgbUnitCoordsToHex(srgb.coords);
}

/**
 * sRGB RGB値 (0-255) から D50 Lab へ変換する。
 */
export function rgbToLab(rgb: RGB): Lab {
  assertValidRgb(rgb);
  const labColor = new Color("srgb", [rgb.r / 255, rgb.g / 255, rgb.b / 255]).to("lab");
  const [l, a, b] = extractCoords(labColor.coords);
  return { l, a, b };
}

/**
 * sRGB HEX から RGB・HSV・D50 Lab を一括算出する。
 */
export function calculateColor(hex: string): CalculatedColor {
  const normalized = normalizeHex(hex);
  return {
    hex: normalized,
    rgb: hexToRgb(normalized),
    hsv: hexToHsv(normalized),
    lab: hexToLab(normalized),
  };
}
