import { type FavoriteRecord, type JapaneseColorDatabase, withStorageGuard } from "./database";

export interface FavoritesRepository {
  list(): Promise<readonly FavoriteRecord[]>;
  has(colorValueId: string): Promise<boolean>;
  add(record: FavoriteRecord): Promise<void>;
  remove(colorValueId: string): Promise<void>;
  toggle(record: FavoriteRecord): Promise<boolean>;
}

/**
 * お気に入り色値（colorValueId 単位）を IndexedDB に永続化する Repository。
 */
export function createFavoritesRepository(db: JapaneseColorDatabase): FavoritesRepository {
  return {
    list: () => withStorageGuard(() => db.favorites.orderBy("createdAt").reverse().toArray()),
    has: (colorValueId) =>
      withStorageGuard(async () => {
        const found = await db.favorites.get(colorValueId);
        return found !== undefined;
      }),
    add: (record) =>
      withStorageGuard(async () => {
        await db.favorites.put(record);
      }),
    remove: (colorValueId) =>
      withStorageGuard(async () => {
        await db.favorites.delete(colorValueId);
      }),
    toggle: (record) =>
      withStorageGuard(() =>
        db.transaction("rw", db.favorites, async () => {
          const existing = await db.favorites.get(record.colorValueId);
          if (existing) {
            await db.favorites.delete(record.colorValueId);
            return false;
          }
          await db.favorites.put(record);
          return true;
        }),
      ),
  };
}
