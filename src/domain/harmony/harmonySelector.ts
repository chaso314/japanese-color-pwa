import { deltaE2000FromLab } from "../color/colorDifference";
import type { HueAnalysis } from "../color/colorTypes";
import { analyzeHue, hueDistance, normalizeHue } from "../color/hueAnalyzer";
import { createSeededRandom } from "../../utils/prng";
import {
  HARMONY_DIRECTIONS,
  LIGHTNESS_TARGETS,
  LIGHTNESS_TIERS,
  type HarmonyCandidate,
  type HarmonyDirection,
  type HarmonyGroup,
  type HarmonyResult,
  type HarmonySelectionOptions,
  type HarmonySlot,
  type HarmonySourceItem,
  type LightnessTier,
} from "./harmonyTypes";

interface AnalyzedCandidate {
  item: HarmonySourceItem;
  analysis: HueAnalysis;
  deltaE00FromBase: number;
}

interface ScoredCandidate {
  analyzed: AnalyzedCandidate;
  hueDist: number | undefined;
  lightnessDiff: number;
  chromaDiff: number;
}

const DIRECTION_OFFSETS: Readonly<Record<HarmonyDirection, number>> = {
  base: 0,
  plus120: 120,
  minus120: 240,
  complement: 180,
};

const DEFAULT_CANDIDATE_POOL_SIZE = 24;
const DEFAULT_RANDOM_POOL_SIZE = 3;
const DEFAULT_MAX_HUE_DISTANCE = 45;
const FALLBACK_LIGHTNESS_TOLERANCE = 25;
const RANDOM_HUE_SPREAD_TOLERANCE = 15;

/**
 * D50 Lab の L* 値から明度3段階（明 / 中 / 暗）を分類する。
 */
export function classifyLightnessTier(l: number): LightnessTier {
  if (l >= 65) {
    return "light";
  }
  if (l >= 45) {
    return "medium";
  }
  return "dark";
}

function buildBaseSlot(baseItem: HarmonySourceItem, tier: LightnessTier): HarmonySlot {
  return {
    direction: "base",
    tier,
    targetLightness: LIGHTNESS_TARGETS[tier],
    candidate: {
      colorId: baseItem.colorId,
      colorValueId: baseItem.colorValueId,
      direction: "base",
      tier,
      isBaseColor: true,
      hueDistance: 0,
      deltaE00: 0,
      lightnessDifference: 0,
      chromaDifference: 0,
    },
  };
}

function pickFromTopPool(
  scored: readonly ScoredCandidate[],
  randomPoolSize: number,
  random: () => number,
  enforceHueSpread: boolean,
): ScoredCandidate | undefined {
  const first = scored[0];
  if (!first) {
    return undefined;
  }
  const poolLimit = Math.max(1, randomPoolSize);
  const eligible =
    enforceHueSpread && first.hueDist !== undefined
      ? scored.filter(
          (entry) =>
            entry.hueDist !== undefined &&
            entry.hueDist <= first.hueDist! + RANDOM_HUE_SPREAD_TOLERANCE,
        )
      : scored;
  const bounded = eligible.slice(0, poolLimit);
  const index = Math.min(bounded.length - 1, Math.floor(random() * bounded.length));
  return bounded[index];
}

function filterByLightnessTier(
  pool: readonly AnalyzedCandidate[],
  tier: LightnessTier,
): readonly AnalyzedCandidate[] {
  const targetL = LIGHTNESS_TARGETS[tier];
  const strictMatches = pool.filter(
    (entry) => classifyLightnessTier(entry.item.calculated.lab.l) === tier,
  );
  if (strictMatches.length > 0) {
    return strictMatches;
  }
  return pool.filter(
    (entry) => Math.abs(entry.item.calculated.lab.l - targetL) <= FALLBACK_LIGHTNESS_TOLERANCE,
  );
}

function toHarmonyCandidate(
  picked: ScoredCandidate,
  direction: HarmonyDirection,
  tier: LightnessTier,
): HarmonyCandidate {
  return {
    colorId: picked.analyzed.item.colorId,
    colorValueId: picked.analyzed.item.colorValueId,
    direction,
    tier,
    isBaseColor: false,
    ...(picked.hueDist !== undefined ? { hueDistance: picked.hueDist } : {}),
    deltaE00: picked.analyzed.deltaE00FromBase,
    lightnessDifference: picked.lightnessDiff,
    chromaDifference: picked.chromaDiff,
  };
}

