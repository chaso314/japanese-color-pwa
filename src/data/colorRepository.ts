import { calculateColor } from "../domain/color/colorConverter";
import type { CalculatedColor } from "../domain/color/colorTypes";
import rawColorValues from "./color-values.json";
import rawColors from "./colors.json";
import rawDatasetVersion from "./dataset-version.json";
import rawSources from "./sources.json";
import {
  type ColorSource,
  type ColorValue,
  type DatasetVersion,
  type JapaneseColor,
  type RawColorDataset,
  validateColorDataset,
} from "./schemas/colorDataSchema";

export interface ColorValueWithSource {
  value: ColorValue;
  source: ColorSource;
  calculated: CalculatedColor;
}

export interface ColorEntry {
  color: JapaneseColor;
  preferredValue: ColorValueWithSource;
  allValues: readonly ColorValueWithSource[];
}

export interface ColorRepository {
  getDatasetVersion(): DatasetVersion;
  getAllColors(): readonly JapaneseColor[];
  getPublishedEntries(): readonly ColorEntry[];
  getColorById(colorId: string): JapaneseColor | undefined;
  getColorValueById(colorValueId: string): ColorValueWithSource | undefined;
  getValuesByColorId(colorId: string): readonly ColorValueWithSource[];
  getSourceById(sourceId: string): ColorSource | undefined;
  getAllSources(): readonly ColorSource[];
}

/**
 * 生データセットを検証し、検索・参照用の不変 Repository インスタンスを生成する。
 */
export function createColorRepository(rawDataset: RawColorDataset): ColorRepository {
  const validated = validateColorDataset(rawDataset);

  const colorById = new Map<string, JapaneseColor>();
  for (const color of validated.colors) {
    colorById.set(color.id, color);
  }

  const sourceById = new Map<string, ColorSource>();
  for (const source of validated.sources) {
    sourceById.set(source.id, source);
  }

  const valuesByColorId = new Map<string, ColorValueWithSource[]>();
  const valueById = new Map<string, ColorValueWithSource>();

  for (const value of validated.colorValues) {
    const source = sourceById.get(value.sourceId);
    if (!source) {
      throw new Error(`Missing source "${value.sourceId}" after dataset validation`);
    }
    const enriched: ColorValueWithSource = {
      value,
      source,
      calculated: calculateColor(value.hex),
    };
    valueById.set(value.id, enriched);
    const bucket = valuesByColorId.get(value.colorId);
    if (bucket) {
      bucket.push(enriched);
    } else {
      valuesByColorId.set(value.colorId, [enriched]);
    }
  }

  const publishedEntries: ColorEntry[] = [];
  for (const color of validated.colors) {
    if (color.status !== "published") {
      continue;
    }
    const allValues = valuesByColorId.get(color.id) ?? [];
    const preferredValue = allValues.find((entry) => entry.value.role === "preferred");
    if (!preferredValue) {
      throw new Error(`Published color "${color.id}" is missing preferred value after validation`);
    }
    publishedEntries.push({
      color,
      preferredValue,
      allValues,
    });
  }

  return {
    getDatasetVersion: () => validated.datasetVersion,
    getAllColors: () => validated.colors,
    getPublishedEntries: () => publishedEntries,
    getColorById: (colorId) => colorById.get(colorId),
    getColorValueById: (colorValueId) => valueById.get(colorValueId),
    getValuesByColorId: (colorId) => valuesByColorId.get(colorId) ?? [],
    getSourceById: (sourceId) => sourceById.get(sourceId),
    getAllSources: () => validated.sources,
  };
}

let defaultRepositoryCache: ColorRepository | null = null;

/**
 * アプリ同梱の本番和色データセットから Repository を取得する（初回検証結果をキャッシュ）。
 */
export function getDefaultColorRepository(): ColorRepository {
  if (!defaultRepositoryCache) {
    defaultRepositoryCache = createColorRepository({
      colors: rawColors,
      colorValues: rawColorValues,
      sources: rawSources,
      datasetVersion: rawDatasetVersion,
    });
  }
  return defaultRepositoryCache;
}
