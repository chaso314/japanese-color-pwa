import type { RGB } from "./colorTypes";

export const HEX_PATTERN = /^#[0-9A-Fa-f]{6}$/;
export const NORMALIZED_HEX_PATTERN = /^#[0-9A-F]{6}$/;

/**
 * 文字列が #RRGGBB 形式の16進カラーコードか判定する（アルファ付きや3桁短縮形は拒否）。
 */
export function isValidHex(value: string): boolean {
  return HEX_PATTERN.test(value);
}

/**
 * HEX カラーコードを検証し、大文字 #RRGGBB 形式に正規化する。
 */
export function normalizeHex(value: string): string {
  if (!isValidHex(value)) {
    throw new Error(`Invalid HEX color: "${value}". Expected #RRGGBB format.`);
  }
  return value.toUpperCase();
}

/**
 * RGB 各成分が 0..255 の有限整数であることを検証する。
 */
export function assertValidRgb(rgb: RGB): void {
  const channels: ReadonlyArray<readonly [string, number]> = [
    ["r", rgb.r],
    ["g", rgb.g],
    ["b", rgb.b],
  ];
  for (const [name, channel] of channels) {
    if (!Number.isInteger(channel) || channel < 0 || channel > 255) {
      throw new Error(
        `Invalid RGB channel "${name}": ${String(channel)}. Expected an integer in 0..255.`,
      );
    }
  }
}
