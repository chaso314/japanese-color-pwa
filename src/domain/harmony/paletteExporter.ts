import { calculateColor } from "../color/colorConverter";
import { formatHex, formatHsv, formatRgb } from "../color/colorFormatter";
import type { HarmonyDirection, LightnessTier } from "./harmonyTypes";

export type PaletteExportFormat = "css" | "json" | "csv";

export interface ExportablePaletteSlot {
  readonly direction: HarmonyDirection;
  readonly tier: LightnessTier;
  readonly colorId: string | null;
  readonly colorValueId: string | null;
  readonly name: string | null;
  readonly romanizedName?: string;
  readonly englishName?: string;
  readonly hex: string | null;
  readonly isBaseColor: boolean;
}

export interface ExportablePalette {
  readonly name: string;
  readonly baseColorName: string;
  readonly baseHex: string;
  readonly seed: number;
  readonly slots: readonly ExportablePaletteSlot[];
}

export interface PaletteJsonSlotRecord {
  readonly direction: HarmonyDirection;
  readonly tier: LightnessTier;
  readonly colorId: string | null;
  readonly colorValueId: string | null;
  readonly name: string | null;
  readonly romanizedName: string | null;
  readonly englishName: string | null;
  readonly hex: string | null;
  readonly rgb: string | null;
  readonly hsv: string | null;
  readonly isBaseColor: boolean;
}

export interface PaletteJsonExportPayload {
  readonly name: string;
  readonly baseColorName: string;
  readonly baseHex: string;
  readonly seed: number;
  readonly slots: readonly PaletteJsonSlotRecord[];
}

export interface HarmonyGroupLike {
  readonly slots: readonly {
    readonly direction: HarmonyDirection;
    readonly tier: LightnessTier;
    readonly resolved: {
      readonly candidate: { readonly isBaseColor: boolean };
      readonly color: {
        readonly id: string;
        readonly name: string;
        readonly romanizedName?: string;
        readonly englishName?: string;
      };
      readonly valueWithSource: {
        readonly value: { readonly id: string };
        readonly calculated: { readonly hex: string };
      };
    } | null;
  }[];
}

export interface ResolvedHarmonyLike {
  readonly raw: { readonly seed: number };
  readonly baseColor: { readonly name: string };
  readonly baseValue: { readonly calculated: { readonly hex: string } };
  readonly groups: readonly HarmonyGroupLike[];
}

export interface SavedPaletteLike {
  readonly name: string;
  readonly baseName: string;
  readonly baseHex: string;
  readonly seed: number;
  readonly slots: readonly {
    readonly direction: HarmonyDirection;
    readonly tier: LightnessTier;
    readonly colorId: string | null;
    readonly colorValueId: string | null;
    readonly name: string | null;
    readonly romanizedName?: string;
    readonly englishName?: string;
    readonly hex: string | null;
    readonly isBaseColor: boolean;
  }[];
}

/**
 * 配色提案画面の解決済み結果をエクスポート用データへ変換する。
 */
export function fromResolvedHarmonyResult(
  result: ResolvedHarmonyLike,
  paletteName?: string,
): ExportablePalette {
  const trimmedName = paletteName?.trim() ?? "";
  const resolvedName = trimmedName.length > 0 ? trimmedName : result.baseColor.name;

  const slots: ExportablePaletteSlot[] = result.groups.flatMap((group) =>
    group.slots.map((slot): ExportablePaletteSlot => {
      if (!slot.resolved) {
        return {
          direction: slot.direction,
          tier: slot.tier,
          colorId: null,
          colorValueId: null,
          name: null,
          hex: null,
          isBaseColor: false,
        };
      }
      const { color, valueWithSource, candidate } = slot.resolved;
      return {
        direction: slot.direction,
        tier: slot.tier,
        colorId: color.id,
        colorValueId: valueWithSource.value.id,
        name: color.name,
        ...(color.romanizedName !== undefined ? { romanizedName: color.romanizedName } : {}),
        ...(color.englishName !== undefined ? { englishName: color.englishName } : {}),
        hex: valueWithSource.calculated.hex,
        isBaseColor: candidate.isBaseColor,
      };
    }),
  );

  return {
    name: resolvedName,
    baseColorName: result.baseColor.name,
    baseHex: result.baseValue.calculated.hex,
    seed: result.raw.seed,
    slots,
  };
}

/**
 * IndexedDB 保存済み配色セットをエクスポート用データへ変換する。
 */
