import { z } from "zod";
import { NormalizedHexSchema } from "../data/schemas/colorDataSchema";
import type { FavoriteRecord, SavedPaletteRecord, SavedPaletteSlotRecord } from "./database";
import type { FavoritesRepository } from "./favoritesRepository";
import type { PalettesRepository } from "./palettesRepository";

export const BACKUP_APP_ID = "japanese-color-pwa";
export const BACKUP_SCHEMA_VERSION = 1;

const DirectionSchema = z.enum(["base", "plus120", "minus120", "complement"]);
const TierSchema = z.enum(["light", "medium", "dark"]);

const FavoriteBackupSchema = z.object({
  colorValueId: z.string().min(1),
  colorId: z.string().min(1),
  nameSnapshot: z.string().min(1),
  hexSnapshot: NormalizedHexSchema,
  createdAt: z.string().min(1),
});

const SavedPaletteSlotBackupSchema = z.object({
  direction: DirectionSchema,
  tier: TierSchema,
  colorId: z.string().min(1).nullable(),
  colorValueId: z.string().min(1).nullable(),
  nameSnapshot: z.string().min(1).nullable(),
  hexSnapshot: NormalizedHexSchema.nullable(),
  isBaseColor: z.boolean(),
  missingReason: z.string().min(1).exactOptional(),
});

const SavedPaletteBackupSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  baseColorId: z.string().min(1),
  baseColorValueId: z.string().min(1),
  baseNameSnapshot: z.string().min(1),
  baseHexSnapshot: NormalizedHexSchema,
  seed: z.number().int().min(0),
  slots: z.array(SavedPaletteSlotBackupSchema).max(12),
  createdAt: z.string().min(1),
});

export const StorageBackupSchema = z.object({
  app: z.literal(BACKUP_APP_ID),
  schemaVersion: z.literal(BACKUP_SCHEMA_VERSION),
  exportedAt: z.string().min(1),
  favorites: z.array(FavoriteBackupSchema),
  savedPalettes: z.array(SavedPaletteBackupSchema),
});

export type StorageBackupPayload = z.infer<typeof StorageBackupSchema>;

export interface StorageBackupImportResult {
  readonly importedFavorites: number;
  readonly updatedFavorites: number;
  readonly importedPalettes: number;
  readonly updatedPalettes: number;
}

export interface StorageBackupService {
  exportBackup(): Promise<StorageBackupPayload>;
  exportBackupJson(): Promise<string>;
  importBackupJson(rawJson: string): Promise<StorageBackupImportResult>;
}

function toFavoriteRecord(raw: z.infer<typeof FavoriteBackupSchema>): FavoriteRecord {
  return {
    colorValueId: raw.colorValueId,
    colorId: raw.colorId,
    nameSnapshot: raw.nameSnapshot,
    hexSnapshot: raw.hexSnapshot,
    createdAt: raw.createdAt,
  };
}

function toSavedPaletteSlotRecord(
  slot: z.infer<typeof SavedPaletteSlotBackupSchema>,
): SavedPaletteSlotRecord {
  return {
    direction: slot.direction,
    tier: slot.tier,
    colorId: slot.colorId,
    colorValueId: slot.colorValueId,
    nameSnapshot: slot.nameSnapshot,
    hexSnapshot: slot.hexSnapshot,
    isBaseColor: slot.isBaseColor,
    ...(slot.missingReason !== undefined ? { missingReason: slot.missingReason } : {}),
  };
}

function toSavedPaletteRecord(raw: z.infer<typeof SavedPaletteBackupSchema>): SavedPaletteRecord {
  return {
    id: raw.id,
    name: raw.name,
    baseColorId: raw.baseColorId,
    baseColorValueId: raw.baseColorValueId,
    baseNameSnapshot: raw.baseNameSnapshot,
    baseHexSnapshot: raw.baseHexSnapshot,
    seed: raw.seed,
    slots: raw.slots.map(toSavedPaletteSlotRecord),
    createdAt: raw.createdAt,
  };
}

