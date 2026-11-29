import type { RawColorDataset } from "../../data/schemas/colorDataSchema";

/**
 * 本番データセットとは完全に分離された、単体・統合テスト用の最小フィクスチャデータ。
 */
export function createValidTestDatasetFixture(): RawColorDataset {
  return {
    sources: [
      {
        id: "test-source-primary",
        title: "Test Standard Color Source",
        author: "Test Author",
        publisher: "Test Publisher",
        sourceType: "standard",
        url: "https://example.org/standard",
        license: "CC BY 4.0",
        usageTerms: "Test usage terms",
        accessedAt: "2026-11-01",
      },
      {
        id: "test-source-secondary",
        title: "Test Secondary Color Source",
        sourceType: "website",
        url: "https://example.org/secondary",
        license: "CC BY-SA 4.0",
        accessedAt: "2026-11-01",
      },
    ],
    colors: [
      {
        id: "test-aiiro",
        name: "テスト藍色",
        reading: "てすとあいいろ",
        romanizedName: "test-aiiro",
        category: "traditional",
        description: "テスト用の藍色エントリ",
        origin: "藍染（テスト）",
        tags: ["青", "染色"],
        status: "published",
        createdAt: "2026-11-01",
        updatedAt: "2026-11-01",
      },
      {
        id: "test-sakura",
        name: "テスト桜色",
        reading: "てすとさくらいろ",
        romanizedName: "test-sakura",
        category: "modern",
        tags: ["赤"],
        status: "published",
        createdAt: "2026-11-01",
        updatedAt: "2026-11-01",
      },
      {
        id: "test-draft-color",
        name: "テスト下書き色",
        category: "common",
        tags: ["灰"],
        status: "draft",
        createdAt: "2026-11-01",
        updatedAt: "2026-11-01",
      },
    ],
    colorValues: [
      {
        id: "test-aiiro-pref",
        colorId: "test-aiiro",
        sourceId: "test-source-primary",
        hex: "#2E4B71",
        role: "preferred",
        reliability: "A",
        originalValue: {
          format: "MUNSELL",
          value: "2PB 3/5",
        },
        reviewedAt: "2026-11-01",
      },
      {
        id: "test-aiiro-alt",
        colorId: "test-aiiro",
        sourceId: "test-source-secondary",
        hex: "#165E83",
        role: "alternative",
        reliability: "B",
        notes: "別出典の色値差を保持するテスト用エントリ",
      },
      {
        id: "test-sakura-pref",
        colorId: "test-sakura",
        sourceId: "test-source-primary",
        hex: "#F4DEDF",
        role: "preferred",
        reliability: "A",
      },
    ],
    datasetVersion: {
      version: "0.0.0-test",
      updatedAt: "2026-11-01",
      colorCount: 3,
      valueCount: 3,
      sourceCount: 2,
    },
  };
}
