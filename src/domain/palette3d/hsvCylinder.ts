import type { HSV } from "../color/colorTypes";

export interface CylinderConfig {
  readonly radius: number;
  readonly height: number;
  readonly maxPoints: number;
}

export const HSV_CYLINDER_CONFIG: CylinderConfig = {
  radius: 1.6,
  height: 2.4,
  maxPoints: 600,
} as const;

export interface CylinderPoint3D {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

function clampUnit(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.min(1, value));
}

function normalizeZero(value: number): number {
  return Math.abs(value) < 1e-12 ? 0 : value;
}

/**
 * HSV を 3D 円柱座標 (H=角度, S=半径, V=高さ) へ変換する。
 * S=0 の無彩色は中心軸 (x=0, z=0) 上に配置される。
 */
export function hsvToCylinderPosition(
  hsv: HSV,
  config: CylinderConfig = HSV_CYLINDER_CONFIG,
): CylinderPoint3D {
  const s = clampUnit(hsv.s);
  const v = clampUnit(hsv.v);
  const hueDeg = Number.isFinite(hsv.h) ? ((hsv.h % 360) + 360) % 360 : 0;
  const theta = (hueDeg * Math.PI) / 180;
  const r = s * config.radius;

  return {
    x: normalizeZero(r * Math.cos(theta)),
    y: normalizeZero((v - 0.5) * config.height),
    z: normalizeZero(r * Math.sin(theta)),
  };
}

/**
 * 3D 空間上のユークリッド距離を算出する。
 */
export function distance3D(a: CylinderPoint3D, b: CylinderPoint3D): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

export interface NeighborResult3D<T> {
  readonly item: T;
  readonly distance: number;
}

/**
 * 指定 ID のアイテムを除く 3D 空間上の近傍アイテムを距離昇順で上位 limit 件返す。
 */
export function findNearest3DNeighbors<
  T extends { readonly id: string; readonly position: CylinderPoint3D },
>(items: readonly T[], targetId: string, limit = 5): readonly NeighborResult3D<T>[] {
  const target = items.find((item) => item.id === targetId);
  if (!target || limit <= 0) {
    return [];
  }

  return items
    .filter((item) => item.id !== targetId)
    .map((item) => ({
      item,
      distance: distance3D(target.position, item.position),
    }))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, limit);
}
