import type { ColorEntry, ColorRepository, ColorValueWithSource } from "../../data/colorRepository";
import { deltaE2000FromLab } from "../../domain/color/colorDifference";
import type { Lab } from "../../domain/color/colorTypes";

export interface DictionaryDetail {
  entry: ColorEntry;
  selectedValue: ColorValueWithSource;
}

export interface NearestColorEntry {
  entry: ColorEntry;
  deltaE00: number;
}

export interface NearestColorOptions {
  excludeColorId?: string;
  limit?: number;
}

/**
 * 指定 colorId の辞典詳細と、選択された色値（既定は preferred、?valueId 指定時は該当出典値）を返す。
 */
export function getDictionaryDetail(
  repo: ColorRepository,
  colorId: string,
  colorValueId?: string,
): DictionaryDetail | undefined {
  const entry = repo.getPublishedEntries().find((item) => item.color.id === colorId);
  if (!entry) {
    return undefined;
  }

  const matchedValue = colorValueId
    ? entry.allValues.find((valueItem) => valueItem.value.id === colorValueId)
    : undefined;

  return {
    entry,
    selectedValue: matchedValue ?? entry.preferredValue,
  };
}

/**
 * 基準 Lab（D50）に対し CIEDE2000 が近い公開和色を昇順で返す。
 */
export function findNearestColors(
  repo: ColorRepository,
  target: Lab,
  options: NearestColorOptions = {},
): readonly NearestColorEntry[] {
  const limit = options.limit ?? 6;
  const excludeColorId = options.excludeColorId;

  const scored: NearestColorEntry[] = [];
  for (const entry of repo.getPublishedEntries()) {
    if (excludeColorId && entry.color.id === excludeColorId) {
      continue;
    }
    const deltaE00 = deltaE2000FromLab(target, entry.preferredValue.calculated.lab);
    scored.push({ entry, deltaE00 });
  }

  scored.sort((a, b) => a.deltaE00 - b.deltaE00);
  return scored.slice(0, Math.max(0, limit));
}
