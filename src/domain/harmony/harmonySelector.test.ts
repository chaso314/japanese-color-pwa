import { describe, expect, it } from "vitest";
import { calculateColor } from "../color/colorConverter";
import { classifyLightnessTier, selectHarmony } from "./harmonySelector";
import type { HarmonySourceItem } from "./harmonyTypes";

function makeItem(id: string, hex: string): HarmonySourceItem {
  return {
    colorId: id,
    colorValueId: `${id}-val`,
    calculated: calculateColor(hex),
  };
}

describe("harmonySelector", () => {
  it("classifies lightness tiers around L* = 45 and 65", () => {
    expect(classifyLightnessTier(80)).toBe("light");
    expect(classifyLightnessTier(65)).toBe("light");
    expect(classifyLightnessTier(64.9)).toBe("medium");
    expect(classifyLightnessTier(45)).toBe("medium");
    expect(classifyLightnessTier(44.9)).toBe("dark");
    expect(classifyLightnessTier(15)).toBe("dark");
  });

  it("computes 4 directional hue targets including 0/360 wrapping and fixes base color in its tier", () => {
    // 赤系 (hue 0° 付近)
    const base = makeItem("base-red", "#D3381C");
    const pool: HarmonySourceItem[] = [
      base,
      makeItem("red-light", "#F2A090"),
      makeItem("red-medium", "#C84B31"),
      makeItem("red-dark", "#7A1E10"),
      makeItem("green-light", "#A6E3A1"),
      makeItem("green-medium", "#3DA844"),
      makeItem("green-dark", "#1A5E20"),
      makeItem("blue-light", "#99B3FF"),
      makeItem("blue-medium", "#3355CC"),
      makeItem("blue-dark", "#142466"),
      makeItem("cyan-light", "#8FE8E8"),
      makeItem("cyan-medium", "#1EA6A6"),
      makeItem("cyan-dark", "#0D5959"),
    ];

    const result = selectHarmony(base, pool, { seed: 7 });
    expect(result.baseReliability).toBe("reliable");
    expect(result.groups).toHaveLength(4);

    const baseGroup = result.groups[0]!;
    expect(baseGroup.direction).toBe("base");
    const baseSlot = baseGroup.slots.find((s) => s.candidate?.isBaseColor);
    expect(baseSlot?.candidate?.colorId).toBe("base-red");

    const plus120 = result.groups[1]!;
    const minus120 = result.groups[2]!;
    const complement = result.groups[3]!;
    expect(plus120.targetHue).toBeCloseTo((result.baseHue + 120) % 360, 5);
    expect(minus120.targetHue).toBeCloseTo((result.baseHue + 240) % 360, 5);
    expect(complement.targetHue).toBeCloseTo((result.baseHue + 180) % 360, 5);

    // 全選択色がプール内に存在し重複がないこと
    const chosenIds = result.groups
      .flatMap((g) => g.slots)
      .map((s) => s.candidate?.colorId)
      .filter((id): id is string => id !== undefined);
    const poolIds = new Set(pool.map((p) => p.colorId));
    for (const id of chosenIds) {
      expect(poolIds.has(id)).toBe(true);
    }
    expect(new Set(chosenIds).size).toBe(chosenIds.length);
  });

  it("prioritizes smaller hue distance over smaller deltaE00", () => {
    // 基準色: 純青付近 (HSV H=240°) → 補色ターゲットは 60° (黄)
    const base = makeItem("base-blue", "#2040C0");
    // 補色 (60°) に非常に近い黄 (H=60°, L*~55) だが base からは遠い ΔE00
    const exactHueMatch = makeItem("yellow-exact-hue", "#999900");
    // 目標60°から少しズレている (H=90°) が、くすんでいて ΔE00 が比較的小さい候補
    const closerDeltaEOffHue = makeItem("olive-off-hue", "#6B8040");

    const result = selectHarmony(base, [base, exactHueMatch, closerDeltaEOffHue], {
      seed: 1,
      randomPoolSize: 1,
    });

    const complementGroup = result.groups.find((g) => g.direction === "complement");
    const pickedIds = complementGroup?.slots
      .map((s) => s.candidate?.colorId)
      .filter((id): id is string => id !== undefined);
    expect(pickedIds).toContain("yellow-exact-hue");
  });

  it("never synthesizes artificial colors and marks missing slots explicitly", () => {
    const base = makeItem("only-base", "#B91E43");
    const result = selectHarmony(base, [base], { seed: 1 });

    const slots = result.groups.flatMap((g) => g.slots);
    const filled = slots.filter((s) => s.candidate !== null);
    const missing = slots.filter((s) => s.candidate === null);

    expect(filled).toHaveLength(1);
    expect(filled[0]?.candidate?.colorId).toBe("only-base");
    expect(missing).toHaveLength(11);
    for (const slot of missing) {
      expect(slot.missingReason).toBeTruthy();
    }
  });

  it("handles achromatic and low-chroma base colors with reference notes and fallback selection", () => {
    const grayBase = makeItem("gray-base", "#808080");
    const pool = [
      grayBase,
      makeItem("white", "#F2F2F2"),
      makeItem("black", "#1A1A1A"),
      makeItem("vivid-red", "#FF0000"),
    ];

    const achromaticResult = selectHarmony(grayBase, pool, { seed: 1, randomPoolSize: 1 });
    expect(achromaticResult.baseReliability).toBe("achromatic");
    for (const group of achromaticResult.groups) {
      expect(group.hueReferenceOnly).toBe(true);
      expect(group.targetHue).toBeUndefined();
      expect(group.referenceNote).toBeTruthy();
      for (const slot of group.slots) {
        // 無彩色基準のときは鮮やかな赤を安易に選ばない
        expect(slot.candidate?.colorId).not.toBe("vivid-red");
      }
    }

    // 低彩度（5 <= C*ab < 12）の代表色: 利休鼠 #888E85 等
    const lowChromaBase = makeItem("low-chroma", "#98A094");
    const lowResult = selectHarmony(lowChromaBase, [lowChromaBase, ...pool], {
      seed: 1,
      randomPoolSize: 1,
    });
    expect(["low-chroma", "achromatic"]).toContain(lowResult.baseReliability);
    expect(lowResult.groups[0]?.hueReferenceOnly).toBe(true);
  });

  it("is reproducible with the same seed and varies across different seeds when multiple candidates exist", () => {
    const base = makeItem("base-red", "#B91E43");
    const pool = [
      base,
      makeItem("comp-1", "#209070"),
      makeItem("comp-2", "#228E6E"),
      makeItem("comp-3", "#248C6C"),
      makeItem("comp-4", "#1E9272"),
    ];

    const run1 = selectHarmony(base, pool, { seed: 101, randomPoolSize: 4 });
    const run2 = selectHarmony(base, pool, { seed: 101, randomPoolSize: 4 });
    expect(run1).toEqual(run2);

    const pickedSet = new Set<string>();
    for (let s = 1; s <= 15; s += 1) {
      const r = selectHarmony(base, pool, { seed: s, randomPoolSize: 4 });
      const compGroup = r.groups.find((g) => g.direction === "complement");
      const med = compGroup?.slots.find((slot) => slot.tier === "medium")?.candidate?.colorId;
      if (med) {
        pickedSet.add(med);
      }
    }
    expect(pickedSet.size).toBeGreaterThan(1);
  });
});
