import { describe, expect, it } from "vitest";
import {
  calculateColor,
  hexToHsv,
  hexToLab,
  hexToRgb,
  labToHex,
  rgbToHex,
  rgbToLab,
} from "./colorConverter";
import { COLOR_SPACE_CONDITION } from "./colorTypes";

/**
 * 変換条件: sRGB (D65) <-> CIELAB (D50, CIE 1931 2°, Bradford色順応) via colorjs.io
 */
describe("colorConverter", () => {
  it("declares unified D50 Lab color space conditions", () => {
    expect(COLOR_SPACE_CONDITION.whitePoint).toBe("D50");
    expect(COLOR_SPACE_CONDITION.labSpace).toBe("lab");
    expect(COLOR_SPACE_CONDITION.deltaEMethod).toBe("CIEDE2000");
  });

  it("converts primary and grayscale colors accurately between HEX and RGB", () => {
    const samples: ReadonlyArray<readonly [string, { r: number; g: number; b: number }]> = [
      ["#000000", { r: 0, g: 0, b: 0 }],
      ["#FFFFFF", { r: 255, g: 255, b: 255 }],
      ["#FF0000", { r: 255, g: 0, b: 0 }],
      ["#00FF00", { r: 0, g: 255, b: 0 }],
      ["#0000FF", { r: 0, g: 0, b: 255 }],
      ["#808080", { r: 128, g: 128, b: 128 }],
      ["#165E83", { r: 22, g: 94, b: 131 }],
    ];

    for (const [hex, expectedRgb] of samples) {
      const rgb = hexToRgb(hex.toLowerCase());
      expect(rgb).toEqual(expectedRgb);
      expect(rgbToHex(rgb)).toBe(hex);
    }
  });

  it("produces normalized HSV without NaN for achromatic and boundary colors", () => {
    const blackHsv = hexToHsv("#000000");
    expect(blackHsv).toEqual({ h: 0, s: 0, v: 0 });
    expect(Number.isNaN(blackHsv.h)).toBe(false);

    const whiteHsv = hexToHsv("#FFFFFF");
    expect(whiteHsv).toEqual({ h: 0, s: 0, v: 1 });

    const grayHsv = hexToHsv("#808080");
    expect(grayHsv.h).toBe(0);
    expect(grayHsv.s).toBe(0);
    expect(grayHsv.v).toBeCloseTo(128 / 255, 5);

    const redHsv = hexToHsv("#FF0000");
    expect(redHsv).toEqual({ h: 0, s: 1, v: 1 });

    const greenHsv = hexToHsv("#00FF00");
    expect(greenHsv).toEqual({ h: 120, s: 1, v: 1 });

    const blueHsv = hexToHsv("#0000FF");
    expect(blueHsv).toEqual({ h: 240, s: 1, v: 1 });

    const near360Hsv = hexToHsv("#FF0004");
    expect(near360Hsv.h).toBeGreaterThanOrEqual(358);
    expect(near360Hsv.h).toBeLessThan(360);
  });

  it("converts sRGB HEX to D50 Lab and round-trips within 8-bit quantization tolerance", () => {
    const testHexes = [
      "#000000",
      "#FFFFFF",
      "#FF0000",
      "#00FF00",
      "#0000FF",
      "#808080",
      "#888E85", // low chroma
      "#FF0008", // near hue 360 boundary
      "#165E83",
    ];

    for (const hex of testHexes) {
      const lab = hexToLab(hex);
      const roundTripped = labToHex(lab);
      expect(roundTripped).toBe(hex);
    }

    const whiteLab = hexToLab("#FFFFFF");
    expect(whiteLab.l).toBeCloseTo(100, 3);
    expect(whiteLab.a).toBeCloseTo(0, 3);
    expect(whiteLab.b).toBeCloseTo(0, 3);

    const blackLab = hexToLab("#000000");
    expect(blackLab).toEqual({ l: 0, a: 0, b: 0 });
  });

  it("handles out-of-gamut Lab values safely in labToHex", () => {
    const clipped = labToHex({ l: 90, a: -100, b: 80 });
    expect(clipped).toMatch(/^#[0-9A-F]{6}$/);

    const cssMapped = labToHex({ l: 90, a: -100, b: 80 }, { gamutMethod: "css" });
    expect(cssMapped).toMatch(/^#[0-9A-F]{6}$/);
  });

  it("calculates complete CalculatedColor structure and rejects invalid HEX", () => {
    const calc = calculateColor("#165e83");
    expect(calc.hex).toBe("#165E83");
    expect(calc.rgb).toEqual({ r: 22, g: 94, b: 131 });
    expect(calc.hsv.h).toBeGreaterThan(190);
    expect(calc.hsv.h).toBeLessThan(210);
    expect(calc.lab.l).toBeGreaterThan(30);
    expect(calc.lab.l).toBeLessThan(45);

    expect(() => hexToRgb("#12345")).toThrowError();
    expect(() => hexToHsv("invalid")).toThrowError();
    expect(() => hexToLab("#12345678")).toThrowError();
  });

  it("converts RGB directly to the same D50 Lab values as hexToLab", () => {
    const rgbLab = rgbToLab({ r: 201, g: 23, b: 30 });
    const hexLab = hexToLab("#C9171E");
    expect(rgbLab.l).toBeCloseTo(hexLab.l, 6);
    expect(rgbLab.a).toBeCloseTo(hexLab.a, 6);
    expect(rgbLab.b).toBeCloseTo(hexLab.b, 6);
  });
});
