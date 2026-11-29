import { describe, expect, it } from "vitest";
import { calculateColor } from "./colorConverter";
import {
  formatColorValues,
  formatHex,
  formatHsv,
  formatRgb,
  getReadableTextColor,
} from "./colorFormatter";

describe("colorFormatter", () => {
  it("formats HEX, RGB, and HSV in unified display/copy formats", () => {
    expect(formatHex("#165e83")).toBe("#165E83");
    expect(formatRgb({ r: 22, g: 94, b: 131 })).toBe("rgb(22, 94, 131)");
    expect(formatHsv({ h: 200.4, s: 0.832, v: 0.514 })).toBe("hsv(200°, 83%, 51%)");

    const calculated = calculateColor("#165E83");
    expect(formatColorValues(calculated)).toEqual({
      hex: "#165E83",
      rgb: "rgb(22, 94, 131)",
      hsv: "hsv(200°, 83%, 51%)",
    });
  });

  it("wraps rounded hue 360° back to 0° and handles achromatic values", () => {
    expect(formatHsv({ h: 359.8, s: 0.5, v: 0.5 })).toBe("hsv(0°, 50%, 50%)");
    expect(formatHsv({ h: 0, s: 0, v: 0 })).toBe("hsv(0°, 0%, 0%)");
    expect(formatHsv({ h: 0, s: 0, v: 1 })).toBe("hsv(0°, 0%, 100%)");
  });

  it("chooses readable foreground text color based on WCAG relative luminance", () => {
    expect(getReadableTextColor({ r: 255, g: 255, b: 255 })).toBe("#111111");
    expect(getReadableTextColor({ r: 244, g: 222, b: 223 })).toBe("#111111");
    expect(getReadableTextColor({ r: 15, g: 35, b: 80 })).toBe("#FFFFFF");
    expect(getReadableTextColor({ r: 0, g: 0, b: 0 })).toBe("#FFFFFF");
  });
});