export function fromResolvedSavedPalette(palette: SavedPaletteLike): ExportablePalette {
  return {
    name: palette.name,
    baseColorName: palette.baseName,
    baseHex: palette.baseHex,
    seed: palette.seed,
    slots: palette.slots.map((slot) => ({
      direction: slot.direction,
      tier: slot.tier,
      colorId: slot.colorId,
      colorValueId: slot.colorValueId,
      name: slot.name,
      ...(slot.romanizedName !== undefined ? { romanizedName: slot.romanizedName } : {}),
      ...(slot.englishName !== undefined ? { englishName: slot.englishName } : {}),
      hex: slot.hex,
      isBaseColor: slot.isBaseColor,
    })),
  };
}

function sanitizeCssCommentText(value: string): string {
  return value.replace(/\*\//g, "* /").replace(/[\r\n]+/g, " ");
}

/**
 * CSS カスタムプロパティ（:root ブロック）形式で配色を整形する。
 * 候補不足スロットは架空色を生成せずコメントとして出力する。
 */
export function formatPaletteAsCss(palette: ExportablePalette): string {
  const safeName = sanitizeCssCommentText(palette.name);
  const safeBaseName = sanitizeCssCommentText(palette.baseColorName);
  const baseHex = formatHex(palette.baseHex);

  const lines: string[] = [
    `/* Palette: ${safeName} (base: ${safeBaseName} ${baseHex}, seed: ${palette.seed}) */`,
    ":root {",
  ];

  for (const slot of palette.slots) {
    const varName = `--wasoku-${slot.direction}-${slot.tier}`;
    if (!slot.hex) {
      lines.push(`  /* ${varName}: missing */`);
      continue;
    }
    const normalizedHex = formatHex(slot.hex);
    const labelParts = [slot.name, slot.romanizedName].filter(
      (part): part is string => typeof part === "string" && part.length > 0,
    );
    const comment =
      labelParts.length > 0 ? ` /* ${sanitizeCssCommentText(labelParts.join(" / "))} */` : "";
    lines.push(`  ${varName}: ${normalizedHex};${comment}`);
  }

  lines.push("}");
  return lines.join("\n");
}

function toJsonSlotRecord(slot: ExportablePaletteSlot): PaletteJsonSlotRecord {
  if (!slot.hex) {
    return {
      direction: slot.direction,
      tier: slot.tier,
      colorId: slot.colorId,
      colorValueId: slot.colorValueId,
      name: slot.name,
      romanizedName: slot.romanizedName ?? null,
      englishName: slot.englishName ?? null,
      hex: null,
      rgb: null,
      hsv: null,
      isBaseColor: slot.isBaseColor,
    };
  }
  const calculated = calculateColor(slot.hex);
  return {
    direction: slot.direction,
    tier: slot.tier,
    colorId: slot.colorId,
    colorValueId: slot.colorValueId,
    name: slot.name,
    romanizedName: slot.romanizedName ?? null,
    englishName: slot.englishName ?? null,
    hex: formatHex(calculated.hex),
    rgb: formatRgb(calculated.rgb),
    hsv: formatHsv(calculated.hsv),
    isBaseColor: slot.isBaseColor,
  };
}

/**
 * UI 表示・コピーと同一フォーマッタを用いた JSON 形式で配色を整形する。
 */
export function formatPaletteAsJson(palette: ExportablePalette): string {
  const payload: PaletteJsonExportPayload = {
    name: palette.name,
    baseColorName: palette.baseColorName,
    baseHex: formatHex(palette.baseHex),
    seed: palette.seed,
    slots: palette.slots.map(toJsonSlotRecord),
  };
  return JSON.stringify(payload, null, 2);
}

function escapeCsvCell(raw: string): string {
  if (/[",\r\n]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

/**
 * RFC 4180 準拠の CSV 形式で配色を整形する。
 */
export function formatPaletteAsCsv(palette: ExportablePalette): string {
  const header = [
    "direction",
    "tier",
    "color_id",
    "color_value_id",
    "name",
    "romanized_name",
    "english_name",
    "hex",
    "rgb",
    "hsv",
    "is_base",
  ].join(",");

  const rows = palette.slots.map((slot) => {
    const record = toJsonSlotRecord(slot);
    return [
      record.direction,
      record.tier,
      record.colorId ?? "",
      record.colorValueId ?? "",
      record.name ?? "",
      record.romanizedName ?? "",
      record.englishName ?? "",
      record.hex ?? "",
      record.rgb ?? "",
      record.hsv ?? "",
      String(record.isBaseColor),
    ]
      .map(escapeCsvCell)
      .join(",");
  });

  return [header, ...rows].join("\n");
}

/**
 * 指定形式で配色セットを一括コピー用文字列へ整形する。
 */
export function formatPaletteExport(
  palette: ExportablePalette,
  format: PaletteExportFormat,
): string {
  switch (format) {
    case "css":
      return formatPaletteAsCss(palette);
    case "json":
      return formatPaletteAsJson(palette);
    case "csv":
      return formatPaletteAsCsv(palette);
  }
}
