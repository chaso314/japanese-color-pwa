import { z } from "zod";
import { NORMALIZED_HEX_PATTERN } from "../../domain/color/colorValidator";

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isValidIsoCalendarDate(value: string): boolean {
  if (!ISO_DATE_PATTERN.test(value)) {
    return false;
  }
  const parts = value.split("-");
  if (parts.length !== 3) {
    return false;
  }
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

export const IsoDateSchema = z.string().refine(isValidIsoCalendarDate, {
  message: "Expected valid ISO 8601 calendar date (YYYY-MM-DD)",
});

export const NormalizedHexSchema = z
  .string()
  .regex(NORMALIZED_HEX_PATTERN, "Expected normalized uppercase #RRGGBB HEX");

export const ColorCategorySchema = z.enum(["traditional", "modern", "common"]);
export const ReliabilitySchema = z.enum(["A", "B", "C"]);
export const PublicationStatusSchema = z.enum(["draft", "published", "deprecated"]);
export const SourceTypeSchema = z.enum([
  "public",
  "academic",
  "standard",
  "book",
  "organization",
  "website",
  "other",
]);

export const JapaneseColorSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  reading: z.string().min(1).exactOptional(),
  romanizedName: z.string().min(1).exactOptional(),
  englishName: z.string().min(1).exactOptional(),
  category: ColorCategorySchema,
  description: z.string().min(1).exactOptional(),
  englishDescription: z.string().min(1).exactOptional(),
  origin: z.string().min(1).exactOptional(),
  englishOrigin: z.string().min(1).exactOptional(),
  tags: z.array(z.string().min(1)),
  status: PublicationStatusSchema,
  createdAt: IsoDateSchema,
  updatedAt: IsoDateSchema,
});

export const OriginalColorNotationSchema = z.object({
  format: z.enum(["HEX", "RGB", "MUNSELL", "CMYK", "OTHER"]),
  value: z.string().min(1),
  note: z.string().min(1).exactOptional(),
});

export const ColorValueSchema = z.object({
  id: z.string().min(1),
  colorId: z.string().min(1),
  sourceId: z.string().min(1),
  hex: NormalizedHexSchema,
  role: z.enum(["preferred", "alternative"]),
  reliability: ReliabilitySchema,
  originalValue: OriginalColorNotationSchema.exactOptional(),
  conversionNote: z.string().min(1).exactOptional(),
  englishConversionNote: z.string().min(1).exactOptional(),
  notes: z.string().min(1).exactOptional(),
  englishNotes: z.string().min(1).exactOptional(),
  reviewedAt: IsoDateSchema.exactOptional(),
});

export const ColorSourceSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  englishTitle: z.string().min(1).exactOptional(),
  author: z.string().min(1).exactOptional(),
  englishAuthor: z.string().min(1).exactOptional(),
  publisher: z.string().min(1).exactOptional(),
  englishPublisher: z.string().min(1).exactOptional(),
  sourceType: SourceTypeSchema,
  url: z.string().url().exactOptional(),
  license: z.string().min(1).exactOptional(),
  englishLicense: z.string().min(1).exactOptional(),
  usageTerms: z.string().min(1).exactOptional(),
  englishUsageTerms: z.string().min(1).exactOptional(),
  accessedAt: IsoDateSchema.exactOptional(),
  notes: z.string().min(1).exactOptional(),
  englishNotes: z.string().min(1).exactOptional(),
});

export const DatasetVersionSchema = z.object({
  version: z.string().min(1),
  updatedAt: IsoDateSchema,
  colorCount: z.number().int().nonnegative(),
  valueCount: z.number().int().nonnegative(),
  sourceCount: z.number().int().nonnegative(),
  notes: z.string().min(1).exactOptional(),
});

export type ColorCategory = z.infer<typeof ColorCategorySchema>;
export type Reliability = z.infer<typeof ReliabilitySchema>;
export type PublicationStatus = z.infer<typeof PublicationStatusSchema>;
export type SourceType = z.infer<typeof SourceTypeSchema>;
export type OriginalColorNotation = z.infer<typeof OriginalColorNotationSchema>;
export type JapaneseColor = z.infer<typeof JapaneseColorSchema>;
export type ColorValue = z.infer<typeof ColorValueSchema>;
export type ColorSource = z.infer<typeof ColorSourceSchema>;
export type DatasetVersion = z.infer<typeof DatasetVersionSchema>;

export interface RawColorDataset {
  colors: unknown;
  colorValues: unknown;
  sources: unknown;
  datasetVersion: unknown;
}

export interface ValidatedColorDataset {
  colors: readonly JapaneseColor[];
  colorValues: readonly ColorValue[];
  sources: readonly ColorSource[];
  datasetVersion: DatasetVersion;
}

/**
 * データセットの静的検証・参照整合性検証に失敗した際にスローされるエラー。
 */
export class DatasetValidationError extends Error {
  readonly issues: readonly string[];

  constructor(issues: readonly string[]) {
    super(`Color dataset validation failed (${issues.length} issue(s)):\n- ${issues.join("\n- ")}`);
    this.name = "DatasetValidationError";
    this.issues = issues;
  }
}

