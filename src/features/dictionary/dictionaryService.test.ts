import { describe, expect, it } from "vitest";
import { createColorRepository } from "../../data/colorRepository";
import { createValidTestDatasetFixture } from "../../test/fixtures/colorDataset.fixture";
import { findNearestColors, getDictionaryDetail } from "./dictionaryService";

describe("dictionaryService", () => {
  const repo = createColorRepository(createValidTestDatasetFixture());

  it("resolves preferred value by default and switches when valid valueId is provided", () => {
    const defaultDetail = getDictionaryDetail(repo, "test-aiiro");
    expect(defaultDetail?.selectedValue.value.id).toBe("test-aiiro-pref");
    expect(defaultDetail?.selectedValue.calculated.hex).toBe("#2E4B71");

    const altDetail = getDictionaryDetail(repo, "test-aiiro", "test-aiiro-alt");
    expect(altDetail?.selectedValue.value.id).toBe("test-aiiro-alt");
    expect(altDetail?.selectedValue.calculated.hex).toBe("#165E83");

    const fallbackDetail = getDictionaryDetail(repo, "test-aiiro", "unknown-value");
    expect(fallbackDetail?.selectedValue.value.id).toBe("test-aiiro-pref");

    expect(getDictionaryDetail(repo, "test-draft-color")).toBeUndefined();
    expect(getDictionaryDetail(repo, "missing")).toBeUndefined();
  });

  it("finds nearest published colors sorted by CIEDE2000 excluding the target color", () => {
    const aiiro = getDictionaryDetail(repo, "test-aiiro");
    expect(aiiro).toBeDefined();
    const nearest = findNearestColors(repo, aiiro!.selectedValue.calculated.lab, {
      excludeColorId: "test-aiiro",
      limit: 5,
    });

    expect(nearest).toHaveLength(1);
    expect(nearest[0]?.entry.color.id).toBe("test-sakura");
    expect(nearest[0]?.deltaE00).toBeGreaterThan(0);
  });
});
