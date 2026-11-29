import { describe, expect, it } from "vitest";
import {
  capitalizeRomanized,
  formatColorPrimaryName,
  formatColorSecondaryName,
  getColorDescription,
} from "./colorDisplay";

describe("colorDisplay i18n helpers", () => {
  const sampleColor = {
    name: "桜色",
    reading: "さくらいろ",
    romanizedName: "sakurairo",
    englishName: "Cherry blossom pink",
    description: "桜の花びらを思わせる、ごく淡く上品な赤みの色。",
    englishDescription: "A very pale, refined pinkish red reminiscent of cherry blossom petals.",
  };

  it("capitalizes romanized color names safely", () => {
    expect(capitalizeRomanized("sakurairo")).toBe("Sakurairo");
    expect(capitalizeRomanized("tokiha-iro")).toBe("Tokiha-iro");
    expect(capitalizeRomanized(undefined)).toBeUndefined();
    expect(capitalizeRomanized("  ")).toBeUndefined();
  });

  it("preserves Japanese name/reading/description unchanged in ja locale", () => {
    expect(formatColorPrimaryName(sampleColor, "ja")).toBe("桜色");
    expect(formatColorSecondaryName(sampleColor, "ja")).toBe("さくらいろ");
    expect(getColorDescription(sampleColor, "ja")).toBe(sampleColor.description);
  });

  it("formats Romanized (Kanji) primary and English gloss secondary in en locale", () => {
    expect(formatColorPrimaryName(sampleColor, "en")).toBe("Sakurairo (桜色)");
    expect(formatColorSecondaryName(sampleColor, "en")).toBe("Cherry blossom pink");
    expect(getColorDescription(sampleColor, "en")).toBe(sampleColor.englishDescription);
  });

  it("falls back cleanly when romanizedName or englishDescription is absent", () => {
    const minimal: {
      name: string;
      reading?: string;
      romanizedName?: string;
      englishName?: string;
      description: string;
      englishDescription?: string;
    } = {
      name: "秘色",
      description: "青磁のような澄んだ青緑色。",
    };
    expect(formatColorPrimaryName(minimal, "en")).toBe("秘色");
    expect(formatColorSecondaryName(minimal, "en")).toBeUndefined();
    expect(getColorDescription(minimal, "en")).toBe("青磁のような澄んだ青緑色。");
  });
});
