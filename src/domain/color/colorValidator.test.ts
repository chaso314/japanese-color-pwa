import { describe, expect, it } from "vitest";
import { assertValidRgb, isValidHex, normalizeHex } from "./colorValidator";

describe("colorValidator", () => {
  it("validates strict #RRGGBB HEX strings", () => {
    expect(isValidHex("#000000")).toBe(true);
    expect(isValidHex("#abcdef")).toBe(true);
    expect(isValidHex("#165E83")).toBe(true);

    expect(isValidHex("165E83")).toBe(false);
    expect(isValidHex("#FFF")).toBe(false);
    expect(isValidHex("#165E83FF")).toBe(false);
    expect(isValidHex("#165E8G")).toBe(false);
    expect(isValidHex("")).toBe(false);
  });

  it("normalizes lowercase HEX to uppercase #RRGGBB and throws on invalid input", () => {
    expect(normalizeHex("#165e83")).toBe("#165E83");
    expect(normalizeHex("#ff00aa")).toBe("#FF00AA");
    expect(() => normalizeHex("#fff")).toThrowError(/Invalid HEX color/);
    expect(() => normalizeHex("#12345678")).toThrowError(/Invalid HEX color/);
  });

  it("validates 8-bit integer RGB channels", () => {
    expect(() => assertValidRgb({ r: 0, g: 128, b: 255 })).not.toThrow();
    expect(() => assertValidRgb({ r: -1, g: 0, b: 0 })).toThrowError(/Invalid RGB channel/);
    expect(() => assertValidRgb({ r: 0, g: 256, b: 0 })).toThrowError(/Invalid RGB channel/);
    expect(() => assertValidRgb({ r: 0, g: 0, b: 12.5 })).toThrowError(/Invalid RGB channel/);
    expect(() => assertValidRgb({ r: Number.NaN, g: 0, b: 0 })).toThrowError(/Invalid RGB channel/);
  });
});
