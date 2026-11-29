import type { ColorEntry, ColorRepository } from "../../data/colorRepository";
import type { HSV } from "../../domain/color/colorTypes";
import {
  HSV_CYLINDER_CONFIG,
  hsvToCylinderPosition,
  type CylinderPoint3D,
} from "../../domain/palette3d/hsvCylinder";
import { searchColors, type ColorFamilyKeyword } from "../color-search/searchService";

export type Palette3DQuality = "standard" | "low";
export type CameraPreset = "default" | "top" | "side";

export interface Palette3DPoint {
  readonly id: string;
  readonly colorValueId: string;
  readonly entry: ColorEntry;
  readonly hex: string;
  readonly hsv: HSV;
  readonly position: CylinderPoint3D;
}

export interface Palette3DFilterCriteria {
  readonly query: string;
  readonly family: ColorFamilyKeyword | null;
}

/**
 * 公開和色を上限 maxPoints 件まで 3D HSV 円柱座標へ変換する。
 */
export function buildPalette3DPoints(
  repository: ColorRepository,
  maxPoints = HSV_CYLINDER_CONFIG.maxPoints,
): readonly Palette3DPoint[] {
  const entries = repository.getPublishedEntries().slice(0, Math.max(0, maxPoints));
  return entries.map((entry) => {
    const calculated = entry.preferredValue.calculated;
    return {
      id: entry.color.id,
      colorValueId: entry.preferredValue.value.id,
      entry,
      hex: calculated.hex,
      hsv: calculated.hsv,
      position: hsvToCylinderPosition(calculated.hsv),
    };
  });
}

/**
 * searchColors のロジックを再利用し、3D パレット上の表示点をキーワード・色系統で絞り込む。
 */
export function filterPalette3DPoints(
  repository: ColorRepository,
  points: readonly Palette3DPoint[],
  criteria: Palette3DFilterCriteria,
): readonly Palette3DPoint[] {
  const trimmedQuery = criteria.query.trim();
  if (!trimmedQuery && !criteria.family) {
    return points;
  }

  const matchedEntries = searchColors(repository, {
    ...(trimmedQuery ? { query: trimmedQuery } : {}),
    family: criteria.family ?? "all",
  });
  const allowedIds = new Set(matchedEntries.map((entry) => entry.color.id));
  return points.filter((point) => allowedIds.has(point.id));
}

/**
 * 実行環境で WebGL (WebGL2 / WebGL1) が利用可能か判定する。
 */
export function detectWebGLSupport(): boolean {
  if (typeof document === "undefined") {
    return false;
  }

  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    return gl !== null;
  } catch {
    return false;
  }
}
