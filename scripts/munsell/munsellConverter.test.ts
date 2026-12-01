import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  adaptIlluminantCToD65Bradford,
  astmMunsellValueToY,
  convertMunsellToSrgb,
  parseMunsellNotation,
  parseMunsellRenotationPython,
  xyzD65ToSrgbHex,
} from "./munsellConverter";

const MINIMAL_RENOTATION_PYTHON = `
MUNSELL_COLOURS_ALL = tuple(
    (hvc, xyY) for hvc, xyY in (
        (("2.5R", 4.0, 12.0), [0.5450, 0.2890, 11.70]),
        (("2.5R", 4.0, 14.0), [0.5840, 0.2810, 11.70]),
        (("5R", 4.0, 12.0), [0.5560, 0.3040, 11.70]),
        (("5R", 4.0, 14.0), [0.5980, 0.2980, 11.70]),
        (("7.5R", 4.0, 12.0), [0.5610, 0.3210, 11.70]),
        (("7.5R", 4.0, 14.0), [0.6060, 0.3170, 11.70]),
        (("10RP", 8.0, 2.0), [0.3362, 0.3132, 57.60]),
        (("10RP", 8.0, 4.0), [0.3621, 0.3100, 57.60]),
        (("10RP", 9.0, 2.0), [0.3332, 0.3131, 76.70]),
        (("10RP", 9.0, 4.0), [0.3568, 0.3107, 76.70]),
        (("2.5R", 8.0, 2.0), [0.3398, 0.3178, 57.60]),
        (("2.5R", 9.0, 2.0), [0.3360, 0.3175, 76.70]),
    )
)
`;

describe("munsellConverter", () => {
  it("parses chromatic and neutral Munsell notations with flexible spacing", () => {
    expect(parseMunsellNotation("10RP 9/2.5")).toEqual({
      normalized: "10RP 9/2.5",
      isNeutral: false,
      hue100: 100,
      value: 9,
      chroma: 2.5,
    });

    expect(parseMunsellNotation("2.5R 6.5/7.5")).toEqual({
      normalized: "2.5R 6.5/7.5",
      isNeutral: false,
      hue100: 2.5,
      value: 6.5,
      chroma: 7.5,
    });

    expect(parseMunsellNotation("N9.5")).toEqual({
      normalized: "N 9.5",
      isNeutral: true,
      hue100: 0,
      value: 9.5,
      chroma: 0,
    });

    expect(parseMunsellNotation("N 1")).toEqual({
      normalized: "N 1",
      isNeutral: true,
      hue100: 0,
      value: 1,
      chroma: 0,
    });
  });

  it("evaluates ASTM D1535 luminance monotonically across 0..10", () => {
    expect(astmMunsellValueToY(0)).toBe(0);
    expect(astmMunsellValueToY(5)).toBeCloseTo(0.1927, 3);
    expect(astmMunsellValueToY(10)).toBe(1);
    expect(astmMunsellValueToY(9)).toBeGreaterThan(astmMunsellValueToY(5));
  });

  it("maps Illuminant C neutrals via Bradford adaptation to neutral D65 grayscales (R === G === B)", () => {
    const emptyTable = parseMunsellRenotationPython("");
    const white = convertMunsellToSrgb(emptyTable, "N 10");
    expect(white.hex).toBe("#FFFFFF");

    const midGray = convertMunsellToSrgb(emptyTable, "N 5");
    expect(midGray.hex).toBe("#797979");

    const veryDark = convertMunsellToSrgb(emptyTable, "N 1.5");
    expect(veryDark.hex.slice(1, 3)).toBe(veryDark.hex.slice(3, 5));
    expect(veryDark.hex.slice(3, 5)).toBe(veryDark.hex.slice(5, 7));

    const adaptedWhite = adaptIlluminantCToD65Bradford([0.98074, 1.0, 1.18232]);
    expect(xyzD65ToSrgbHex(adaptedWhite).hex).toBe("#FFFFFF");
  });

  it("interpolates chromatic OSA 1943 Renotation xy coordinates for 10RP 9/2.5 and 5R 4/14", () => {
    const table = parseMunsellRenotationPython(MINIMAL_RENOTATION_PYTHON);

    const sakura = convertMunsellToSrgb(table, "10RP 9/2.5");
    expect(sakura.hex).toMatch(/^#[0-9A-F]{6}$/);
    const r = Number.parseInt(sakura.hex.slice(1, 3), 16);
    const g = Number.parseInt(sakura.hex.slice(3, 5), 16);
    const b = Number.parseInt(sakura.hex.slice(5, 7), 16);
    expect(r).toBeGreaterThan(g);
    expect(r).toBeGreaterThan(230);
    expect(b).toBeGreaterThan(g);

    const vividRed = convertMunsellToSrgb(table, "5R 4/14");
    const redR = Number.parseInt(vividRed.hex.slice(1, 3), 16);
    const redG = Number.parseInt(vividRed.hex.slice(3, 5), 16);
    expect(redR).toBeGreaterThan(170);
    expect(redG).toBeLessThan(70);
  });

  it("produces clean conversions without throwing when the full dataset exists in color-values.json", () => {
    const valuesPath = path.resolve(process.cwd(), "src/data/color-values.json");
    const rawValues = JSON.parse(fs.readFileSync(valuesPath, "utf8")) as Array<{
      sourceId: string;
      hex: string;
      originalValue?: { format: string; value: string };
    }>;
    const munsellPairs = rawValues.filter(
      (v) =>
        v.sourceId === "jis-z8102-2001-munsell-renotation" ||
        v.sourceId === "jstage-jhej-ohmae-1988",
    );
    expect(munsellPairs.some((v) => v.sourceId === "jis-z8102-2001-munsell-renotation")).toBe(true);
    expect(munsellPairs.some((v) => v.sourceId === "jstage-jhej-ohmae-1988")).toBe(true);
    for (const pair of munsellPairs) {
      expect(pair.hex).toMatch(/^#[0-9A-F]{6}$/);
      expect(pair.originalValue?.format).toBe("MUNSELL");
      expect(() => parseMunsellNotation(pair.originalValue!.value)).not.toThrow();
    }
  });
});
