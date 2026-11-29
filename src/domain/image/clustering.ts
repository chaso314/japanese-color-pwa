import { createSeededRandom } from "../../utils/prng";
import { deltaE2000FromLab } from "../color/colorDifference";
import type { Lab } from "../color/colorTypes";
import {
  IMAGE_EXTRACTION_ALGORITHM_VERSION,
  type ImageColorCluster,
  type ImageExtractionOptions,
  type ImageExtractionResult,
  type SamplingResult,
  type WeightedColorSample,
} from "./imageTypes";
import { computeClusterRepresentative } from "./representativeColor";

export const DEFAULT_MAX_CLUSTERS = 3;
export const DEFAULT_MAX_ITERATIONS = 100;
export const DEFAULT_CONVERGENCE_DELTA_E = 0.05;
export const DEFAULT_MERGE_DELTA_E = 5;
export const DEFAULT_SEED = 20260501;

function labDistanceSquared(a: Lab, b: Lab): number {
  const dl = a.l - b.l;
  const da = a.a - b.a;
  const db = a.b - b.b;
  return dl * dl + da * da + db * db;
}

function pickWeightedSampleIndex(
  weights: readonly number[],
  totalWeight: number,
  random: () => number,
): number {
  if (weights.length === 0) {
    return 0;
  }
  const target = random() * totalWeight;
  let cumulative = 0;
  for (let i = 0; i < weights.length; i += 1) {
    cumulative += weights[i] ?? 0;
    if (cumulative >= target) {
      return i;
    }
  }
  return weights.length - 1;
}

function initializeCentroidsKMeansPlusPlus(
  samples: readonly WeightedColorSample[],
  k: number,
  random: () => number,
): Lab[] {
  const centroids: Lab[] = [];
  const counts = samples.map((s) => s.count);
  let totalCount = 0;
  for (const count of counts) {
    totalCount += count;
  }

  const firstIndex = pickWeightedSampleIndex(counts, totalCount, random);
  const firstSample = samples[firstIndex];
  if (!firstSample) {
    return centroids;
  }
  centroids.push(firstSample.lab);

  const minDistSq = samples.map((sample) => labDistanceSquared(sample.lab, firstSample.lab));

  while (centroids.length < k) {
    const weightedDistances = samples.map(
      (sample, index) => sample.count * (minDistSq[index] ?? 0),
    );
    let totalWeightedDist = 0;
    for (const weight of weightedDistances) {
      totalWeightedDist += weight;
    }

    if (totalWeightedDist <= 0) {
      break;
    }

    const nextIndex = pickWeightedSampleIndex(weightedDistances, totalWeightedDist, random);
    const nextSample = samples[nextIndex];
    if (!nextSample) {
      break;
    }
    centroids.push(nextSample.lab);

    for (let i = 0; i < samples.length; i += 1) {
      const sample = samples[i];
      if (!sample) {
        continue;
      }
      const distSq = labDistanceSquared(sample.lab, nextSample.lab);
      if (distSq < (minDistSq[i] ?? Number.POSITIVE_INFINITY)) {
        minDistSq[i] = distSq;
      }
    }
  }

  return centroids;
}

function findNearestCentroid(
  lab: Lab,
  centroids: readonly Lab[],
): { index: number; distSq: number } {
  let bestIndex = 0;
  let bestDistSq = Number.POSITIVE_INFINITY;

  for (let i = 0; i < centroids.length; i += 1) {
    const centroid = centroids[i];
    if (!centroid) {
      continue;
    }
    const distSq = labDistanceSquared(lab, centroid);
    if (distSq < bestDistSq) {
      bestDistSq = distSq;
      bestIndex = i;
    }
  }

  return { index: bestIndex, distSq: bestDistSq };
}

/**
 * サンプリング済みピクセルを D50 Lab 空間でシード付き k-means++ クラスタリングし、
 * 近接クラスタ統合 (ΔE00 < mergeThresholdDeltaE) 後に上位クラスタを返す。
 */
