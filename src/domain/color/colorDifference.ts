import Color from "colorjs.io";
import { hexToLab } from "./colorConverter";
import type { Lab } from "./colorTypes";

/**
 * 統一条件（D50 / Color.js 標準 "lab"）の2つの Lab 値から CIEDE2000（ΔE00）を計算する。
 */
export function deltaE2000FromLab(lab1: Lab, lab2: Lab): number {
  const color1 = new Color("lab", [lab1.l, lab1.a, lab1.b]);
  const color2 = new Color("lab", [lab2.l, lab2.a, lab2.b]);
  return color1.deltaE2000(color2);
}

/**
 * 2つの sRGB HEX を統一された D50 Lab 変換経路を通して CIEDE2000（ΔE00）を計算する。
 */
export function deltaE2000FromHex(hex1: string, hex2: string): number {
  return deltaE2000FromLab(hexToLab(hex1), hexToLab(hex2));
}
