import { describe, expect, it } from "vitest";
import { hexToLab } from "./colorConverter";
import { deltaE2000FromHex, deltaE2000FromLab } from "./colorDifference";

/**
 * 検証条件: D50 CIELAB (CIE 1931 2°, kL=kC=kH=1)
 * 参照データ: Sharma, Wu, Dalal (2005), "The CIEDE2000 color-difference formula:
 * Implementation notes, supplementary test data, and mathematical observations"
 */
describe("colorDifference", () => {
  it("returns 0 for identical Lab and HEX colors", () => {
    expect(deltaE2000FromLab({ l: 50, a: 10, b: -20 }, { l: 50, a: 10, b: -20 })).toBe(0);
    expect(deltaE2000FromHex("#165E83", "#165e83")).toBe(0);
  });

  it("is symmetric for any two colors", () => {
    const ab = deltaE2000FromHex("#165E83", "#B91E43");
    const ba = deltaE2000FromHex("#B91E43", "#165E83");
    expect(ab).toBeCloseTo(ba, 12);
    expect(ab).toBeGreaterThan(0);
  });

  it("matches Sharma et al. (2005) Row 1 CIEDE2000 reference value", () => {
    const deltaE = deltaE2000FromLab(
      { l: 50.0, a: 2.6772, b: -79.7751 },
      { l: 50.0, a: 0.0, b: -82.7485 },
    );
    expect(deltaE).toBeCloseTo(2.0425, 4);
  });

  it("uses unified D50 Lab conversion consistently between deltaE2000FromHex and deltaE2000FromLab", () => {
    const hex1 = "#F4DEDF";
    const hex2 = "#FDD9D9";
    const fromHex = deltaE2000FromHex(hex1, hex2);
    const fromLab = deltaE2000FromLab(hexToLab(hex1), hexToLab(hex2));
    expect(fromHex).toBe(fromLab);
  });
});
