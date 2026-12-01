import type { ColorEntry, ColorRepository } from "../../data/colorRepository";
import type { ColorCategory } from "../../data/schemas/colorDataSchema";
import { formatTagLabel } from "../../i18n/colorDisplay";
import { shuffleWithSeed } from "../../utils/prng";

export const COLOR_FAMILY_KEYWORDS = [
  "赤",
  "橙",
  "黄",
  "黄緑",
  "緑",
  "青緑",
  "青",
  "紫",
  "茶",
  "白",
  "灰",
  "黒",
] as const;

export type ColorFamilyKeyword = (typeof COLOR_FAMILY_KEYWORDS)[number];

export interface SearchFilter {
  query?: string;
  family?: ColorFamilyKeyword | "all";
  category?: ColorCategory | "all";
  randomSeed?: number;
}

/**
 * カタカナをひらがなに統一し、全角英数・大文字小文字を正規化する。
 */
export function normalizeSearchText(input: string): string {
  const normalized = input.normalize("NFKC").toLowerCase().trim();
  return normalized.replace(/[\u30a1-\u30f6]/g, (char) =>
    String.fromCharCode(char.charCodeAt(0) - 0x60),
  );
}

function entryMatchesToken(entry: ColorEntry, normalizedToken: string): boolean {
  if (normalizedToken.startsWith("#")) {
    return entry.allValues.some((cv) => cv.value.hex.toLowerCase().includes(normalizedToken));
  }

  const candidates = [
    entry.color.name,
    entry.color.reading ?? "",
    entry.color.romanizedName ?? "",
    entry.color.englishName ?? "",
    ...entry.color.tags,
    ...entry.color.tags.map((tag) => formatTagLabel(tag, "en")),
  ];

  return candidates.some((candidate) => normalizeSearchText(candidate).includes(normalizedToken));
}

/**
 * 公開済み和色エントリをキーワード（色名・読み・ローマ字・タグ・#HEX）・色系統・カテゴリで検索し、
 * 必要に応じて seed 付きランダム順に並び替える。
 */
export function searchColors(
  repo: ColorRepository,
  filter: SearchFilter = {},
): readonly ColorEntry[] {
  const category = filter.category ?? "all";
  const family = filter.family ?? "all";
  const tokens = (filter.query ?? "")
    .normalize("NFKC")
    .trim()
    .split(/\s+/)
    .filter((token) => token.length > 0)
    .map(normalizeSearchText);

  const filtered = repo.getPublishedEntries().filter((entry) => {
    if (category !== "all" && entry.color.category !== category) {
      return false;
    }
    if (family !== "all" && !entry.color.tags.includes(family)) {
      return false;
    }
    for (const token of tokens) {
      if (!entryMatchesToken(entry, token)) {
        return false;
      }
    }
    return true;
  });

  if (filter.randomSeed !== undefined) {
    return shuffleWithSeed(filtered, filter.randomSeed);
  }

  return filtered;
}