/**
 * お気に入り・保存配色（IndexedDB）の JSON バックアップ書き出し・検証付き非破壊マージ読み込みを提供する。
 */
export function createStorageBackupService(
  favoritesRepo: FavoritesRepository,
  palettesRepo: PalettesRepository,
): StorageBackupService {
  return {
    async exportBackup(): Promise<StorageBackupPayload> {
      const [favorites, savedPalettes] = await Promise.all([
        favoritesRepo.list(),
        palettesRepo.list(),
      ]);
      return {
        app: BACKUP_APP_ID,
        schemaVersion: BACKUP_SCHEMA_VERSION,
        exportedAt: new Date().toISOString(),
        favorites: favorites.map((item) => ({
          colorValueId: item.colorValueId,
          colorId: item.colorId,
          nameSnapshot: item.nameSnapshot,
          hexSnapshot: item.hexSnapshot,
          createdAt: item.createdAt,
        })),
        savedPalettes: savedPalettes.map((palette) => ({
          id: palette.id,
          name: palette.name,
          baseColorId: palette.baseColorId,
          baseColorValueId: palette.baseColorValueId,
          baseNameSnapshot: palette.baseNameSnapshot,
          baseHexSnapshot: palette.baseHexSnapshot,
          seed: palette.seed,
          slots: palette.slots.map((slot) => ({
            direction: slot.direction,
            tier: slot.tier,
            colorId: slot.colorId,
            colorValueId: slot.colorValueId,
            nameSnapshot: slot.nameSnapshot,
            hexSnapshot: slot.hexSnapshot,
            isBaseColor: slot.isBaseColor,
            ...(slot.missingReason !== undefined ? { missingReason: slot.missingReason } : {}),
          })),
          createdAt: palette.createdAt,
        })),
      };
    },

    async exportBackupJson(): Promise<string> {
      const payload = await this.exportBackup();
      return `${JSON.stringify(payload, null, 2)}\n`;
    },

    async importBackupJson(rawJson: string): Promise<StorageBackupImportResult> {
      let parsedUnknown: unknown;
      try {
        parsedUnknown = JSON.parse(rawJson);
      } catch {
        throw new Error("バックアップファイルの JSON 構文が不正です。");
      }

      const validated = StorageBackupSchema.safeParse(parsedUnknown);
      if (!validated.success) {
        const firstIssue = validated.error.issues[0];
        const detail = firstIssue
          ? `${firstIssue.path.join(".") || "root"}: ${firstIssue.message}`
          : "スキーマ不一致";
        throw new Error(`バックアップ形式が不正です（${detail}）。`);
      }

      const [existingFavs, existingPalettes] = await Promise.all([
        favoritesRepo.list(),
        palettesRepo.list(),
      ]);
      const existingFavIds = new Set(existingFavs.map((item) => item.colorValueId));
      const existingPaletteIds = new Set(existingPalettes.map((item) => item.id));

      let importedFavorites = 0;
      let updatedFavorites = 0;
      for (const fav of validated.data.favorites) {
        if (existingFavIds.has(fav.colorValueId)) {
          updatedFavorites += 1;
        } else {
          importedFavorites += 1;
        }
        await favoritesRepo.add(toFavoriteRecord(fav));
        existingFavIds.add(fav.colorValueId);
      }

      let importedPalettes = 0;
      let updatedPalettes = 0;
      for (const palette of validated.data.savedPalettes) {
        if (existingPaletteIds.has(palette.id)) {
          updatedPalettes += 1;
        } else {
          importedPalettes += 1;
        }
        await palettesRepo.save(toSavedPaletteRecord(palette));
        existingPaletteIds.add(palette.id);
      }

      return {
        importedFavorites,
        updatedFavorites,
        importedPalettes,
        updatedPalettes,
      };
    },
  };
}
