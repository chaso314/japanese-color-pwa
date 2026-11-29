import type { CalculatedColor, Lab, RGB } from "../color/colorTypes";

export const IMAGE_EXTRACTION_ALGORITHM_VERSION = "lab-d50-kmeanspp-v1" as const;

export interface NormalizedRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface SampledPixel {
  readonly rgb: RGB;
  readonly lab: Lab;
  readonly rgbKey: number;
}

export interface WeightedColorSample {
  readonly rgb: RGB;
  readonly lab: Lab;
  readonly count: number;
}

export interface SamplingResult {
  readonly sampledPixels: readonly SampledPixel[];
  readonly weightedSamples: readonly WeightedColorSample[];
  readonly width: number;
  readonly height: number;
  readonly regionPixelCount: number;
  readonly validPixelCount: number;
  readonly ignoredTransparentPixelCount: number;
  readonly sampleRate: number;
}

export interface ImageColorCluster {
  readonly id: string;
  readonly rank: number;
  readonly pixelCount: number;
  readonly ratio: number;
  readonly representativeHex: string;
  readonly representativeLab: Lab;
  readonly representativeCalculated: CalculatedColor;
  readonly medoidRgb: RGB;
  readonly medoidHex: string;
  readonly medoidLab: Lab;
  readonly medoidCalculated: CalculatedColor;
}

export interface ImageExtractionOptions {
  readonly rect?: NormalizedRect;
  readonly maxSamples?: number;
  readonly maxClusters?: number;
  readonly maxIterations?: number;
  readonly convergenceThresholdDeltaE?: number;
  readonly mergeThresholdDeltaE?: number;
  readonly alphaThreshold?: number;
  readonly seed?: number;
}

export interface ImageExtractionResult {
  readonly clusters: readonly ImageColorCluster[];
  readonly sampledPixelCount: number;
  readonly validPixelCount: number;
  readonly ignoredTransparentPixelCount: number;
  readonly regionPixelCount: number;
  readonly seed: number;
  readonly algorithmVersion: typeof IMAGE_EXTRACTION_ALGORITHM_VERSION;
  readonly durationMs: number;
}
