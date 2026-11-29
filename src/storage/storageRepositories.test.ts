import { afterEach, describe, expect, it } from "vitest";
import { createColorRepository } from "../data/colorRepository";
import { createFavoritesService } from "../features/favorites/favoritesService";
import { generateHarmonyPalette } from "../features/harmony/harmonyService";
import { createSavedPalettesService } from "../features/saved-palettes/savedPalettesService";
import { createValidTestDatasetFixture } from "../test/fixtures/colorDataset.fixture";
import { createDatabase, type JapaneseColorDatabase } from "./database";
import { createFavoritesRepository } from "./favoritesRepository";
import { createPalettesRepository } from "./palettesRepository";

describe("IndexedDB repositories and services (via fake-indexeddb)", () => {
  const openDbs: JapaneseColorDatabase[] = [];

  function openIsolatedDb(suffix: string): JapaneseColorDatabase {
    const db = createDatabase(`test-japanese-color-${suffix}-${Date.now()}-${Math.random()}`);
    openDbs.push(db);
    return db;
  }

  afterEach(async () => {
    for (const db of openDbs.splice(0)) {
      db.close();
      await db.delete();
    }
  });

  it("persists, toggles, lists, and removes favorites keyed by colorValueId", async () => {
    const repo = createColorRepository(createValidTestDatasetFixture());
    const db = openIsolatedDb("favorites");
    const favService = createFavoritesService(repo, createFavoritesRepository(db));

    const altAiiro = repo.getColorValueById("test-aiiro-alt")!;
    const prefAiiro = repo.getColorValueById("test-aiiro-pref")!;

    expect(await favService.isFavorite(altAiiro.value.id)).toBe(false);
    const added = await favService.toggleFavorite(altAiiro, "テスト藍色");
    expect(added).toBe(true);
    expect(await favService.isFavorite(altAiiro.value.id)).toBe(true);
    expect(await favService.isFavorite(prefAiiro.value.id)).toBe(false);

    const list = await favService.listFavorites();
    expect(list).toHaveLength(1);
    expect(list[0]?.colorValueId).toBe("test-aiiro-alt");
    expect(list[0]?.hex).toBe("#165E83");
    expect(list[0]?.isDeprecated).toBe(false);

    await favService.removeFavorite("test-aiiro-alt");
    expect(await favService.listFavorites()).toEqual([]);
  });

  it("persists and restores saved harmony palettes and keeps snapshots when colors become deprecated", async () => {
    const fixture = createValidTestDatasetFixture();
    const repo = createColorRepository(fixture);
    const db = openIsolatedDb("palettes");
    const palettesRepo = createPalettesRepository(db);
    const palettesService = createSavedPalettesService(repo, palettesRepo);
    const favRepo = createFavoritesRepository(db);

    const harmony = generateHarmonyPalette(repo, "test-aiiro-pref", { seed: 5 })!;
    const saved = await palettesService.saveHarmonyPalette(harmony, "藍と桜の配色");
    expect(saved.name).toBe("藍と桜の配色");
    expect(saved.slots).toHaveLength(12);

    const listed = await palettesService.listPalettes();
    expect(listed).toHaveLength(1);
    expect(listed[0]?.id).toBe(saved.id);
    expect(listed[0]?.baseHex).toBe("#2E4B71");

    // 存在しない colorValueId を参照するスナップショットを模擬（データ更新による非公開化）
    await favRepo.add({
      colorValueId: "removed-color-val",
      colorId: "removed-color",
      nameSnapshot: "旧和色",
      hexSnapshot: "#123456",
      createdAt: "2026-11-01T00:00:00.000Z",
    });
    const favService = createFavoritesService(repo, favRepo);
    const favsWithDeprecated = await favService.listFavorites();
    expect(favsWithDeprecated[0]?.isDeprecated).toBe(true);
    expect(favsWithDeprecated[0]?.name).toBe("旧和色");
    expect(favsWithDeprecated[0]?.hex).toBe("#123456");

    await palettesService.removePalette(saved.id);
    expect(await palettesService.listPalettes()).toEqual([]);
  });
});
