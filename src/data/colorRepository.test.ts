import { describe, expect, it } from "vitest";
import { COLOR_FAMILY_KEYWORDS } from "../features/color-search/searchService";
import { TAG_EN_MAP, formatValueConversionNote, formatValueNotes } from "../i18n/colorDisplay";
import { createValidTestDatasetFixture } from "../test/fixtures/colorDataset.fixture";
import { createColorRepository, getDefaultColorRepository } from "./colorRepository";

describe("ColorRepository (with isolated test fixture)", () => {
  it("loads fixture entries, separates multiple source values, and excludes drafts from published entries", () => {
    const repo = createColorRepository(createValidTestDatasetFixture());

    expect(repo.getDatasetVersion().version).toBe("0.0.0-test");
    expect(repo.getAllColors()).toHaveLength(3);

    const published = repo.getPublishedEntries();
    expect(published).toHaveLength(2);
    expect(published.some((e) => e.color.id === "test-draft-color")).toBe(false);

    const aiiroValues = repo.getValuesByColorId("test-aiiro");
    expect(aiiroValues).toHaveLength(2);
    expect(aiiroValues.map((v) => v.value.hex)).toEqual(["#2E4B71", "#165E83"]);

    const single = repo.getColorValueById("test-aiiro-alt");
    expect(single?.source.id).toBe("test-source-secondary");
    expect(single?.calculated.hex).toBe("#165E83");
    expect(repo.getSourceById("test-source-primary")?.sourceType).toBe("standard");
  });
});

