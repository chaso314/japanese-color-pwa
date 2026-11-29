import { describe, expect, it } from "vitest";
import { createValidTestDatasetFixture } from "../../test/fixtures/colorDataset.fixture";
import {
  DatasetValidationError,
  type RawColorDataset,
  validateColorDataset,
} from "./colorDataSchema";

function cloneFixture(): {
  colors: Array<Record<string, unknown>>;
  colorValues: Array<Record<string, unknown>>;
  sources: Array<Record<string, unknown>>;
  datasetVersion: Record<string, unknown>;
} {
  return JSON.parse(JSON.stringify(createValidTestDatasetFixture())) as {
    colors: Array<Record<string, unknown>>;
    colorValues: Array<Record<string, unknown>>;
    sources: Array<Record<string, unknown>>;
    datasetVersion: Record<string, unknown>;
  };
}

describe("colorDataSchema", () => {
  it("validates a well-formed dataset fixture", () => {
    const validated = validateColorDataset(createValidTestDatasetFixture());
    expect(validated.colors).toHaveLength(3);
    expect(validated.colorValues).toHaveLength(3);
    expect(validated.sources).toHaveLength(2);
  });

  it("rejects non-uppercase or malformed HEX values", () => {
    const raw = cloneFixture();
    raw.colorValues[0]!["hex"] = "#2e4b71";
    expect(() => validateColorDataset(raw as unknown as RawColorDataset)).toThrow(
      DatasetValidationError,
    );

    const rawShort = cloneFixture();
    rawShort.colorValues[0]!["hex"] = "#FFF";
    expect(() => validateColorDataset(rawShort as unknown as RawColorDataset)).toThrow(
      DatasetValidationError,
    );
  });

  it("rejects invalid calendar dates such as 2026-02-30", () => {
    const raw = cloneFixture();
    raw.colors[0]!["createdAt"] = "2026-02-30";
    expect(() => validateColorDataset(raw as unknown as RawColorDataset)).toThrow(
      DatasetValidationError,
    );
  });

  it("rejects duplicate IDs across colors, colorValues, and sources", () => {
    const raw = cloneFixture();
    raw.colors.push({ ...raw.colors[0]! });
    raw.datasetVersion["colorCount"] = 4;
    expect(() => validateColorDataset(raw as unknown as RawColorDataset)).toThrow(
      /Duplicate color id/,
    );
  });

  it("rejects dangling colorId or sourceId references", () => {
    const rawMissingColor = cloneFixture();
    rawMissingColor.colorValues[0]!["colorId"] = "non-existent-color";
    expect(() => validateColorDataset(rawMissingColor as unknown as RawColorDataset)).toThrow(
      /missing colorId/,
    );

    const rawMissingSource = cloneFixture();
    rawMissingSource.colorValues[0]!["sourceId"] = "non-existent-source";
    expect(() => validateColorDataset(rawMissingSource as unknown as RawColorDataset)).toThrow(
      /missing sourceId/,
    );
  });

  it("rejects multiple preferred values for the same color", () => {
    const raw = cloneFixture();
    raw.colorValues[1]!["role"] = "preferred";
    expect(() => validateColorDataset(raw as unknown as RawColorDataset)).toThrow(
      /maximum 1 allowed/,
    );
  });

  it("rejects published colors that lack a preferred value", () => {
    const raw = cloneFixture();
    raw.colorValues[2]!["role"] = "alternative";
    expect(() => validateColorDataset(raw as unknown as RawColorDataset)).toThrow(
      /must have exactly 1 preferred value/,
    );
  });

  it("rejects published colors whose source is missing license/usageTerms or accessedAt", () => {
    const rawNoLicense = cloneFixture();
    delete rawNoLicense.sources[0]!["license"];
    delete rawNoLicense.sources[0]!["usageTerms"];
    expect(() => validateColorDataset(rawNoLicense as unknown as RawColorDataset)).toThrow(
      /missing license\/usageTerms/,
    );

    const rawNoAccessed = cloneFixture();
    delete rawNoAccessed.sources[0]!["accessedAt"];
    expect(() => validateColorDataset(rawNoAccessed as unknown as RawColorDataset)).toThrow(
      /missing accessedAt/,
    );
  });

  it("rejects datasetVersion count mismatches", () => {
    const raw = cloneFixture();
    raw.datasetVersion["colorCount"] = 99;
    expect(() => validateColorDataset(raw as unknown as RawColorDataset)).toThrow(
      /does not match colors\.length/,
    );
  });
});
