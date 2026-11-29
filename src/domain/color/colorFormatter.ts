import type { CalculatedColor, HSV, RGB } from "./colorTypes";
import { normalizeHex } from "./colorValidator";

export interface FormattedColorValues {
  hex: string;
  rgb: string;
  hsv: string;
}

/**
 * HEX カラーコードを正規化フォーマット（#RRGGBB）に整形する。
 */
export function formatHex(hex: string): string {
  return normalizeHex(hex);
}

/**
 * 8bit RGB を統一フォーマット `rgb(r, g, b)` に整形する。
 */
export function formatRgb(rgb: RGB): string {
  return `rgb(${Math.round(rgb.r)}, ${Math.round(rgb.g)}, ${Math.round(rgb.b)})`;
}

/**
 * HSV を統一フォーマット `hsv(h°, s%, v%)` に整形する。
 */
export function formatHsv(hsv: HSV): string {
  const h = ((Math.round(hsv.h) % 360) + 360) % 360;
  const s = Math.min(100, Math.max(0, Math.round(hsv.s * 100)));
  const v = Math.min(100, Math.max(0, Math.round(hsv.v * 100)));
  return `hsv(${h}°, ${s}%, ${v}%)`;
}

/**
 * 表示とコピーで完全に同一の HEX / RGB / HSV 文字列セットを生成する。
 */
export function formatColorValues(color: CalculatedColor): FormattedColorValues {
  return {
    hex: formatHex(color.hex),
    rgb: formatRgb(color.rgb),
    hsv: formatHsv(color.hsv),
  };
}

function linearizeChannel(channel255: number): number {
  const unit = channel255 / 255;
  return unit <= 0.03928 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
}

/**
 * WCAG 2.1 の相対輝度に基づき、スウォッチ上の文字可読性が高い前景色を返す。
 */
export function getReadableTextColor(rgb: RGB): "#111111" | "#FFFFFF" {
  const luminance =
    0.2126 * linearizeChannel(rgb.r) +
    0.7152 * linearizeChannel(rgb.g) +
    0.0722 * linearizeChannel(rgb.b);
  const contrastWithWhite = 1.05 / (luminance + 0.05);
  const contrastWithDark = (luminance + 0.05) / (0.0056 + 0.05);
  return contrastWithDark >= contrastWithWhite ? "#111111" : "#FFFFFF";
}