function selectReliableDirectionGroup(
  direction: HarmonyDirection,
  targetHue: number,
  baseItem: HarmonySourceItem,
  baseTier: LightnessTier,
  baseChroma: number,
  poolWithAnalysis: readonly AnalyzedCandidate[],
  usedColorIds: Set<string>,
  options: {
    candidatePoolSize: number;
    randomPoolSize: number;
    maxHueDistance: number;
    random: () => number;
  },
): HarmonyGroup {
  // 1. 色相差最優先：色相が有効な候補を目標色相との円環距離順で上位プールへ絞る
  const hueRanked = poolWithAnalysis
    .filter(
      (entry) =>
        !usedColorIds.has(entry.item.colorId) &&
        entry.analysis.reliability !== "achromatic" &&
        hueDistance(targetHue, entry.analysis.hue) <= options.maxHueDistance,
    )
    .map((entry) => ({
      entry,
      hueDist: hueDistance(targetHue, entry.analysis.hue),
    }))
    .sort((a, b) => {
      if (a.hueDist !== b.hueDist) {
        return a.hueDist - b.hueDist;
      }
      if (a.entry.deltaE00FromBase !== b.entry.deltaE00FromBase) {
        return a.entry.deltaE00FromBase - b.entry.deltaE00FromBase;
      }
      return a.entry.item.colorId.localeCompare(b.entry.item.colorId);
    })
    .slice(0, Math.max(1, options.candidatePoolSize))
    .map((item) => item.entry);

  const slots: HarmonySlot[] = [];

  for (const tier of LIGHTNESS_TIERS) {
    if (direction === "base" && tier === baseTier) {
      slots.push(buildBaseSlot(baseItem, tier));
      continue;
    }

    const available = hueRanked.filter((entry) => !usedColorIds.has(entry.item.colorId));
    const tierCandidates = filterByLightnessTier(available, tier);

    if (tierCandidates.length === 0) {
      slots.push({
        direction,
        tier,
        targetLightness: LIGHTNESS_TARGETS[tier],
        candidate: null,
        missingReason: "該当する色相・明度帯の収録和色が不足しています",
      });
      continue;
    }

    const targetL = LIGHTNESS_TARGETS[tier];
    const scored: ScoredCandidate[] = tierCandidates
      .map((analyzed) => ({
        analyzed,
        hueDist: hueDistance(targetHue, analyzed.analysis.hue),
        lightnessDiff: Math.abs(analyzed.item.calculated.lab.l - targetL),
        chromaDiff: Math.abs(analyzed.analysis.chroma - baseChroma),
      }))
      .sort((a, b) => {
        const aHue = a.hueDist ?? 0;
        const bHue = b.hueDist ?? 0;
        if (Math.abs(aHue - bHue) > 1e-9) {
          return aHue - bHue;
        }
        if (Math.abs(a.lightnessDiff - b.lightnessDiff) > 1e-9) {
          return a.lightnessDiff - b.lightnessDiff;
        }
        if (Math.abs(a.chromaDiff - b.chromaDiff) > 1e-9) {
          return a.chromaDiff - b.chromaDiff;
        }
        if (Math.abs(a.analyzed.deltaE00FromBase - b.analyzed.deltaE00FromBase) > 1e-9) {
          return a.analyzed.deltaE00FromBase - b.analyzed.deltaE00FromBase;
        }
        return a.analyzed.item.colorId.localeCompare(b.analyzed.item.colorId);
      });

    const picked = pickFromTopPool(scored, options.randomPoolSize, options.random, true);
    if (!picked) {
      slots.push({
        direction,
        tier,
        targetLightness: targetL,
        candidate: null,
        missingReason: "該当する色相・明度帯の収録和色が不足しています",
      });
      continue;
    }

    usedColorIds.add(picked.analyzed.item.colorId);
    slots.push({
      direction,
      tier,
      targetLightness: targetL,
      candidate: toHarmonyCandidate(picked, direction, tier),
    });
  }

  return {
    direction,
    targetHue,
    hueReferenceOnly: false,
    slots,
  };
}