export function extractColorClusters(
  sampling: SamplingResult,
  options: ImageExtractionOptions = {},
): ImageExtractionResult {
  const startedAt = performance.now();
  const maxClusters = Math.max(1, Math.floor(options.maxClusters ?? DEFAULT_MAX_CLUSTERS));
  const maxIterations = Math.max(1, Math.floor(options.maxIterations ?? DEFAULT_MAX_ITERATIONS));
  const convergenceThreshold = options.convergenceThresholdDeltaE ?? DEFAULT_CONVERGENCE_DELTA_E;
  const mergeThreshold = options.mergeThresholdDeltaE ?? DEFAULT_MERGE_DELTA_E;
  const seed = Math.trunc(options.seed ?? DEFAULT_SEED);

  const samples = sampling.weightedSamples;
  if (samples.length === 0 || sampling.validPixelCount === 0) {
    return {
      clusters: [],
      sampledPixelCount: sampling.validPixelCount + sampling.ignoredTransparentPixelCount,
      validPixelCount: 0,
      ignoredTransparentPixelCount: sampling.ignoredTransparentPixelCount,
      regionPixelCount: sampling.regionPixelCount,
      seed,
      algorithmVersion: IMAGE_EXTRACTION_ALGORITHM_VERSION,
      durationMs: Math.max(0, performance.now() - startedAt),
    };
  }

  const effectiveK = Math.min(maxClusters, samples.length);
  const random = createSeededRandom(seed);
  let centroids = initializeCentroidsKMeansPlusPlus(samples, effectiveK, random);

  const assignments = new Int32Array(samples.length);
  const distanceSqToAssigned = new Float64Array(samples.length);

  for (let iteration = 0; iteration < maxIterations; iteration += 1) {
    const clusterWeightSums = new Float64Array(centroids.length);
    const clusterLSums = new Float64Array(centroids.length);
    const clusterASums = new Float64Array(centroids.length);
    const clusterBSums = new Float64Array(centroids.length);

    for (let i = 0; i < samples.length; i += 1) {
      const sample = samples[i];
      if (!sample) {
        continue;
      }
      const { index, distSq } = findNearestCentroid(sample.lab, centroids);
      assignments[i] = index;
      distanceSqToAssigned[i] = distSq;

      clusterWeightSums[index] = (clusterWeightSums[index] ?? 0) + sample.count;
      clusterLSums[index] = (clusterLSums[index] ?? 0) + sample.lab.l * sample.count;
      clusterASums[index] = (clusterASums[index] ?? 0) + sample.lab.a * sample.count;
      clusterBSums[index] = (clusterBSums[index] ?? 0) + sample.lab.b * sample.count;
    }

    const nextCentroids: Lab[] = [];
    for (let c = 0; c < centroids.length; c += 1) {
      const weightSum = clusterWeightSums[c] ?? 0;
      if (weightSum > 0) {
        nextCentroids.push({
          l: (clusterLSums[c] ?? 0) / weightSum,
          a: (clusterASums[c] ?? 0) / weightSum,
          b: (clusterBSums[c] ?? 0) / weightSum,
        });
        continue;
      }

      let farthestIdx = -1;
      let farthestDist = 0;
      for (let i = 0; i < samples.length; i += 1) {
        const dist = distanceSqToAssigned[i] ?? 0;
        if (dist > farthestDist) {
          farthestDist = dist;
          farthestIdx = i;
        }
      }
      if (farthestIdx >= 0 && samples[farthestIdx]) {
        nextCentroids.push(samples[farthestIdx]!.lab);
        distanceSqToAssigned[farthestIdx] = 0;
      } else {
        nextCentroids.push(centroids[c]!);
      }
    }

    let maxShift = 0;
    for (let c = 0; c < centroids.length; c += 1) {
      const prev = centroids[c];
      const next = nextCentroids[c];
      if (!prev || !next) {
        continue;
      }
      const shift = deltaE2000FromLab(prev, next);
      if (shift > maxShift) {
        maxShift = shift;
      }
    }

    centroids = nextCentroids;
    if (maxShift < convergenceThreshold) {
      break;
    }
  }

  // Recompute final assignments against converged centroids
  const buckets = new Map<number, WeightedColorSample[]>();
  for (let i = 0; i < samples.length; i += 1) {
    const sample = samples[i];
    if (!sample) {
      continue;
    }
    const { index } = findNearestCentroid(sample.lab, centroids);
    const list = buckets.get(index);
    if (list) {
      list.push(sample);
    } else {
      buckets.set(index, [sample]);
    }
  }

  interface PendingCluster {
    samples: WeightedColorSample[];
    summary: ReturnType<typeof computeClusterRepresentative>;
  }

  const pending: PendingCluster[] = Array.from(buckets.values()).map((clusterSamples) => ({
    samples: clusterSamples,
    summary: computeClusterRepresentative(clusterSamples),
  }));

  // Merge clusters whose representative colors are perceptually closer than mergeThreshold (ΔE00 < 5)
  while (pending.length > 1) {
    let bestI = -1;
    let bestJ = -1;
    let minDeltaE = Number.POSITIVE_INFINITY;

    for (let i = 0; i < pending.length; i += 1) {
      for (let j = i + 1; j < pending.length; j += 1) {
        const ci = pending[i];
        const cj = pending[j];
        if (!ci || !cj) {
          continue;
        }
        const dE = deltaE2000FromLab(ci.summary.representativeLab, cj.summary.representativeLab);
        if (dE < minDeltaE) {
          minDeltaE = dE;
          bestI = i;
          bestJ = j;
        }
      }
    }

    if (minDeltaE >= mergeThreshold || bestI < 0 || bestJ < 0) {
      break;
    }

    const first = pending[bestI];
    const second = pending[bestJ];
    if (!first || !second) {
      break;
    }
    const mergedSamples = [...first.samples, ...second.samples];
    const merged: PendingCluster = {
      samples: mergedSamples,
      summary: computeClusterRepresentative(mergedSamples),
    };

    pending.splice(bestJ, 1);
    pending.splice(bestI, 1, merged);
  }

  pending.sort((a, b) => {
    if (b.summary.pixelCount !== a.summary.pixelCount) {
      return b.summary.pixelCount - a.summary.pixelCount;
    }
    return a.summary.representativeHex.localeCompare(b.summary.representativeHex);
  });

  const clusters: ImageColorCluster[] = pending.slice(0, maxClusters).map((item, idx) => ({
    id: `cluster-${idx + 1}`,
    rank: idx + 1,
    pixelCount: item.summary.pixelCount,
    ratio: item.summary.pixelCount / sampling.validPixelCount,
    representativeHex: item.summary.representativeHex,
    representativeLab: item.summary.representativeLab,
    representativeCalculated: item.summary.representativeCalculated,
    medoidRgb: item.summary.medoidRgb,
    medoidHex: item.summary.medoidHex,
    medoidLab: item.summary.medoidLab,
    medoidCalculated: item.summary.medoidCalculated,
  }));

  return {
    clusters,
    sampledPixelCount: sampling.validPixelCount + sampling.ignoredTransparentPixelCount,
    validPixelCount: sampling.validPixelCount,
    ignoredTransparentPixelCount: sampling.ignoredTransparentPixelCount,
    regionPixelCount: sampling.regionPixelCount,
    seed,
    algorithmVersion: IMAGE_EXTRACTION_ALGORITHM_VERSION,
    durationMs: Math.max(0, performance.now() - startedAt),
  };
}
