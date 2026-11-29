import { describe, expect, it } from "vitest";
import { hexToRgb } from "../color/colorConverter";
import { deltaE2000FromLab } from "../color/colorDifference";
import { extractColorClusters } from "./clustering";
import { compositeOverWhite, sampleRgbaBuffer } from "./imageSampler";

function createSolidBuffer(
  width: number,
  height: number,
  rgba: readonly [number, number, number, number],
): Uint8ClampedArray {
  const buf = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    const offset = i * 4;
    buf[offset] = rgba[0];
    buf[offset + 1] = rgba[1];
    buf[offset + 2] = rgba[2];
    buf[offset + 3] = rgba[3];
  }
  return buf;
}

function createStripedBuffer(
  width: number,
  height: number,
  bands: ReadonlyArray<{ readonly ratio: number; readonly hex: string }>,
): Uint8ClampedArray {
  const buf = new Uint8ClampedArray(width * height * 4);
  const totalPixels = width * height;
  const rgbs = bands.map((band) => ({
    ratio: band.ratio,
    rgb: hexToRgb(band.hex),
  }));

  let cursor = 0;
  for (let b = 0; b < rgbs.length; b += 1) {
    const band = rgbs[b]!;
    const end =
      b === rgbs.length - 1
        ? totalPixels
        : Math.min(totalPixels, cursor + Math.round(totalPixels * band.ratio));
    for (let p = cursor; p < end; p += 1) {
      const offset = p * 4;
      buf[offset] = band.rgb.r;
      buf[offset + 1] = band.rgb.g;
      buf[offset + 2] = band.rgb.b;
      buf[offset + 3] = 255;
    }
    cursor = end;
  }

  return buf;
}