function selectLowChromaOrAchromaticGroup(
  direction: HarmonyDirection,
  baseReliability: "achromatic" | "low-chroma",
  targetHue: number | undefined,
  baseItem: HarmonySourceItem,
  baseTier: LightnessTier,
  baseChroma: number,
  poolWithAnalysis: readonly AnalyzedCandidate[],
  usedColorIds: Set<string>,
  randomPoolSize: number,
  random: () => number,
): HarmonyGroup {
  const isAchromatic = baseReliability === "achromatic";
  const referenceNote = isAchromatic
    ? "基準色が無彩色（C*ab < 5）のため、色相差目標を設けず無彩色・低彩度系の収録和色から明度段階を構成しています。"
    : "基準色が低彩度（5 <= C*ab < 12）のため、色相関係は参考値として明度・彩度・色差の調和を優先しています。";

  const slots: HarmonySlot[] = [];

  for (const tier of LIGHTNESS_TIERS) {
    if (direction === "base" && tier === baseTier) {
      slots.push(buildBaseSlot(baseItem, tier));
      continue;
    }

    const available = poolWithAnalysis.filter((entry) => {
      if (usedColorIds.has(entry.item.colorId)) {
        return false;
      }
      if (isAchromatic) {
        return entry.analysis.reliability !== "reliable";
      }
      return true;
    });

    const tierCandidates = filterByLightnessTier(available, tier);
    const targetL = LIGHTNESS_TARGETS[tier];

    if (tierCandidates.length === 0) {
      slots.push({
        direction,
        tier,
        targetLightness: targetL,
        candidate: null,
        missingReason: isAchromatic
          ? "無彩色・低彩度系の収録和色が不足しています"
          : "該当する明度帯の収録和色が不足しています",
      });
      continue;
    }

    const scored: ScoredCandidate[] = tierCandidates
      .map((analyzed) => ({
        analyzed,
        hueDist:
          targetHue !== undefined && analyzed.analysis.reliability !== "achromatic"
            ? hueDistance(targetHue, analyzed.analysis.hue)
            : undefined,
        lightnessDiff: Math.abs(analyzed.item.calculated.lab.l - targetL),
        chromaDiff: Math.abs(analyzed.analysis.chroma - baseChroma),
      }))
      .sort((a, b) => {
        if (Math.abs(a.lightnessDiff - b.lightnessDiff) > 1e-9) {
          return a.lightnessDiff - b.lightnessDiff;
        }
        if (Math.abs(a.chromaDiff - b.chromaDiff) > 1e-9) {
          return a.chromaDiff - b.chromaDiff;
        }
        if (
          a.hueDist !== undefined &&
          b.hueDist !== undefined &&
          Math.abs(a.hueDist - b.hueDist) > 1e-9
        ) {
          return a.hueDist - b.hueDist;
        }
        if (Math.abs(a.analyzed.deltaE00FromBase - b.analyzed.deltaE00FromBase) > 1e-9) {
          return a.analyzed.deltaE00FromBase - b.analyzed.deltaE00FromBase;
        }
        return a.analyzed.item.colorId.localeCompare(b.analyzed.item.colorId);
      });

    const picked = pickFromTopPool(scored, randomPoolSize, random, false);
    if (!picked) {
      slots.push({
        direction,
        tier,
        targetLightness: targetL,
        candidate: null,
        missingReason: "該当する明度帯の収録和色が不足しています",
      });
      continue;
    }

    usedColorIds.add(picked.analyzed.item.colorId);
    slots.push({
      direction,
      tier,
      targetLightness: targetL,
      candidate: toHarmonyCandidate(picked, direction, tier),
    });
  }

  return {
    direction,
    ...(targetHue !== undefined ? { targetHue } : {}),
    hueReferenceOnly: true,
    referenceNote,
    slots,
  };
}

/**
 * 基準色から 4系統（基準・+120°・-120°・+180°）× 明度3段階（計12枠）の和色配色を選定する。
 * 収録済み和色のみから選び、不足時は人工色を生成せず不足状態として返す。
 */
export function selectHarmony(
  baseItem: HarmonySourceItem,
  pool: readonly HarmonySourceItem[],
  options: HarmonySelectionOptions = {},
): HarmonyResult {
  const seed = options.seed ?? 1;
  const candidatePoolSize = options.candidatePoolSize ?? DEFAULT_CANDIDATE_POOL_SIZE;
  const randomPoolSize = options.randomPoolSize ?? DEFAULT_RANDOM_POOL_SIZE;
  const maxHueDistance = options.maxHueDistance ?? DEFAULT_MAX_HUE_DISTANCE;
  const random = createSeededRandom(seed);

  const baseAnalysis = analyzeHue(baseItem.calculated);
  const baseTier = classifyLightnessTier(baseItem.calculated.lab.l);
  const usedColorIds = new Set<string>([baseItem.colorId]);

  const poolWithAnalysis: AnalyzedCandidate[] = pool.map((item) => ({
    item,
    analysis: analyzeHue(item.calculated),
    deltaE00FromBase: deltaE2000FromLab(baseItem.calculated.lab, item.calculated.lab),
  }));

  const groups: HarmonyGroup[] = [];

  for (const direction of HARMONY_DIRECTIONS) {
    const offset = DIRECTION_OFFSETS[direction];
    if (baseAnalysis.reliability === "reliable") {
      const targetHue = normalizeHue(baseAnalysis.hue + offset);
      groups.push(
        selectReliableDirectionGroup(
          direction,
          targetHue,
          baseItem,
          baseTier,
          baseAnalysis.chroma,
          poolWithAnalysis,
          usedColorIds,
          {
            candidatePoolSize,
            randomPoolSize,
            maxHueDistance,
            random,
          },
        ),
      );
    } else if (baseAnalysis.reliability === "low-chroma") {
      const targetHue = normalizeHue(baseAnalysis.hue + offset);
      groups.push(
        selectLowChromaOrAchromaticGroup(
          direction,
          "low-chroma",
          targetHue,
          baseItem,
          baseTier,
          baseAnalysis.chroma,
          poolWithAnalysis,
          usedColorIds,
          randomPoolSize,
          random,
        ),
      );
    } else {
      groups.push(
        selectLowChromaOrAchromaticGroup(
          direction,
          "achromatic",
          undefined,
          baseItem,
          baseTier,
          baseAnalysis.chroma,
          poolWithAnalysis,
          usedColorIds,
          randomPoolSize,
          random,
        ),
      );
    }
  }

  return {
    baseColorId: baseItem.colorId,
    baseColorValueId: baseItem.colorValueId,
    baseHue: baseAnalysis.hue,
    baseChroma: baseAnalysis.chroma,
    baseReliability: baseAnalysis.reliability,
    seed,
    groups,
  };
}
