import { describe, expect, it } from "vitest";
import { createColorRepository, getDefaultColorRepository } from "../../data/colorRepository";
import { createValidTestDatasetFixture } from "../../test/fixtures/colorDataset.fixture";
import { normalizeSearchText, searchColors } from "./searchService";

describe("searchService", () => {
  const repo = createColorRepository(createValidTestDatasetFixture());

  it("normalizes katakana, full-width characters, and case", () => {
    expect(normalizeSearchText("アイイロ")).toBe("あいいろ");
    expect(normalizeSearchText("ＡｉＩｒｏ")).toBe("aiiro");
  });

  it("searches by name, reading (hiragana/katakana), romanizedName, tag, and #HEX including alternatives", () => {
    expect(searchColors(repo, { query: "藍色" }).map((e) => e.color.id)).toEqual(["test-aiiro"]);
    expect(searchColors(repo, { query: "てすとあいいろ" }).map((e) => e.color.id)).toEqual([
      "test-aiiro",
    ]);
    expect(searchColors(repo, { query: "テストサクラ" }).map((e) => e.color.id)).toEqual([
      "test-sakura",
    ]);
    expect(searchColors(repo, { query: "test-sakura" }).map((e) => e.color.id)).toEqual([
      "test-sakura",
    ]);
    expect(searchColors(repo, { query: "染色" }).map((e) => e.color.id)).toEqual(["test-aiiro"]);
    expect(searchColors(repo, { query: "#165e83" }).map((e) => e.color.id)).toEqual(["test-aiiro"]);
    expect(searchColors(repo, { query: "#f4de" }).map((e) => e.color.id)).toEqual(["test-sakura"]);
  });

  it("filters by color family keyword, category, and AND tokens", () => {
    expect(searchColors(repo, { family: "赤" }).map((e) => e.color.id)).toEqual(["test-sakura"]);
    expect(searchColors(repo, { category: "traditional" }).map((e) => e.color.id)).toEqual([
      "test-aiiro",
    ]);
    expect(
      searchColors(repo, { query: "テスト 赤", family: "赤", category: "modern" }).map(
        (e) => e.color.id,
      ),
    ).toEqual(["test-sakura"]);
    expect(searchColors(repo, { query: "存在しない色" })).toEqual([]);
  });

  it("supports reproducible seeded random ordering", () => {
    const first = searchColors(repo, { randomSeed: 99 }).map((e) => e.color.id);
    const second = searchColors(repo, { randomSeed: 99 }).map((e) => e.color.id);
    expect(first).toEqual(second);
    expect(first).toHaveLength(2);
  });

  it("matches English color glosses across the production dataset", () => {
    const prodRepo = getDefaultColorRepository();
    const cherryIds = searchColors(prodRepo, { query: "cherry blossom" }).map((e) => e.color.id);
    const indigoIds = searchColors(prodRepo, { query: "indigo" }).map((e) => e.color.id);
    expect(cherryIds).toContain("sakurairo");
    expect(indigoIds).toContain("aiiro");
  });
});
