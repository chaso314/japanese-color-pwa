import { type JapaneseColorDatabase, type SavedPaletteRecord, withStorageGuard } from "./database";

export interface PalettesRepository {
  list(): Promise<readonly SavedPaletteRecord[]>;
  getById(id: string): Promise<SavedPaletteRecord | undefined>;
  save(record: SavedPaletteRecord): Promise<void>;
  remove(id: string): Promise<void>;
}

/**
 * 配色セットを IndexedDB に永続化する Repository。
 */
export function createPalettesRepository(db: JapaneseColorDatabase): PalettesRepository {
  return {
    list: () => withStorageGuard(() => db.savedPalettes.orderBy("createdAt").reverse().toArray()),
    getById: (id) => withStorageGuard(() => db.savedPalettes.get(id)),
    save: (record) =>
      withStorageGuard(async () => {
        await db.savedPalettes.put(record);
      }),
    remove: (id) =>
      withStorageGuard(async () => {
        await db.savedPalettes.delete(id);
      }),
  };
}
