import { describe, expect, it } from "vitest";
import { getDefaultColorRepository } from "../../data/colorRepository";
import {
  buildPalette3DPoints,
  detectWebGLSupport,
  filterPalette3DPoints,
} from "./palette3dService";

describe("palette3dService", () => {
  it("builds 3D points matching published color names, value IDs, and HEX", () => {
    const repo = getDefaultColorRepository();
    const points = buildPalette3DPoints(repo);

    expect(points.length).toBeGreaterThanOrEqual(300);
    expect(points).toHaveLength(repo.getPublishedEntries().length);
    for (const point of points) {
      expect(point.id).toBe(point.entry.color.id);
      expect(point.colorValueId).toBe(point.entry.preferredValue.value.id);
      expect(point.hex).toBe(point.entry.preferredValue.calculated.hex);
    }
  });

  it("filters 3D points by query and color family using searchColors", () => {
    const repo = getDefaultColorRepository();
    const points = buildPalette3DPoints(repo);

    const aiiroPoints = filterPalette3DPoints(repo, points, {
      query: "藍色",
      family: null,
    });
    expect(aiiroPoints.some((point) => point.entry.color.name === "藍色")).toBe(true);
    expect(aiiroPoints.length).toBeLessThan(points.length);

    const blueFamily = filterPalette3DPoints(repo, points, {
      query: "",
      family: "青",
    });
    expect(blueFamily.length).toBeGreaterThan(0);
    expect(blueFamily.length).toBeLessThan(points.length);
  });

  it("safely returns false in non-WebGL test environments without throwing", () => {
    expect(detectWebGLSupport()).toBe(false);
  });
});