describe("ColorRepository (production MVP dataset integration)", () => {
  it("passes full Zod validation, referential integrity, and source completeness", () => {
    const repo = getDefaultColorRepository();
    const version = repo.getDatasetVersion();
    const published = repo.getPublishedEntries();
    const sources = repo.getAllSources();

    expect(published.length).toBeGreaterThanOrEqual(100);
    expect(version.colorCount).toBe(repo.getAllColors().length);
    expect(sources.length).toBeGreaterThanOrEqual(2);

    const categories = new Set(published.map((e) => e.color.category));
    expect(categories).toEqual(new Set(["traditional", "modern", "common"]));

    // Every published entry has calculated D50 Lab/HSV/RGB and at least 1 preferred value
    for (const entry of published) {
      expect(entry.preferredValue.value.role).toBe("preferred");
      expect(entry.preferredValue.calculated.hex).toMatch(/^#[0-9A-F]{6}$/);
      expect(Number.isFinite(entry.preferredValue.calculated.lab.l)).toBe(true);
      expect(entry.preferredValue.calculated.hsv.h).toBeGreaterThanOrEqual(0);
      expect(entry.preferredValue.calculated.hsv.h).toBeLessThan(360);
      expect(entry.preferredValue.source.accessedAt).toBeDefined();
    }

    // Multiple-source entries keep source-specific records without averaging/merging
    const multiSourceEntries = published.filter((e) => e.allValues.length > 1);
    expect(multiSourceEntries.length).toBeGreaterThanOrEqual(150);
    for (const entry of multiSourceEntries) {
      const sourceHexPairs = new Set(entry.allValues.map((v) => `${v.source.id}|${v.value.hex}`));
      expect(sourceHexPairs.size).toBe(entry.allValues.length);
    }

    // Expanded Dataset v0.5.0 checks: 460-600 colors, >= 7 sources including non-Wikipedia & academic sources
    expect(published.length).toBeGreaterThanOrEqual(460);
    expect(published.length).toBeLessThanOrEqual(600);
    expect(sources.length).toBeGreaterThanOrEqual(7);
    const sourceIds = new Set(sources.map((s) => s.id));
    expect(sourceIds.has("jis-z8102-2001-munsell-renotation")).toBe(true);
    expect(sourceIds.has("wikidata-cc0-colors")).toBe(true);
    expect(sourceIds.has("jstage-jhej-ohmae-1988")).toBe(true);

    const familySet = new Set<string>(COLOR_FAMILY_KEYWORDS);
    const hueSectors = new Array<number>(12).fill(0);

    for (const entry of published) {
      expect(entry.color.tags.some((tag) => familySet.has(tag))).toBe(true);
      expect(entry.color.name).not.toMatch(/[[\]{}<>]/);
      expect(entry.color.reading ?? "").not.toMatch(/[[\]{}<>]/);
      expect(entry.color.description ?? "").not.toMatch(/[[\]{}<>]/);
      for (const v of entry.allValues) {
        if (v.value.originalValue) {
          expect(v.value.originalValue.value).not.toMatch(/[[\]{}]/);
        }
      }
      expect((entry.color.englishName ?? "").trim().length).toBeGreaterThan(0);
      expect((entry.color.englishDescription ?? "").trim().length).toBeGreaterThan(0);
      expect(entry.color.englishName ?? "").not.toMatch(
        /[\u3040-\u30ff\u4e00-\u9faf]|(\{\{|\}\}|\[\[|\]\]|''|<ref)/,
      );
      expect(entry.color.englishDescription ?? "").not.toMatch(
        /[\u3040-\u30ff\u4e00-\u9faf]|(\{\{|\}\}|\[\[|\]\]|''|<ref)/,
      );
      if (entry.color.origin) {
        expect((entry.color.englishOrigin ?? "").trim().length).toBeGreaterThan(0);
        expect(entry.color.englishOrigin ?? "").not.toMatch(
          /[\u3040-\u30ff\u4e00-\u9faf]|(\{\{|\}\}|\[\[|\]\]|''|<ref)/,
        );
      }
      for (const tag of entry.color.tags) {
        expect(TAG_EN_MAP[tag]).toBeDefined();
      }
      for (const v of entry.allValues) {
        if (v.value.conversionNote) {
          expect(formatValueConversionNote(v.value, "en") ?? "").not.toMatch(
            /[\u3040-\u30ff\u4e00-\u9faf]/,
          );
        }
        if (v.value.notes) {
          expect(formatValueNotes(v.value, "en") ?? "").not.toMatch(/[\u3040-\u30ff\u4e00-\u9faf]/);
        }
      }

      const { a, b } = entry.preferredValue.calculated.lab;
      if (Math.hypot(a, b) >= 12) {
        const sector = Math.floor(entry.preferredValue.calculated.hsv.h / 30);
        hueSectors[sector] = (hueSectors[sector] ?? 0) + 1;
      }
    }

    for (const count of hueSectors) {
      expect(count).toBeGreaterThan(0);
    }

    // Data quality review: unique IDs, complete source attribution, balanced chromatic/achromatic spread
    const colorIds = new Set(repo.getAllColors().map((c) => c.id));
    expect(colorIds.size).toBe(repo.getAllColors().length);

    for (const source of sources) {
      expect(source.title.trim().length).toBeGreaterThan(0);
      expect((source.author ?? "").trim().length).toBeGreaterThan(0);
      expect((source.publisher ?? "").trim().length).toBeGreaterThan(0);
      expect(source.url).toMatch(/^https?:\/\//);
      expect((source.license ?? "").trim().length).toBeGreaterThan(0);
      expect((source.usageTerms ?? "").trim().length).toBeGreaterThan(0);
      expect(source.accessedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect((source.englishTitle ?? "").trim().length).toBeGreaterThan(0);
      expect((source.englishAuthor ?? "").trim().length).toBeGreaterThan(0);
      expect((source.englishPublisher ?? "").trim().length).toBeGreaterThan(0);
      expect((source.englishLicense ?? "").trim().length).toBeGreaterThan(0);
      expect((source.englishUsageTerms ?? "").trim().length).toBeGreaterThan(0);
      expect(source.englishTitle ?? "").not.toMatch(/[\u3040-\u30ff\u4e00-\u9faf]/);
      expect(source.englishAuthor ?? "").not.toMatch(/[\u3040-\u30ff\u4e00-\u9faf]/);
      expect(source.englishPublisher ?? "").not.toMatch(/[\u3040-\u30ff\u4e00-\u9faf]/);
      expect(source.englishLicense ?? "").not.toMatch(/[\u3040-\u30ff\u4e00-\u9faf]/);
      expect(source.englishUsageTerms ?? "").not.toMatch(/[\u3040-\u30ff\u4e00-\u9faf]/);
      expect(source.englishNotes ?? "").not.toMatch(/[\u3040-\u30ff\u4e00-\u9faf]/);
    }

    const lowChromaCount = published.filter((entry) => {
      const { a, b } = entry.preferredValue.calculated.lab;
      return Math.hypot(a, b) < 12;
    }).length;
    expect(lowChromaCount).toBeGreaterThanOrEqual(5);
    expect(published.length - lowChromaCount).toBeGreaterThanOrEqual(80);
  });
});
