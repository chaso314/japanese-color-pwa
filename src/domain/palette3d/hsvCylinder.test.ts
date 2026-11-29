import { describe, expect, it } from "vitest";
import { getDefaultColorRepository } from "../../data/colorRepository";
import {
  distance3D,
  findNearest3DNeighbors,
  HSV_CYLINDER_CONFIG,
  hsvToCylinderPosition,
} from "./hsvCylinder";

describe("hsvCylinder", () => {
  it("maps boundary HSV coordinates onto the cylinder (H=angle, S=radius, V=height)", () => {
    const halfH = HSV_CYLINDER_CONFIG.height / 2;
    const rad = HSV_CYLINDER_CONFIG.radius;

    // Achromatic colors stay on center axis (x=0, z=0)
    const black = hsvToCylinderPosition({ h: 0, s: 0, v: 0 });
    expect(black).toEqual({ x: 0, y: -halfH, z: 0 });

    const white = hsvToCylinderPosition({ h: 210, s: 0, v: 1 });
    expect(white).toEqual({ x: 0, y: halfH, z: 0 });

    // H=0°, S=1, V=0.5 -> (+radius, 0, 0)
    const redMid = hsvToCylinderPosition({ h: 0, s: 1, v: 0.5 });
    expect(redMid.x).toBeCloseTo(rad, 6);
    expect(redMid.y).toBeCloseTo(0, 6);
    expect(redMid.z).toBeCloseTo(0, 6);

    // H=90°, S=1, V=1 -> (0, +halfH, +radius)
    const ninety = hsvToCylinderPosition({ h: 90, s: 1, v: 1 });
    expect(ninety.x).toBeCloseTo(0, 6);
    expect(ninety.y).toBeCloseTo(halfH, 6);
    expect(ninety.z).toBeCloseTo(rad, 6);

    // H=180°, S=0.5, V=0 -> (-radius*0.5, -halfH, 0)
    const cyanHalf = hsvToCylinderPosition({ h: 180, s: 0.5, v: 0 });
    expect(cyanHalf.x).toBeCloseTo(-rad * 0.5, 6);
    expect(cyanHalf.y).toBeCloseTo(-halfH, 6);
    expect(cyanHalf.z).toBeCloseTo(0, 6);
  });

  it("maps all published Japanese colors into finite cylinder bounds", () => {
    const repo = getDefaultColorRepository();
    const entries = repo.getPublishedEntries();
    expect(entries.length).toBeGreaterThanOrEqual(300);
    expect(entries).toHaveLength(repo.getDatasetVersion().colorCount);

    const halfH = HSV_CYLINDER_CONFIG.height / 2;
    for (const entry of entries) {
      const pos = hsvToCylinderPosition(entry.preferredValue.calculated.hsv);
      expect(Number.isFinite(pos.x)).toBe(true);
      expect(Number.isFinite(pos.y)).toBe(true);
      expect(Number.isFinite(pos.z)).toBe(true);
      expect(Math.hypot(pos.x, pos.z)).toBeLessThanOrEqual(HSV_CYLINDER_CONFIG.radius + 1e-6);
      expect(pos.y).toBeGreaterThanOrEqual(-halfH - 1e-6);
      expect(pos.y).toBeLessThanOrEqual(halfH + 1e-6);
    }
  });

  it("finds nearest 3D neighbors sorted by Euclidean distance excluding self", () => {
    const items = [
      { id: "center", position: { x: 0, y: 0, z: 0 } },
      { id: "far", position: { x: 2, y: 2, z: 2 } },
      { id: "near-1", position: { x: 0.2, y: 0, z: 0 } },
      { id: "near-2", position: { x: 0, y: 0.5, z: 0 } },
    ] as const;

    const neighbors = findNearest3DNeighbors(items, "center", 2);
    expect(neighbors).toHaveLength(2);
    expect(neighbors.map((n) => n.item.id)).toEqual(["near-1", "near-2"]);
    expect(neighbors[0]?.distance).toBeCloseTo(distance3D(items[0].position, items[2].position), 6);
    expect(neighbors.some((n) => n.item.id === "center")).toBe(false);
  });
});
