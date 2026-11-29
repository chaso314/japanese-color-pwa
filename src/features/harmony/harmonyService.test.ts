import { describe, expect, it } from "vitest";
import { getDefaultColorRepository } from "../../data/colorRepository";
import { generateHarmonyPalette, pickRandomBaseColorValueId } from "./harmonyService";

describe("harmonyService (production dataset integration)", () => {
  const repo = getDefaultColorRepository();

  it("generates harmony palettes for representative chromatic and achromatic Japanese colors", () => {
    const testBaseIds = [
      "aiiro-jis-01",
      "aiiro-wiki-02", // alternative colorValueId as base
      "sakurairo-jis-01",
      "yamabukiiro-jis-01",
      "moegi-jis-01",
      "shiro-jis-01", // achromatic
      "nezumiiro-jis-01", // achromatic
    ];

    const publishedIds = new Set(repo.getPublishedEntries().map((e) => e.color.id));

    for (const baseId of testBaseIds) {
      const result = generateHarmonyPalette(repo, baseId, { seed: 42 });
      expect(result).toBeDefined();
      expect(result?.baseValue.value.id).toBe(baseId);
      expect(result?.groups).toHaveLength(4);

      const chosenColorIds = result!.groups
        .flatMap((g) => g.slots)
        .map((s) => s.resolved?.color.id)
        .filter((id): id is string => id !== undefined);

      // 候補はすべて収録済み和色に限定される（架空色なし）
      for (const id of chosenColorIds) {
        expect(publishedIds.has(id)).toBe(true);
      }
      // 同一 colorId の重複なし
      expect(new Set(chosenColorIds).size).toBe(chosenColorIds.length);
    }
  });

  it("returns undefined for unknown colorValueId", () => {
    expect(generateHarmonyPalette(repo, "non-existent-id")).toBeUndefined();
  });

  it("picks a random published base color deterministically with seed and varies across seeds", () => {
    const first = pickRandomBaseColorValueId(repo, 123);
    const second = pickRandomBaseColorValueId(repo, 123);
    expect(first).toBeDefined();
    expect(first).toBe(second);

    const picks = new Set<string>();
    for (let s = 1; s <= 15; s += 1) {
      const picked = pickRandomBaseColorValueId(repo, s);
      if (picked) {
        picks.add(picked);
      }
    }
    expect(picks.size).toBeGreaterThan(1);
  });
});