function collectDuplicateIds(items: ReadonlyArray<{ id: string }>, label: string): string[] {
  const seen = new Set<string>();
  const issues: string[] = [];
  for (const item of items) {
    if (seen.has(item.id)) {
      issues.push(`Duplicate ${label} id: "${item.id}"`);
    }
    seen.add(item.id);
  }
  return issues;
}

/**
 * 和色データセットの実行時スキーマ検証・参照整合性検証・データ品質検証を行う。
 */
export function validateColorDataset(raw: RawColorDataset): ValidatedColorDataset {
  const issues: string[] = [];

  const colorsParsed = z.array(JapaneseColorSchema).safeParse(raw.colors);
  if (!colorsParsed.success) {
    for (const err of colorsParsed.error.issues) {
      issues.push(`colors[${err.path.join(".")}]: ${err.message}`);
    }
  }

  const valuesParsed = z.array(ColorValueSchema).safeParse(raw.colorValues);
  if (!valuesParsed.success) {
    for (const err of valuesParsed.error.issues) {
      issues.push(`colorValues[${err.path.join(".")}]: ${err.message}`);
    }
  }

  const sourcesParsed = z.array(ColorSourceSchema).safeParse(raw.sources);
  if (!sourcesParsed.success) {
    for (const err of sourcesParsed.error.issues) {
      issues.push(`sources[${err.path.join(".")}]: ${err.message}`);
    }
  }

  const versionParsed = DatasetVersionSchema.safeParse(raw.datasetVersion);
  if (!versionParsed.success) {
    for (const err of versionParsed.error.issues) {
      issues.push(`datasetVersion[${err.path.join(".")}]: ${err.message}`);
    }
  }

  if (
    !colorsParsed.success ||
    !valuesParsed.success ||
    !sourcesParsed.success ||
    !versionParsed.success
  ) {
    throw new DatasetValidationError(issues);
  }

  const colors = colorsParsed.data;
  const colorValues = valuesParsed.data;
  const sources = sourcesParsed.data;
  const datasetVersion = versionParsed.data;

  issues.push(...collectDuplicateIds(colors, "color"));
  issues.push(...collectDuplicateIds(colorValues, "colorValue"));
  issues.push(...collectDuplicateIds(sources, "source"));

  const colorMap = new Map(colors.map((c) => [c.id, c]));
  const sourceMap = new Map(sources.map((s) => [s.id, s]));

  const preferredCountByColor = new Map<string, number>();
  const tripleKeys = new Set<string>();

  for (const cv of colorValues) {
    const color = colorMap.get(cv.colorId);
    if (!color) {
      issues.push(`colorValue "${cv.id}" references missing colorId "${cv.colorId}"`);
    }

    const source = sourceMap.get(cv.sourceId);
    if (!source) {
      issues.push(`colorValue "${cv.id}" references missing sourceId "${cv.sourceId}"`);
    } else if (color?.status === "published") {
      if (!source.license && !source.usageTerms) {
        issues.push(
          `Source "${source.id}" referenced by published color "${color.id}" is missing license/usageTerms`,
        );
      }
      if (!source.accessedAt) {
        issues.push(
          `Source "${source.id}" referenced by published color "${color.id}" is missing accessedAt`,
        );
      }
    }

    if (cv.role === "preferred") {
      preferredCountByColor.set(cv.colorId, (preferredCountByColor.get(cv.colorId) ?? 0) + 1);
    }

    const tripleKey = `${cv.colorId}::${cv.sourceId}::${cv.hex}`;
    if (tripleKeys.has(tripleKey)) {
      issues.push(
        `Duplicate (colorId, sourceId, hex) entry: colorId="${cv.colorId}", sourceId="${cv.sourceId}", hex="${cv.hex}"`,
      );
    }
    tripleKeys.add(tripleKey);
  }

  for (const color of colors) {
    const preferredCount = preferredCountByColor.get(color.id) ?? 0;
    if (preferredCount > 1) {
      issues.push(`Color "${color.id}" has ${preferredCount} preferred values (maximum 1 allowed)`);
    }
    if (color.status === "published" && preferredCount !== 1) {
      issues.push(
        `Published color "${color.id}" must have exactly 1 preferred value (found ${preferredCount})`,
      );
    }
  }

  if (datasetVersion.colorCount !== colors.length) {
    issues.push(
      `datasetVersion.colorCount (${datasetVersion.colorCount}) does not match colors.length (${colors.length})`,
    );
  }
  if (datasetVersion.valueCount !== colorValues.length) {
    issues.push(
      `datasetVersion.valueCount (${datasetVersion.valueCount}) does not match colorValues.length (${colorValues.length})`,
    );
  }
  if (datasetVersion.sourceCount !== sources.length) {
    issues.push(
      `datasetVersion.sourceCount (${datasetVersion.sourceCount}) does not match sources.length (${sources.length})`,
    );
  }

  if (issues.length > 0) {
    throw new DatasetValidationError(issues);
  }

  return {
    colors,
    colorValues,
    sources,
    datasetVersion,
  };
}
