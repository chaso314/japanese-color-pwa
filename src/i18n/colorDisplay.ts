import type { JapaneseColor } from "../data/schemas/colorDataSchema";
import type { Locale } from "./localeTypes";

export type ColorNameInput = Pick<JapaneseColor, "name" | "romanizedName">;
export type ColorSecondaryInput = Pick<JapaneseColor, "reading" | "englishName">;
export type ColorDescriptionInput = Pick<JapaneseColor, "description" | "englishDescription">;

/**
 * ローマ字和色名の先頭文字を大文字化する（例: "sakurairo" -> "Sakurairo"）。
 */
export function capitalizeRomanized(romanizedName?: string): string | undefined {
  if (!romanizedName) {
    return undefined;
  }
  const trimmed = romanizedName.trim();
  if (trimmed.length === 0) {
    return undefined;
  }
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

/**
 * 言語設定に応じた和色の主表記を返す。
 * - "ja": 元の和色名（例: "桜色"）をそのまま返す。
 * - "en": "Sakurairo (桜色)"（ローマ字がない場合は和色名）を返す。
 */
export function formatColorPrimaryName(color: ColorNameInput, locale: Locale): string {
  if (locale === "ja") {
    return color.name;
  }
  const capitalized = capitalizeRomanized(color.romanizedName);
  return capitalized ? `${capitalized} (${color.name})` : color.name;
}

/**
 * 言語設定に応じた和色の副表記（日本語時は読み仮名、英語時は英語訳名）を返す。
 */
export function formatColorSecondaryName(
  color: ColorSecondaryInput,
  locale: Locale,
): string | undefined {
  if (locale === "ja") {
    return color.reading;
  }
  return color.englishName;
}

/**
 * 言語設定に応じた和色解説文を返す。英語解説がない場合は日本語解説にフォールバックする。
 */
export function getColorDescription(
  color: ColorDescriptionInput,
  locale: Locale,
): string | undefined {
  if (locale === "ja") {
    return color.description;
  }
  return color.englishDescription ?? color.description;
}
