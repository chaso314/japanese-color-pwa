import { describe, expect, it } from "vitest";
import {
  capitalizeRomanized,
  formatColorPrimaryName,
  formatColorSecondaryName,
  formatTagLabel,
  formatValueConversionNote,
  formatValueNotes,
  getColorDescription,
  getColorOrigin,
  getSourceAuthorPublisher,
  getSourceLicenseTerms,
  getSourceTitle,
} from "./colorDisplay";

describe("colorDisplay i18n helpers", () => {
  const sampleColor = {
    name: "桜色",
    reading: "さくらいろ",
    romanizedName: "sakurairo",
    englishName: "Cherry blossom pink",
    description: "桜の花びらを思わせる、ごく淡く上品な赤みの色。",
    englishDescription: "A very pale, refined pinkish red reminiscent of cherry blossom petals.",
    origin: "山桜などの花びらの色名に由来。",
    englishOrigin: "Named after the delicate petals of mountain cherry blossoms (yamazakura).",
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

  it("localizes origin, tags, source metadata, conversion notes, and value notes cleanly", () => {
    expect(getColorOrigin(sampleColor, "ja")).toBe("山桜などの花びらの色名に由来。");
    expect(getColorOrigin(sampleColor, "en")).toBe(sampleColor.englishOrigin);
    expect(formatTagLabel("襲色目", "ja")).toBe("襲色目");
    expect(formatTagLabel("襲色目", "en")).toBe("Kasane-no-Irome");

    const source = {
      title: "季節の変化に伴う『かさねの色目』の色及び配色の変化",
      englishTitle: 'Color Variations in "Kasane-no-Irome" (Ohmae, 1988)',
      author: "大前 絵里",
      englishAuthor: "Eri Ohmae",
      publisher: "日本家政学会",
      englishPublisher: "Japan Society of Home Economics (J-STAGE)",
      license: "J-STAGE Open Access",
      englishLicense: "J-STAGE Open Access",
      usageTerms: "日本語利用条件",
      englishUsageTerms: "English usage terms",
    };

    expect(getSourceTitle(source, "ja")).toBe(source.title);
    expect(getSourceTitle(source, "en")).toBe(source.englishTitle);
    expect(getSourceAuthorPublisher(source, "en")).toBe(
      "Eri Ohmae / Japan Society of Home Economics (J-STAGE)",
    );
    expect(getSourceLicenseTerms(source, "en")).toBe("J-STAGE Open Access — English usage terms");

    expect(
      formatValueConversionNote(
        {
          conversionNote:
            "OSA 1943 Munsell Renotation (all.dat) + ASTM D1535 + Illuminant C→D65 (Bradford) → sRGB（sRGB色域外クリップ）",
        },
        "en",
      ),
    ).toBe(
      "OSA 1943 Munsell Renotation (all.dat) + ASTM D1535 + Illuminant C→D65 (Bradford) → sRGB (clipped to sRGB gamut)",
    );
    expect(formatValueNotes({ notes: "Wikidata Q11660965（青2号、CC0 1.0）掲載値" }, "en")).toBe(
      "Wikidata entity Q11660965 (CC0 1.0)",
    );
    expect(
      formatValueNotes({ notes: "Wikidata Q797351（青緑 / blue-green、CC0 1.0）掲載値" }, "en"),
    ).toBe("Wikidata entity Q797351 (blue-green, CC0 1.0)");
  });
});
