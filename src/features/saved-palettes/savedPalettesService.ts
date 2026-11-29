import type { ColorRepository } from "../../data/colorRepository";
import type { HarmonyDirection, LightnessTier } from "../../domain/harmony/harmonyTypes";
import type { SavedPaletteRecord, SavedPaletteSlotRecord } from "../../storage/database";
import type { PalettesRepository } from "../../storage/palettesRepository";
import type { ResolvedHarmonyResult } from "../harmony/harmonyService";

export interface ResolvedSavedPaletteSlot {
  direction: HarmonyDirection;
  tier: LightnessTier;
  colorId: string | null;
  colorValueId: string | null;
  name: string | null;
  romanizedName?: string;
  englishName?: string;
  hex: string | null;
  isBaseColor: boolean;
  isDeprecated: boolean;
  missingReason?: string;
}

export interface ResolvedSavedPalette {
  id: string;
  name: string;
  baseColorId: string;
  baseColorValueId: string;
  baseName: string;
  baseRomanizedName?: string;
  baseEnglishName?: string;
  baseHex: string;
  baseIsDeprecated: boolean;
  seed: number;
  slots: readonly ResolvedSavedPaletteSlot[];
  createdAt: string;
}

export interface SavedPalettesService {
  listPalettes(): Promise<readonly ResolvedSavedPalette[]>;
  saveHarmonyPalette(result: ResolvedHarmonyResult, name?: string): Promise<ResolvedSavedPalette>;
  removePalette(id: string): Promise<void>;
}

function generatePaletteId(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return `palette-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`;
}

function resolvePaletteRecord(
  colorRepo: ColorRepository,
  record: SavedPaletteRecord,
): ResolvedSavedPalette {
  const baseValue = colorRepo.getColorValueById(record.baseColorValueId);
  const baseColor = colorRepo.getColorById(record.baseColorId);
  const baseActive =
    baseValue !== undefined && baseColor !== undefined && baseColor.status === "published";

  const slots: ResolvedSavedPaletteSlot[] = record.slots.map((slot) => {
    if (!slot.colorId || !slot.colorValueId) {
      return {
        direction: slot.direction,
        tier: slot.tier,
        colorId: null,
        colorValueId: null,
        name: null,
        hex: null,
        isBaseColor: slot.isBaseColor,
        isDeprecated: false,
        ...(slot.missingReason !== undefined ? { missingReason: slot.missingReason } : {}),
      };
    }

    const currentValue = colorRepo.getColorValueById(slot.colorValueId);
    const currentColor = colorRepo.getColorById(slot.colorId);
    const slotActive =
      currentValue !== undefined &&
      currentColor !== undefined &&
      currentColor.status === "published";

    if (slotActive) {
      return {
        direction: slot.direction,
        tier: slot.tier,
        colorId: slot.colorId,
        colorValueId: slot.colorValueId,
        name: currentColor.name,
        ...(currentColor.romanizedName !== undefined
          ? { romanizedName: currentColor.romanizedName }
          : {}),
        ...(currentColor.englishName !== undefined
          ? { englishName: currentColor.englishName }
          : {}),
        hex: currentValue.calculated.hex,
        isBaseColor: slot.isBaseColor,
        isDeprecated: false,
      };
    }

    return {
      direction: slot.direction,
      tier: slot.tier,
      colorId: slot.colorId,
      colorValueId: slot.colorValueId,
      name: slot.nameSnapshot,
      hex: slot.hexSnapshot,
      isBaseColor: slot.isBaseColor,
      isDeprecated: true,
    };
  });

  return {
    id: record.id,
    name: record.name,
    baseColorId: record.baseColorId,
    baseColorValueId: record.baseColorValueId,
    baseName: baseActive ? baseColor.name : record.baseNameSnapshot,
    ...(baseActive && baseColor.romanizedName !== undefined
      ? { baseRomanizedName: baseColor.romanizedName }
      : {}),
    ...(baseActive && baseColor.englishName !== undefined
      ? { baseEnglishName: baseColor.englishName }
      : {}),
    baseHex: baseActive ? baseValue.calculated.hex : record.baseHexSnapshot,
    baseIsDeprecated: !baseActive,
    seed: record.seed,
    slots,
    createdAt: record.createdAt,
  };
}

/**
 * 配色セットの保存・一覧取得・削除を提供する。
 */
export function createSavedPalettesService(
  colorRepo: ColorRepository,
  palettesRepo: PalettesRepository,
): SavedPalettesService {
  return {
    async listPalettes(): Promise<readonly ResolvedSavedPalette[]> {
      const records = await palettesRepo.list();
      return records.map((record) => resolvePaletteRecord(colorRepo, record));
    },

    async saveHarmonyPalette(
      result: ResolvedHarmonyResult,
      name?: string,
    ): Promise<ResolvedSavedPalette> {
      const trimmedName = name?.trim() ?? "";
      const resolvedName = trimmedName.length > 0 ? trimmedName : `${result.baseColor.name}の配色`;

      const slots: SavedPaletteSlotRecord[] = result.groups.flatMap((group) =>
        group.slots.map((slot): SavedPaletteSlotRecord => {
          if (!slot.resolved) {
            return {
              direction: slot.direction,
              tier: slot.tier,
              colorId: null,
              colorValueId: null,
              nameSnapshot: null,
              hexSnapshot: null,
              isBaseColor: false,
              ...(slot.missingReason !== undefined ? { missingReason: slot.missingReason } : {}),
            };
          }
          return {
            direction: slot.direction,
            tier: slot.tier,
            colorId: slot.resolved.color.id,
            colorValueId: slot.resolved.valueWithSource.value.id,
            nameSnapshot: slot.resolved.color.name,
            hexSnapshot: slot.resolved.valueWithSource.calculated.hex,
            isBaseColor: slot.resolved.candidate.isBaseColor,
          };
        }),
      );

      const record: SavedPaletteRecord = {
        id: generatePaletteId(),
        name: resolvedName,
        baseColorId: result.baseColor.id,
        baseColorValueId: result.baseValue.value.id,
        baseNameSnapshot: result.baseColor.name,
        baseHexSnapshot: result.baseValue.calculated.hex,
        seed: result.raw.seed,
        slots,
        createdAt: new Date().toISOString(),
      };

      await palettesRepo.save(record);
      return resolvePaletteRecord(colorRepo, record);
    },

    removePalette: (id) => palettesRepo.remove(id),
  };
}
