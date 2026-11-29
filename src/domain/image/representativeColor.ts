import { calculateColor, labToHex } from "../color/colorConverter";
import { deltaE2000FromLab } from "../color/colorDifference";
import type { CalculatedColor, Lab, RGB } from "../color/colorTypes";
import type { WeightedColorSample } from "./imageTypes";

export interface ClusterRepresentativeSummary {
  readonly pixelCount: number;
  readonly representativeLab: Lab;
  readonly representativeHex: string;
  readonly representativeCalculated: CalculatedColor;
  readonly medoidRgb: RGB;
  readonly medoidHex: string;
  readonly medoidLab: Lab;
  readonly medoidCalculated: CalculatedColor;
}

interface WeightedScalar {
  readonly value: number;
  readonly weight: number;
}

function rgbToHexDirect(rgb: RGB): string {
  const toHex = (value: number): string => value.toString(16).toUpperCase().padStart(2, "0");
  return `#${toHex(rgb.r)}${toHex(rgb.g)}${toHex(rgb.b)}`;
}

function computeWeightedMedian(entries: readonly WeightedScalar[]): number {
  if (entries.length === 0) {
    return 0;
  }

  const sorted = [...entries].sort((a, b) => a.value - b.value);
  let totalWeight = 0;
  for (const item of sorted) {
    totalWeight += item.weight;
  }

  if (totalWeight <= 0) {
    return sorted[0]?.value ?? 0;
  }

  const half = totalWeight / 2;
  let cumulative = 0;

  for (let i = 0; i < sorted.length; i += 1) {
    const current = sorted[i];
    if (!current) {
      continue;
    }
    cumulative += current.weight;
    if (cumulative > half) {
      return current.value;
    }
    if (cumulative === half) {
      const next = sorted[i + 1];
      if (next) {
        return (current.value + next.value) / 2;
      }
      return current.value;
    }
  }

  return sorted[sorted.length - 1]?.value ?? 0;
}

/**
 * クラスタ内の全色サンプルから重み付きLab中央値（代表色）と
 * 代表色にCIEDE2000で最も近い実ピクセル（メドイド）を算出する。
 */
export function computeClusterRepresentative(
  samples: readonly WeightedColorSample[],
): ClusterRepresentativeSummary {
  if (samples.length === 0) {
    throw new Error("空のクラスタから代表色を計算できません。");
  }

  let pixelCount = 0;
  const lValues: WeightedScalar[] = [];
  const aValues: WeightedScalar[] = [];
  const bValues: WeightedScalar[] = [];

  for (const sample of samples) {
    pixelCount += sample.count;
    lValues.push({ value: sample.lab.l, weight: sample.count });
    aValues.push({ value: sample.lab.a, weight: sample.count });
    bValues.push({ value: sample.lab.b, weight: sample.count });
  }

  const representativeLab: Lab = {
    l: computeWeightedMedian(lValues),
    a: computeWeightedMedian(aValues),
    b: computeWeightedMedian(bValues),
  };

  const representativeHex = labToHex(representativeLab, { gamutMethod: "clip" });
  const representativeCalculated = calculateColor(representativeHex);

  let bestMedoid = samples[0]!;
  let bestDistance = Number.POSITIVE_INFINITY;

  for (const sample of samples) {
    const distance = deltaE2000FromLab(sample.lab, representativeLab);
    if (
      distance < bestDistance - 1e-9 ||
      (Math.abs(distance - bestDistance) <= 1e-9 &&
        (sample.count > bestMedoid.count ||
          (sample.count === bestMedoid.count &&
            rgbToHexDirect(sample.rgb) < rgbToHexDirect(bestMedoid.rgb))))
    ) {
      bestDistance = distance;
      bestMedoid = sample;
    }
  }

  const medoidHex = rgbToHexDirect(bestMedoid.rgb);
  const medoidCalculated = calculateColor(medoidHex);

  return {
    pixelCount,
    representativeLab,
    representativeHex,
    representativeCalculated,
    medoidRgb: bestMedoid.rgb,
    medoidHex,
    medoidLab: bestMedoid.lab,
    medoidCalculated,
  };
}
