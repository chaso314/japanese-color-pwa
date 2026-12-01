import { afterEach, describe, expect, it } from "vitest";
import { createColorRepository } from "../data/colorRepository";
import { createFavoritesService } from "../features/favorites/favoritesService";
import { generateHarmonyPalette } from "../features/harmony/harmonyService";
import { createSavedPalettesService } from "../features/saved-palettes/savedPalettesService";
import { createValidTestDatasetFixture } from "../test/fixtures/colorDataset.fixture";
import { BACKUP_APP_ID, BACKUP_SCHEMA_VERSION, createStorageBackupService } from "./backupService";
import { createDatabase, type JapaneseColorDatabase } from "./database";
import { createFavoritesRepository } from "./favoritesRepository";
import { createPalettesRepository } from "./palettesRepository";

describe("createStorageBackupService", () => {
  const openDbs: JapaneseColorDatabase[] = [];

  function openIsolatedDb(suffix: string): JapaneseColorDatabase {
    const db = createDatabase(`test-backup-${suffix}-${Date.now()}-${Math.random()}`);
    openDbs.push(db);
    return db;
  }

  afterEach(async () => {
    for (const db of openDbs.splice(0)) {
      db.close();
      await db.delete();
    }
  });

  it("exports and round-trip imports favorites and saved palettes into a clean IndexedDB", async () => {
    const repo = createColorRepository(createValidTestDatasetFixture());
    const dbA = openIsolatedDb("source");
    const favRepoA = createFavoritesRepository(dbA);
    const palRepoA = createPalettesRepository(dbA);
    const favServiceA = createFavoritesService(repo, favRepoA);
    const palServiceA = createSavedPalettesService(repo, palRepoA);
    const backupA = createStorageBackupService(favRepoA, palRepoA);

    const aiiro = repo.getColorValueById("test-aiiro-pref")!;
    await favServiceA.toggleFavorite(aiiro, "テスト藍色");
    const harmony = generateHarmonyPalette(repo, "test-aiiro-pref", { seed: 2 })!;
    await palServiceA.saveHarmonyPalette(harmony, "バックアップ用配色");

    const rawJson = await backupA.exportBackupJson();
    const parsed = JSON.parse(rawJson) as {
      app: string;
      schemaVersion: number;
      favorites: unknown[];
      savedPalettes: unknown[];
    };
    expect(parsed.app).toBe(BACKUP_APP_ID);
    expect(parsed.schemaVersion).toBe(BACKUP_SCHEMA_VERSION);
    expect(parsed.favorites).toHaveLength(1);
    expect(parsed.savedPalettes).toHaveLength(1);

    const dbB = openIsolatedDb("target");
    const favRepoB = createFavoritesRepository(dbB);
    const palRepoB = createPalettesRepository(dbB);
    const backupB = createStorageBackupService(favRepoB, palRepoB);

    const result = await backupB.importBackupJson(rawJson);
    expect(result).toEqual({
      importedFavorites: 1,
      updatedFavorites: 0,
      importedPalettes: 1,
      updatedPalettes: 0,
    });

    const restoredFavs = await favRepoB.list();
    const restoredPalettes = await palRepoB.list();
    expect(restoredFavs).toHaveLength(1);
    expect(restoredFavs[0]?.colorValueId).toBe("test-aiiro-pref");
    expect(restoredPalettes).toHaveLength(1);
    expect(restoredPalettes[0]?.name).toBe("バックアップ用配色");
  });

  it("merges without overwriting unrelated records and counts updates vs new imports", async () => {
    const db = openIsolatedDb("merge");
    const favRepo = createFavoritesRepository(db);
    const palRepo = createPalettesRepository(db);
    const backup = createStorageBackupService(favRepo, palRepo);

    await favRepo.add({
      colorValueId: "existing-val",
      colorId: "existing-color",
      nameSnapshot: "既存色",
      hexSnapshot: "#112233",
      createdAt: "2026-11-30T00:00:00.000Z",
    });

    const incomingJson = JSON.stringify({
      app: BACKUP_APP_ID,
      schemaVersion: BACKUP_SCHEMA_VERSION,
      exportedAt: "2026-12-01T00:00:00.000Z",
      favorites: [
        {
          colorValueId: "existing-val",
          colorId: "existing-color",
          nameSnapshot: "既存色・更新",
          hexSnapshot: "#112233",
          createdAt: "2026-12-01T00:00:00.000Z",
        },
        {
          colorValueId: "new-val",
          colorId: "new-color",
          nameSnapshot: "追加色",
          hexSnapshot: "#AABBCC",
          createdAt: "2026-12-01T00:00:00.000Z",
        },
      ],
      savedPalettes: [],
    });

    const res = await backup.importBackupJson(incomingJson);
    expect(res).toEqual({
      importedFavorites: 1,
      updatedFavorites: 1,
      importedPalettes: 0,
      updatedPalettes: 0,
    });
    expect(await favRepo.list()).toHaveLength(2);
  });

  it("rejects malformed JSON or invalid backup schema without mutating existing IndexedDB", async () => {
    const db = openIsolatedDb("invalid");
    const favRepo = createFavoritesRepository(db);
    const palRepo = createPalettesRepository(db);
    const backup = createStorageBackupService(favRepo, palRepo);

    await favRepo.add({
      colorValueId: "keep-val",
      colorId: "keep-color",
      nameSnapshot: "保護色",
      hexSnapshot: "#445566",
      createdAt: "2026-11-30T00:00:00.000Z",
    });

    await expect(backup.importBackupJson("{not-json")).rejects.toThrow(/JSON 構文が不正/);
    await expect(
      backup.importBackupJson(
        JSON.stringify({
          app: "other-app",
          schemaVersion: 1,
          exportedAt: "2026-12-01T00:00:00.000Z",
          favorites: [],
          savedPalettes: [],
        }),
      ),
    ).rejects.toThrow(/バックアップ形式が不正/);

    await expect(
      backup.importBackupJson(
        JSON.stringify({
          app: BACKUP_APP_ID,
          schemaVersion: 1,
          exportedAt: "2026-12-01T00:00:00.000Z",
          favorites: [
            {
              colorValueId: "bad",
              colorId: "bad",
              nameSnapshot: "bad",
              hexSnapshot: "not-a-hex",
              createdAt: "2026-12-01T00:00:00.000Z",
            },
          ],
          savedPalettes: [],
        }),
      ),
    ).rejects.toThrow(/バックアップ形式が不正/);

    const existing = await favRepo.list();
    expect(existing).toHaveLength(1);
    expect(existing[0]?.colorValueId).toBe("keep-val");
  });
});