describe("image extraction domain", () => {
  it("extracts a single cluster for a solid color image without over-splitting", () => {
    const rgb = hexToRgb("#C9171E");
    const rgba = createSolidBuffer(20, 20, [rgb.r, rgb.g, rgb.b, 255]);
    const sampling = sampleRgbaBuffer(rgba, 20, 20);
    const result = extractColorClusters(sampling);

    expect(result.clusters).toHaveLength(1);
    expect(result.clusters[0]?.representativeHex).toBe("#C9171E");
    expect(result.clusters[0]?.medoidHex).toBe("#C9171E");
    expect(result.clusters[0]?.ratio).toBeCloseTo(1, 6);
    expect(result.ignoredTransparentPixelCount).toBe(0);
  });

  it("extracts 2 clusters for a 50:50 two-color image", () => {
    const rgba = createStripedBuffer(20, 20, [
      { ratio: 0.5, hex: "#C9171E" },
      { ratio: 0.5, hex: "#165E83" },
    ]);
    const sampling = sampleRgbaBuffer(rgba, 20, 20);
    const result = extractColorClusters(sampling);

    expect(result.clusters).toHaveLength(2);
    const hexes = result.clusters.map((c) => c.representativeHex).sort();
    expect(hexes).toEqual(["#165E83", "#C9171E"]);
    expect(result.clusters[0]?.ratio).toBeCloseTo(0.5, 2);
    expect(result.clusters[1]?.ratio).toBeCloseTo(0.5, 2);
  });

  it("ranks 3 distinct colors (50:30:20) in descending order of occupancy", () => {
    const rgba = createStripedBuffer(20, 50, [
      { ratio: 0.5, hex: "#165E83" },
      { ratio: 0.3, hex: "#F8B500" },
      { ratio: 0.2, hex: "#C9171E" },
    ]);
    const sampling = sampleRgbaBuffer(rgba, 20, 50);
    const result = extractColorClusters(sampling);

    expect(result.clusters).toHaveLength(3);
    expect(result.clusters[0]?.representativeHex).toBe("#165E83");
    expect(result.clusters[0]?.ratio).toBeCloseTo(0.5, 2);
    expect(result.clusters[1]?.representativeHex).toBe("#F8B500");
    expect(result.clusters[1]?.ratio).toBeCloseTo(0.3, 2);
    expect(result.clusters[2]?.representativeHex).toBe("#C9171E");
    expect(result.clusters[2]?.ratio).toBeCloseTo(0.2, 2);
  });

  it("preserves a small 4% high-contrast accent color alongside dominant background", () => {
    const rgba = createStripedBuffer(25, 40, [
      { ratio: 0.96, hex: "#FFFFFF" },
      { ratio: 0.04, hex: "#C9171E" },
    ]);
    const sampling = sampleRgbaBuffer(rgba, 25, 40);
    const result = extractColorClusters(sampling);

    expect(result.clusters).toHaveLength(2);
    expect(result.clusters[0]?.representativeHex).toBe("#FFFFFF");
    expect(result.clusters[1]?.representativeHex).toBe("#C9171E");
    expect(result.clusters[1]?.ratio).toBeCloseTo(0.04, 2);
  });

  it("merges perceptually close clusters within ΔE00 < 5", () => {
    const rgba = createStripedBuffer(20, 20, [
      { ratio: 0.5, hex: "#165E83" },
      { ratio: 0.5, hex: "#176085" },
    ]);
    const sampling = sampleRgbaBuffer(rgba, 20, 20);
    const result = extractColorClusters(sampling);

    expect(result.clusters).toHaveLength(1);
    expect(result.clusters[0]?.ratio).toBeCloseTo(1, 6);
  });

  it("resists noisy outliers using weighted Lab median and picks an actual pixel medoid", () => {
    // 90% #165E83, 8% #196288 (close shade), 2% #1C658B (slightly shifted)
    const rgba = createStripedBuffer(20, 25, [
      { ratio: 0.9, hex: "#165E83" },
      { ratio: 0.08, hex: "#196288" },
      { ratio: 0.02, hex: "#F8B500" },
    ]);
    const sampling = sampleRgbaBuffer(rgba, 20, 25);
    const result = extractColorClusters(sampling);

    const dominant = result.clusters[0]!;
    expect(dominant.representativeHex).toBe("#165E83");
    expect(["#165E83", "#196288"]).toContain(dominant.medoidHex);
    expect(deltaE2000FromLab(dominant.medoidLab, dominant.representativeLab)).toBeLessThan(3);
  });

  it("excludes alpha < 128 pixels and composites 128 <= alpha < 255 over white", () => {
    const width = 4;
    const height = 1;
    const rgba = new Uint8ClampedArray([
      201,
      23,
      30,
      0, // ignored (alpha 0)
      201,
      23,
      30,
      127, // ignored (alpha 127)
      0,
      0,
      0,
      128, // included, composited over white -> ~127 gray
      22,
      94,
      131,
      255, // included as-is
    ]);
    const sampling = sampleRgbaBuffer(rgba, width, height);

    expect(sampling.ignoredTransparentPixelCount).toBe(2);
    expect(sampling.validPixelCount).toBe(2);

    const composited = compositeOverWhite(0, 0, 0, 128);
    expect(composited.r).toBeGreaterThan(120);
    expect(composited.r).toBeLessThan(135);

    const result = extractColorClusters(sampling);
    expect(result.clusters).toHaveLength(2);
  });

  it("returns empty clusters when all pixels are transparent", () => {
    const rgba = createSolidBuffer(10, 10, [201, 23, 30, 50]);
    const sampling = sampleRgbaBuffer(rgba, 10, 10);
    const result = extractColorClusters(sampling);

    expect(result.clusters).toEqual([]);
    expect(result.validPixelCount).toBe(0);
    expect(result.ignoredTransparentPixelCount).toBe(100);
  });

  it("restricts extraction to the selected normalized rectangle", () => {
    const width = 20;
    const height = 10;
    const rgba = new Uint8ClampedArray(width * height * 4);
    const leftRgb = hexToRgb("#C9171E");
    const rightRgb = hexToRgb("#165E83");

    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const rgb = x < 10 ? leftRgb : rightRgb;
        const offset = (y * width + x) * 4;
        rgba[offset] = rgb.r;
        rgba[offset + 1] = rgb.g;
        rgba[offset + 2] = rgb.b;
        rgba[offset + 3] = 255;
      }
    }

    const sampling = sampleRgbaBuffer(rgba, width, height, {
      rect: { x: 0.5, y: 0, width: 0.5, height: 1 },
    });
    const result = extractColorClusters(sampling);

    expect(result.clusters).toHaveLength(1);
    expect(result.clusters[0]?.representativeHex).toBe("#165E83");
  });

  it("caps sampled pixels at maxSamples=10000 and is deterministic for the same seed", () => {
    const rgba = createStripedBuffer(200, 200, [
      { ratio: 0.4, hex: "#165E83" },
      { ratio: 0.35, hex: "#C9171E" },
      { ratio: 0.25, hex: "#F8B500" },
    ]);

    const sampling = sampleRgbaBuffer(rgba, 200, 200);
    expect(sampling.regionPixelCount).toBe(40_000);
    expect(sampling.validPixelCount).toBeLessThanOrEqual(10_000);
    expect(sampling.validPixelCount).toBeGreaterThan(9_000);

    const run1 = extractColorClusters(sampling, { seed: 42 });
    const run2 = extractColorClusters(sampling, { seed: 42 });

    expect(run1.clusters.map((c) => c.representativeHex)).toEqual(
      run2.clusters.map((c) => c.representativeHex),
    );
    expect(run1.clusters.map((c) => c.pixelCount)).toEqual(run2.clusters.map((c) => c.pixelCount));
  });
});
