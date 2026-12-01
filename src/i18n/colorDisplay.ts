import type { ColorSource, ColorValue, JapaneseColor } from "../data/schemas/colorDataSchema";
import type { Locale } from "./localeTypes";

export type ColorNameInput = Pick<JapaneseColor, "name" | "romanizedName">;
export type ColorSecondaryInput = Pick<JapaneseColor, "reading" | "englishName">;
export type ColorDescriptionInput = Pick<JapaneseColor, "description" | "englishDescription">;
export type ColorOriginInput = Pick<JapaneseColor, "origin" | "englishOrigin">;
export type SourceTitleInput = Pick<ColorSource, "title" | "englishTitle">;
export type SourceAuthorPublisherInput = Pick<
  ColorSource,
  "author" | "publisher" | "englishAuthor" | "englishPublisher"
>;
export type SourceLicenseTermsInput = Pick<
  ColorSource,
  "license" | "usageTerms" | "englishLicense" | "englishUsageTerms"
>;
export type ValueConversionNoteInput = Pick<ColorValue, "conversionNote" | "englishConversionNote">;
export type ValueNotesInput = Pick<ColorValue, "notes" | "englishNotes">;

export const TAG_EN_MAP: Readonly<Record<string, string>> = {
  赤: "Red",
  橙: "Orange",
  黄: "Yellow",
  黄緑: "Yellow-Green",
  緑: "Green",
  青緑: "Blue-Green",
  青: "Blue",
  紫: "Purple",
  茶: "Brown",
  白: "White",
  灰: "Gray",
  黒: "Black",
  伝統色: "Traditional color",
  日本の色一覧: "List of Japanese colors",
  JIS慣用色名: "JIS conventional color",
  和色記事: "Japanese color article",
  Wikidata: "Wikidata",
  植物: "Plants",
  国鉄色: "JNR railway color",
  近現代の和色: "Modern Japanese color",
  染色: "Dyeing",
  襲色目: "Kasane-no-Irome",
  無彩色: "Achromatic",
  顔料: "Pigment",
  ピンク: "Pink",
  慣用色: "Common color",
  鳥: "Birds",
  "鉱物・宝石": "Minerals & Gems",
  桜: "Cherry blossom",
  建築: "Architecture",
  禁色: "Forbidden color (Kinjiki)",
  陶磁器: "Ceramics",
  空: "Sky",
  金属: "Metal",
  動物: "Animals",
};

/**
 * 言語設定に応じたタグ表示名を返す（日本語時は元のタグそのまま）。
 */
export function formatTagLabel(tag: string, locale: Locale): string {
  if (locale === "ja") {
    return tag;
  }
  return TAG_EN_MAP[tag] ?? tag;
}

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

/**
 * 言語設定に応じた和色由来の説明文を返す。英語由来がない場合は日本語へフォールバックする。
 */
export function getColorOrigin(color: ColorOriginInput, locale: Locale): string | undefined {
  if (locale === "ja") {
    return color.origin;
  }
  return color.englishOrigin ?? color.origin;
}

/**
 * 言語設定に応じた出典タイトルを返す。
 */
export function getSourceTitle(source: SourceTitleInput, locale: Locale): string {
  if (locale === "ja") {
    return source.title;
  }
  return source.englishTitle ?? source.title;
}

/**
 * 言語設定に応じた出典著者・発行元テキストを返す。
 */
export function getSourceAuthorPublisher(
  source: SourceAuthorPublisherInput,
  locale: Locale,
): string | undefined {
  const parts =
    locale === "ja"
      ? [source.author, source.publisher]
      : [source.englishAuthor ?? source.author, source.englishPublisher ?? source.publisher];
  const joined = parts.filter((part): part is string => Boolean(part && part.trim())).join(" / ");
  return joined.length > 0 ? joined : undefined;
}

/**
 * 言語設定に応じた出典ライセンス・利用条件テキストを返す。
 */
