import Dexie, { type Table } from "dexie";
import type { HarmonyDirection, LightnessTier } from "../domain/harmony/harmonyTypes";

export const DEFAULT_DB_NAME = "japanese-color-pwa-db";

export interface FavoriteRecord {
  colorValueId: string;
  colorId: string;
  nameSnapshot: string;
  hexSnapshot: string;
  createdAt: string;
}

export interface SavedPaletteSlotRecord {
  direction: HarmonyDirection;
  tier: LightnessTier;
  colorId: string | null;
  colorValueId: string | null;
  nameSnapshot: string | null;
  hexSnapshot: string | null;
  isBaseColor: boolean;
  missingReason?: string;
}

export interface SavedPaletteRecord {
  id: string;
  name: string;
  baseColorId: string;
  baseColorValueId: string;
  baseNameSnapshot: string;
  baseHexSnapshot: string;
  seed: number;
  slots: readonly SavedPaletteSlotRecord[];
  createdAt: string;
}

/**
 * IndexedDB が利用できない環境（プライベートブラウズや権限制限等）向けエラー。
 */
export class StorageUnavailableError extends Error {
  constructor(
    message = "IndexedDB を利用できないため、保存機能を使用できません。",
    cause?: unknown,
  ) {
    super(message, cause !== undefined ? { cause } : undefined);
    this.name = "StorageUnavailableError";
  }
}

export class JapaneseColorDatabase extends Dexie {
  favorites!: Table<FavoriteRecord, string>;
  savedPalettes!: Table<SavedPaletteRecord, string>;

  constructor(name: string = DEFAULT_DB_NAME) {
    super(name);
    this.version(1).stores({
      favorites: "&colorValueId, colorId, createdAt",
      savedPalettes: "&id, baseColorValueId, createdAt",
    });
  }
}

export function createDatabase(name: string = DEFAULT_DB_NAME): JapaneseColorDatabase {
  if (typeof globalThis.indexedDB === "undefined") {
    throw new StorageUnavailableError();
  }
  return new JapaneseColorDatabase(name);
}

let defaultDbCache: JapaneseColorDatabase | null = null;

export function getDefaultDatabase(): JapaneseColorDatabase {
  if (!defaultDbCache) {
    defaultDbCache = createDatabase(DEFAULT_DB_NAME);
  }
  return defaultDbCache;
}

export async function withStorageGuard<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (error instanceof StorageUnavailableError) {
      throw error;
    }
    throw new StorageUnavailableError(
      "端末内ストレージ（IndexedDB）へのアクセスに失敗しました。検索・辞典・配色提案は引き続き利用できます。",
      error,
    );
  }
}
