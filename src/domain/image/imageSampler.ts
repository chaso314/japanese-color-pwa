import { rgbToLab } from "../color/colorConverter";
import type { Lab, RGB } from "../color/colorTypes";
import type {
  NormalizedRect,
  SampledPixel,
  SamplingResult,
  WeightedColorSample,
} from "./imageTypes";

export const DEFAULT_MAX_SAMPLES = 10_000;
export const DEFAULT_ALPHA_THRESHOLD = 128;

const FULL_RECT: NormalizedRect = { x: 0, y: 0, width: 1, height: 1 };

function clampUnit(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.min(1, value));
}

/**
 * 正規化選択範囲 (0..1) を安全な境界に正規化する。
 */
export function clampNormalizedRect(rect?: NormalizedRect): NormalizedRect {
  if (!rect) {
    return FULL_RECT;
  }
  const x = clampUnit(rect.x);
  const y = clampUnit(rect.y);
  const maxWidth = Math.max(0.01, 1 - x);
  const maxHeight = Math.max(0.01, 1 - y);
  const width = Math.max(0.01, Math.min(maxWidth, clampUnit(rect.width)));
  const height = Math.max(0.01, Math.min(maxHeight, clampUnit(rect.height)));

  return {
    x: Math.min(x, 1 - width),
    y: Math.min(y, 1 - height),
    width,
    height,
  };
}

/**
 * 半透明ピクセルを白背景 (#FFFFFF) に対してアルファ合成する。
 */
export function compositeOverWhite(r: number, g: number, b: number, alpha: number): RGB {
  if (alpha >= 255) {
    return { r, g, b };
  }
  const ratio = Math.max(0, Math.min(1, alpha / 255));
  const inv = 1 - ratio;
  return {
    r: Math.round(r * ratio + 255 * inv),
    g: Math.round(g * ratio + 255 * inv),
    b: Math.round(b * ratio + 255 * inv),
  };
}

export interface SampleRgbaOptions {
  readonly rect?: NormalizedRect;
  readonly maxSamples?: number;
  readonly alphaThreshold?: number;
}

/**
 * RGBA バッファから選択範囲内を決定論的グリッドで最大 maxSamples 点サンプリングし、
 * 透過ピクセル除外・白背景合成・D50 Lab 変換を行う。
 */
export function sampleRgbaBuffer(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  options: SampleRgbaOptions = {},
): SamplingResult {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
    throw new Error("画像サイズが不正です。");
  }
  if (rgba.length < width * height * 4) {
    throw new Error("RGBAバッファ長が画像サイズに一致しません。");
  }

  const maxSamples = Math.max(1, Math.floor(options.maxSamples ?? DEFAULT_MAX_SAMPLES));
  const alphaThreshold = Math.max(
    0,
    Math.min(255, Math.floor(options.alphaThreshold ?? DEFAULT_ALPHA_THRESHOLD)),
  );
  const rect = clampNormalizedRect(options.rect);

  const startX = Math.max(0, Math.min(width - 1, Math.floor(rect.x * width)));
  const startY = Math.max(0, Math.min(height - 1, Math.floor(rect.y * height)));
  const endX = Math.max(startX + 1, Math.min(width, Math.ceil((rect.x + rect.width) * width)));
  const endY = Math.max(startY + 1, Math.min(height, Math.ceil((rect.y + rect.height) * height)));

  const regionWidth = endX - startX;
  const regionHeight = endY - startY;
  const regionPixelCount = regionWidth * regionHeight;

  let cols = regionWidth;
  let rows = regionHeight;
  if (regionPixelCount > maxSamples) {
    const stride = Math.sqrt(regionPixelCount / maxSamples);
    cols = Math.max(1, Math.min(regionWidth, Math.floor(regionWidth / stride)));
    rows = Math.max(1, Math.min(regionHeight, Math.floor(maxSamples / cols)));
  }

  const sampledPixels: SampledPixel[] = [];
  const grouped = new Map<number, { rgb: RGB; lab: Lab; count: number }>();
  let ignoredTransparentPixelCount = 0;

  for (let iy = 0; iy < rows; iy += 1) {
    const py =
      rows === regionHeight
        ? startY + iy
        : startY + Math.min(regionHeight - 1, Math.floor(((iy + 0.5) * regionHeight) / rows));

    for (let ix = 0; ix < cols; ix += 1) {
      const px =
        cols === regionWidth
          ? startX + ix
          : startX + Math.min(regionWidth - 1, Math.floor(((ix + 0.5) * regionWidth) / cols));

      const offset = (py * width + px) * 4;
      const alpha = rgba[offset + 3] ?? 0;

      if (alpha < alphaThreshold) {
        ignoredTransparentPixelCount += 1;
        continue;
      }

      const rawR = rgba[offset] ?? 0;
      const rawG = rgba[offset + 1] ?? 0;
      const rawB = rgba[offset + 2] ?? 0;
      const rgb = compositeOverWhite(rawR, rawG, rawB, alpha);
      const rgbKey = (rgb.r << 16) | (rgb.g << 8) | rgb.b;

      let cached = grouped.get(rgbKey);
      if (!cached) {
        cached = {
          rgb,
          lab: rgbToLab(rgb),
          count: 0,
        };
        grouped.set(rgbKey, cached);
      }
      cached.count += 1;

      sampledPixels.push({
        rgb: cached.rgb,
        lab: cached.lab,
        rgbKey,
      });
    }
  }

  const weightedSamples: WeightedColorSample[] = Array.from(grouped.values()).map((item) => ({
    rgb: item.rgb,
    lab: item.lab,
    count: item.count,
  }));

  return {
    sampledPixels,
    weightedSamples,
    width,
    height,
    regionPixelCount,
    validPixelCount: sampledPixels.length,
    ignoredTransparentPixelCount,
    sampleRate: regionPixelCount > 0 ? (cols * rows) / regionPixelCount : 0,
  };
}