export function getSourceLicenseTerms(
  source: SourceLicenseTermsInput,
  locale: Locale,
): string | undefined {
  const parts =
    locale === "ja"
      ? [source.license, source.usageTerms]
      : [source.englishLicense ?? source.license, source.englishUsageTerms ?? source.usageTerms];
  const joined = parts.filter((part): part is string => Boolean(part && part.trim())).join(" — ");
  return joined.length > 0 ? joined : undefined;
}

/**
 * 言語設定に応じた変換注記を返す。
 */
export function formatValueConversionNote(
  value: ValueConversionNoteInput,
  locale: Locale,
): string | undefined {
  if (locale === "ja") {
    return value.conversionNote;
  }
  if (value.englishConversionNote) {
    return value.englishConversionNote;
  }
  const raw = value.conversionNote;
  if (!raw) {
    return undefined;
  }
  if (raw === "JIS Z 8102 マンセル値からの sRGB 参考換算値") {
    return "Reference sRGB conversion from JIS Z 8102 Munsell notation";
  }
  if (raw.includes("（sRGB色域外クリップ）")) {
    return raw.replace("（sRGB色域外クリップ）", " (clipped to sRGB gamut)");
  }
  return raw;
}

/**
 * 言語設定に応じた色値備考テキストを返す。
 */
export function formatValueNotes(value: ValueNotesInput, locale: Locale): string | undefined {
  if (locale === "ja") {
    return value.notes;
  }
  if (value.englishNotes) {
    return value.englishNotes;
  }
  const raw = value.notes;
  if (!raw) {
    return undefined;
  }
  if (raw === "Wikipedia『日本の色の一覧』掲載の参考HEX値") {
    return "Reference HEX value from Japanese Wikipedia's List of Colors";
  }
  if (raw === "Wikipedia英語版『Traditional colors of Japan』掲載の参考HEX値") {
    return "Reference HEX value from English Wikipedia's Traditional colors of Japan";
  }
  if (raw === "JIS Z 8102 記載のマンセル記号に対する測色標準テーブル独自換算値") {
    return "Converted via standard colorimetric tables (OSA 1943 / ASTM D1535) from JIS Z 8102 Munsell notation";
  }
  if (/^大前\(1988\)『かさねの色目』第1表「.+」掲載マンセル値からの独自換算$/.test(raw)) {
    return 'Converted via OSA 1943 / ASTM D1535 from Munsell notation in Ohmae (1988), "Kasane-no-Irome" Table 1';
  }
  const wdMatch = raw.match(/^Wikidata (Q\d+)（(.+)、CC0 1\.0）掲載値$/);
  if (wdMatch) {
    const qid = wdMatch[1]!;
    const inner = wdMatch[2]!;
    if (inner.includes(" / ")) {
      const enPart = inner.split(" / ").slice(1).join(" / ").trim();
      return `Wikidata entity ${qid} (${enPart}, CC0 1.0)`;
    }
    return `Wikidata entity ${qid} (CC0 1.0)`;
  }
  if (/^Wikipedia日本語版個別記事『.+』掲載の参考HEX値$/.test(raw)) {
    return "Reference HEX value from an individual Japanese Wikipedia color article";
  }
  if (raw === "別資料掲載の参考HEX値") {
    return "Reference HEX value from secondary color documentation";
  }
  if (raw === "Web慣用・別解の参考HEX値") {
    return "Alternative web-conventional reference HEX value";
  }
  if (raw === "JIS Z 8102 非採録のため伝統色参考値を使用") {
    return "Not listed in JIS Z 8102; uses traditional color reference value";
  }
  if (raw === "Web慣用・伝統色参考HEX値") {
    return "Web-conventional & traditional color reference HEX value";
  }
  if (raw === "JIS Z 8102 非採録の慣用色名参考HEX値") {
    return "Reference HEX value for a conventional color outside JIS Z 8102";
  }
  return raw;
}
