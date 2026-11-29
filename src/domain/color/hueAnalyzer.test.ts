import { describe, expect, it } from "vitest";
import {
  analyzeHue,
  calculateChroma,
  classifyHueReliability,
  hueDistance,
  normalizeHue,
} from "./hueAnalyzer";

describe("hueAnalyzer", () => {
  it("normalizes hue angles into [0, 360)", () => {
    expect(normalizeHue(0)).toBe(0);
    expect(normalizeHue(-0)).toBe(0);
    expect(Object.is(normalizeHue(-0), -0)).toBe(false);
    expect(normalizeHue(360)).toBe(0);
    expect(normalizeHue(725)).toBe(5);
    expect(normalizeHue(-30)).toBe(330);
    expect(normalizeHue(Number.NaN)).toBe(0);
  });

  it("computes circular hue distance accurately across 0/360 and harmony targets", () => {
    expect(hueDistance(359, 1)).toBe(2);
    expect(hueDistance(1, 359)).toBe(2);
    expect(hueDistance(0, 360)).toBe(0);
    expect(hueDistance(10, 130)).toBe(120);
    expect(hueDistance(10, 250)).toBe(120);
    expect(hueDistance(350, 170)).toBe(180);
    expect(hueDistance(0, 180)).toBe(180);
  });

  it("calculates Lab chroma C*ab = sqrt(a^2 + b^2)", () => {
    expect(calculateChroma({ l: 50, a: 0, b: 0 })).toBe(0);
    expect(calculateChroma({ l: 50, a: 3, b: 4 })).toBe(5);
    expect(calculateChroma({ l: 50, a: -6, b: 8 })).toBe(10);
  });

  it("classifies hue reliability at C*ab boundary values (5 and 12)", () => {
    expect(classifyHueReliability(0)).toBe("achromatic");
    expect(classifyHueReliability(4.999)).toBe("achromatic");
    expect(classifyHueReliability(5)).toBe("low-chroma");
    expect(classifyHueReliability(11.999)).toBe("low-chroma");
    expect(classifyHueReliability(12)).toBe("reliable");
    expect(classifyHueReliability(60)).toBe("reliable");
  });

  it("analyzes hue reliability from CalculatedColor fields", () => {
    const achromatic = analyzeHue({
      hsv: { h: 120, s: 0.02, v: 0.5 },
      lab: { l: 50, a: 2, b: 2 },
    });
    expect(achromatic.reliability).toBe("achromatic");

    const reliable = analyzeHue({
      hsv: { h: 365, s: 0.7, v: 0.6 },
      lab: { l: 50, a: 12, b: 0 },
    });
    expect(reliable.hue).toBe(5);
    expect(reliable.chroma).toBe(12);
    expect(reliable.reliability).toBe("reliable");
  });
});
