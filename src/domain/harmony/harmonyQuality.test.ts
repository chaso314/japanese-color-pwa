import { describe, expect, it } from "vitest";
import { getDefaultColorRepository } from "../../data/colorRepository";
import { analyzeHue } from "../color/hueAnalyzer";
import { selectHarmony } from "./harmonySelector";
import type { HarmonySourceItem } from "./harmonyTypes";

describe("harmonySelector empirical verification across production dataset", () => {
  it("achieves high 12-slot fulfillment, valid chroma stratification, strict hue priority, and lightness ordering across all published colors", () => {
    const repo = getDefaultColorRepository();
    const published = repo.getPublishedEntries();
    const pool: HarmonySourceItem[] = published.map((entry) => ({
      colorId: entry.color.id,
      colorValueId: entry.preferredValue.value.id,
      calculated: entry.preferredValue.calculated,
    }));

    let achromaticCount = 0;
    let lowChromaCount = 0;
    let reliableCount = 0;

    for (const item of pool) {
      const analysis = analyzeHue(item.calculated);
      if (analysis.reliability === "achromatic") {
        achromaticCount += 1;
      } else if (analysis.reliability === "low-chroma") {
        lowChromaCount += 1;
      } else {
        reliableCount += 1;
      }
    }

    expect(achromaticCount).toBeGreaterThanOrEqual(20);
    expect(lowChromaCount).toBeGreaterThanOrEqual(30);
    expect(reliableCount).toBeGreaterThanOrEqual(350);

    for (const achromaticId of ["shiro", "kuro", "nibiiro"]) {
      const entry = published.find((e) => e.color.id === achromaticId);
      expect(entry).toBeDefined();
      expect(analyzeHue(entry!.preferredValue.calculated).reliability).toBe("achromatic");
    }

    for (const lowChromaId of ["sakurairo"]) {
      const entry = published.find((e) => e.color.id === lowChromaId);
      expect(entry).toBeDefined();
      expect(analyzeHue(entry!.preferredValue.calculated).reliability).toBe("low-chroma");
    }

    for (const reliableId of ["momoiro", "aiiro", "beniiro"]) {
      const entry = published.find((e) => e.color.id === reliableId);
      expect(entry).toBeDefined();
      expect(analyzeHue(entry!.preferredValue.calculated).reliability).toBe("reliable");
    }

    let full12Count = 0;
    let filledSlots = 0;
    let totalSlots = 0;
    let lightSum = 0;
    let lightCount = 0;
    let mediumSum = 0;
    let mediumCount = 0;
    let darkSum = 0;
    let darkCount = 0;

    for (const baseItem of pool) {
      const result = selectHarmony(baseItem, pool, { seed: 1 });
      const seenColorIds = new Set<string>();
      let filledInPalette = 0;

      for (const group of result.groups) {
        for (const slot of group.slots) {
          totalSlots += 1;
          if (!slot.candidate) {
            continue;
          }
          filledSlots += 1;
          filledInPalette += 1;

          expect(seenColorIds.has(slot.candidate.colorId)).toBe(false);
          seenColorIds.add(slot.candidate.colorId);

          const resolved = repo.getColorValueById(slot.candidate.colorValueId);
          expect(resolved).toBeDefined();

          if (result.baseReliability === "reliable" && !slot.candidate.isBaseColor) {
            expect(slot.candidate.hueDistance).toBeDefined();
            expect(slot.candidate.hueDistance!).toBeLessThanOrEqual(45);
          }

          if (result.baseReliability === "reliable" && resolved) {
            const l = resolved.calculated.lab.l;
            if (slot.tier === "light") {
              lightSum += l;
              lightCount += 1;
            } else if (slot.tier === "medium") {
              mediumSum += l;
              mediumCount += 1;
            } else {
              darkSum += l;
              darkCount += 1;
            }
          }
        }
      }

      if (filledInPalette === 12) {
        full12Count += 1;
      }
    }

    const slotFillRate = filledSlots / totalSlots;
    const full12Rate = full12Count / pool.length;
    expect(slotFillRate).toBeGreaterThanOrEqual(0.99);
    expect(full12Rate).toBeGreaterThanOrEqual(0.95);

    const meanLight = lightSum / lightCount;
    const meanMedium = mediumSum / mediumCount;
    const meanDark = darkSum / darkCount;
    expect(meanLight).toBeGreaterThan(meanMedium);
    expect(meanMedium).toBeGreaterThan(meanDark);
  });

  it("produces diverse valid palettes across seeds while enforcing hueDistance <= 45° for reliable bases", () => {
    const repo = getDefaultColorRepository();
    const pool: HarmonySourceItem[] = repo.getPublishedEntries().map((entry) => ({
      colorId: entry.color.id,
      colorValueId: entry.preferredValue.value.id,
      calculated: entry.preferredValue.calculated,
    }));

    for (const baseId of ["momoiro", "aiiro", "sakurairo"]) {
      const baseItem = pool.find((item) => item.colorId === baseId)!;
      const signatures = new Set<string>();

      for (let seed = 1; seed <= 5; seed += 1) {
        const result = selectHarmony(baseItem, pool, { seed });
        const slotIds: string[] = [];
        for (const group of result.groups) {
          for (const slot of group.slots) {
            if (slot.candidate) {
              slotIds.push(slot.candidate.colorId);
              if (result.baseReliability === "reliable" && !slot.candidate.isBaseColor) {
                expect(slot.candidate.hueDistance!).toBeLessThanOrEqual(45);
              }
            }
          }
        }
        signatures.add(slotIds.join(","));
      }

      expect(signatures.size).toBeGreaterThanOrEqual(2);
    }
  });
});
