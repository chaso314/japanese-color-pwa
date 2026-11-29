import type { ColorRepository, ColorValueWithSource } from "../../data/colorRepository";
import type { JapaneseColor } from "../../data/schemas/colorDataSchema";
import { selectHarmony } from "../../domain/harmony/harmonySelector";
import type {
  HarmonyCandidate,
  HarmonyDirection,
  HarmonyResult,
  HarmonySelectionOptions,
  HarmonySourceItem,
  LightnessTier,
} from "../../domain/harmony/harmonyTypes";

import { createSeededRandom } from "../../utils/prng";

/**
 * 公開済み和色から seed 付き疑似乱数で基準色の colorValueId（preferred）を1件選ぶ。
 */
export function pickRandomBaseColorValueId(
  repo: ColorRepository,
  seed: number,
): string | undefined {
  const entries = repo.getPublishedEntries();
  if (entries.length === 0) {
    return undefined;
  }
  const random = createSeededRandom(seed);
  const index = Math.min(entries.length - 1, Math.floor(random() * entries.length));
  return entries[index]?.preferredValue.value.id;
}

export interface ResolvedHarmonyCandidate {
  candidate: HarmonyCandidate;
  color: JapaneseColor;
  valueWithSource: ColorValueWithSource;
}

export interface ResolvedHarmonySlot {
  direction: HarmonyDirection;
  tier: LightnessTier;
  targetLightness: number;
  resolved: ResolvedHarmonyCandidate | null;
  missingReason?: string;
}

export interface ResolvedHarmonyGroup {
  direction: HarmonyDirection;
  targetHue?: number;
  hueReferenceOnly: boolean;
  referenceNote?: string;
  slots: readonly ResolvedHarmonySlot[];
}

export interface ResolvedHarmonyResult {
  raw: HarmonyResult;
  baseColor: JapaneseColor;
  baseValue: ColorValueWithSource;
  groups: readonly ResolvedHarmonyGroup[];
}

/**
 * 指定された colorValueId（preferred / alternative どちらでも可）を基準に、
 * 収録済み和色のみから 4系統×3明度 の配色提案を生成する。
 */
export function generateHarmonyPalette(
  repo: ColorRepository,
  baseColorValueId: string,
  options: HarmonySelectionOptions = {},
): ResolvedHarmonyResult | undefined {
  const baseValue = repo.getColorValueById(baseColorValueId);
  if (!baseValue) {
    return undefined;
  }
  const baseColor = repo.getColorById(baseValue.value.colorId);
  if (!baseColor || baseColor.status !== "published") {
    return undefined;
  }

  const baseItem: HarmonySourceItem = {
    colorId: baseColor.id,
    colorValueId: baseValue.value.id,
    calculated: baseValue.calculated,
  };

  const pool: HarmonySourceItem[] = repo.getPublishedEntries().map((entry) => ({
    colorId: entry.color.id,
    colorValueId: entry.preferredValue.value.id,
    calculated: entry.preferredValue.calculated,
  }));

  const raw = selectHarmony(baseItem, pool, options);

  const groups: ResolvedHarmonyGroup[] = raw.groups.map((group) => {
    const slots: ResolvedHarmonySlot[] = group.slots.map((slot) => {
      if (!slot.candidate) {
        return {
          direction: slot.direction,
          tier: slot.tier,
          targetLightness: slot.targetLightness,
          resolved: null,
          ...(slot.missingReason !== undefined ? { missingReason: slot.missingReason } : {}),
        };
      }
      const slotColor = repo.getColorById(slot.candidate.colorId);
      const slotValue = repo.getColorValueById(slot.candidate.colorValueId);
      if (!slotColor || !slotValue) {
        return {
          direction: slot.direction,
          tier: slot.tier,
          targetLightness: slot.targetLightness,
          resolved: null,
          missingReason: "候補データの参照に失敗しました",
        };
      }
      return {
        direction: slot.direction,
        tier: slot.tier,
        targetLightness: slot.targetLightness,
        resolved: {
          candidate: slot.candidate,
          color: slotColor,
          valueWithSource: slotValue,
        },
      };
    });

    return {
      direction: group.direction,
      ...(group.targetHue !== undefined ? { targetHue: group.targetHue } : {}),
      hueReferenceOnly: group.hueReferenceOnly,
      ...(group.referenceNote !== undefined ? { referenceNote: group.referenceNote } : {}),
      slots,
    };
  });

  return {
    raw,
    baseColor,
    baseValue,
    groups,
  };
}
