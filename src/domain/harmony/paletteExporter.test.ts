import { describe, expect, it } from "vitest";
import { createColorRepository } from "../../data/colorRepository";
import { generateHarmonyPalette } from "../../features/harmony/harmonyService";
import { createValidTestDatasetFixture } from "../../test/fixtures/colorDataset.fixture";
import { calculateColor } from "../color/colorConverter";
import { formatHex, formatHsv, formatRgb } from "../color/colorFormatter";
import {
  formatPaletteAsCss,
  formatPaletteAsCsv,
  formatPaletteAsJson,
  formatPaletteExport,
  fromResolvedHarmonyResult,
  fromResolvedSavedPalette,
  type ExportablePalette,
} from "./paletteExporter";

describe("paletteExporter", () => {
  const samplePalette: ExportablePalette = {
    name: '桜と"藍", テスト配色',
    baseColorName: "桜色",
    baseHex: "#f4dedf",
    seed: 7,
    slots: [
      {
        direction: "base",
        tier: "light",
        colorId: "sakurairo",
        colorValueId: "sakurairo-jis-01",
        name: "桜色",
        romanizedName: "sakurairo",
        englishName: "Cherry blossom pink",
        hex: "#F4DEDF",
        isBaseColor: true,
      },
      {
        direction: "plus120",
        tier: "medium",
        colorId: null,
        colorValueId: null,
        name: null,
        hex: null,
        isBaseColor: false,
      },
    ],
  };

  it("formats CSS custom properties and preserves missing slots as comments without inventing colors", () => {
    const css = formatPaletteAsCss(samplePalette);
    expect(css).toContain('/* Palette: 桜と"藍", テスト配色 (base: 桜色 #F4DEDF, seed: 7) */');
    expect(css).toContain(":root {");
    expect(css).toContain("  --wasoku-base-light: #F4DEDF; /* 桜色 / sakurairo */");
    expect(css).toContain("  /* --wasoku-plus120-medium: missing */");
    expect(css).toContain("}");
  });

  it("formats JSON using exact display formatters (formatHex / formatRgb / formatHsv)", () => {
    const jsonText = formatPaletteAsJson(samplePalette);
    const parsed = JSON.parse(jsonText) as {
      name: string;
      baseHex: string;
      seed: number;
      slots: Array<Record<string, unknown>>;
    };
    const expectedCalc = calculateColor("#F4DEDF");

    expect(parsed.baseHex).toBe("#F4DEDF");
    expect(parsed.seed).toBe(7);
    expect(parsed.slots[0]).toEqual({
      direction: "base",
      tier: "light",
      colorId: "sakurairo",
      colorValueId: "sakurairo-jis-01",
      name: "桜色",
      romanizedName: "sakurairo",
      englishName: "Cherry blossom pink",
      hex: formatHex(expectedCalc.hex),
      rgb: formatRgb(expectedCalc.rgb),
      hsv: formatHsv(expectedCalc.hsv),
      isBaseColor: true,
    });
    expect(parsed.slots[1]).toEqual({
      direction: "plus120",
      tier: "medium",
      colorId: null,
      colorValueId: null,
      name: null,
      romanizedName: null,
      englishName: null,
      hex: null,
      rgb: null,
      hsv: null,
      isBaseColor: false,
    });
  });

  it("formats RFC 4180 CSV with quoted rgb/hsv cells and empty missing slot fields", () => {
    const csv = formatPaletteAsCsv(samplePalette);
    const lines = csv.split("\n");
    expect(lines).toHaveLength(3);
    expect(lines[0]).toBe(
      "direction,tier,color_id,color_value_id,name,romanized_name,english_name,hex,rgb,hsv,is_base",
    );
    expect(lines[1]).toContain("base,light,sakurairo,sakurairo-jis-01,桜色,sakurairo,");
    expect(lines[1]).toContain('"#F4DEDF"'.replace(/"/g, ""));
    expect(lines[1]).toContain('"rgb(244, 222, 223)"');
    expect(lines[2]).toBe("plus120,medium,,,,,,,,,false");
  });

  it("converts ResolvedHarmonyResult and ResolvedSavedPalette cleanly", () => {
    const repo = createColorRepository(createValidTestDatasetFixture());
    const harmony = generateHarmonyPalette(repo, "test-aiiro-pref", { seed: 3 })!;

    const exportedFromHarmony = fromResolvedHarmonyResult(harmony, "   ");
    expect(exportedFromHarmony.name).toBe(harmony.baseColor.name);
    expect(exportedFromHarmony.slots).toHaveLength(12);
    expect(formatPaletteExport(exportedFromHarmony, "css")).toContain("--wasoku-");

    const exportedFromSaved = fromResolvedSavedPalette({
      name: "保存テスト",
      baseName: harmony.baseColor.name,
      baseHex: harmony.baseValue.calculated.hex,
      seed: harmony.raw.seed,
      slots: [
        {
          direction: "base",
          tier: "dark",
          colorId: "test-aiiro",
          colorValueId: "test-aiiro-pref",
          name: "テスト藍色",
          hex: "#2E4B71",
          isBaseColor: true,
        },
      ],
    });
    expect(exportedFromSaved.name).toBe("保存テスト");
    expect(formatPaletteExport(exportedFromSaved, "json")).toContain("#2E4B71");
    expect(formatPaletteExport(exportedFromSaved, "csv")).toContain("test-aiiro");
  });
});
