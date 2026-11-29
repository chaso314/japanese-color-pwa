import { useMemo, useState } from "react";
import { useLocale } from "../../hooks/useLocale";
import { formatColorPrimaryName } from "../../i18n/colorDisplay";
import type { Palette3DPoint } from "./palette3dService";
import styles from "./Fallback2DPalette.module.css";

export type BrightnessBand = "all" | "high" | "mid" | "low";

export interface Fallback2DPaletteProps {
  readonly points: readonly Palette3DPoint[];
  readonly selectedColorId: string | null;
  readonly onSelectColor: (colorId: string) => void;
  readonly reasonMessage?: string;
}

const BAND_VALUES: readonly BrightnessBand[] = ["all", "high", "mid", "low"];

const CENTER = 160;
const MAX_RADIUS = 126;

const HUE_ANGLES = [0, 60, 120, 180, 240, 300] as const;

function matchesBrightnessBand(v: number, band: BrightnessBand): boolean {
  switch (band) {
    case "all":
      return true;
    case "high":
      return v >= 0.7;
    case "mid":
      return v >= 0.35 && v < 0.7;
    case "low":
      return v < 0.35;
  }
}

/**
 * WebGL 非対応環境や軽量表示向けの 2D SVG 極座標マップ（角度=色相H、半径=彩度S）＋明度帯フィルタ。
 */
export function Fallback2DPalette({
  points,
  selectedColorId,
  onSelectColor,
  reasonMessage,
}: Fallback2DPaletteProps) {
  const { locale, t } = useLocale();
  const [band, setBand] = useState<BrightnessBand>("all");

  const visiblePoints = useMemo(
    () => points.filter((point) => matchesBrightnessBand(point.hsv.v, band)),
    [points, band],
  );

  return (
    <div className={styles.container} data-testid="fallback-2d-palette">
      {reasonMessage ? (
        <p className={styles.notice} role="status">
          {reasonMessage}
        </p>
      ) : null}

      <div
        className={styles.brightnessBar}
        role="group"
        aria-label={t.fallback2d.brightnessFilterAriaLabel}
      >
        {BAND_VALUES.map((bandValue) => {
          const isActive = band === bandValue;
          return (
            <button
              key={bandValue}
              type="button"
              className={`${styles.bandButton} ${isActive ? styles.bandButtonActive : ""}`}
              aria-pressed={isActive}
              onClick={() => setBand(bandValue)}
            >
              {t.fallback2d.bands[bandValue]}
            </button>
          );
        })}
      </div>

      <div className={styles.mapFrame}>
        <svg
          viewBox="0 0 320 320"
          className={styles.svg}
          role="region"
          aria-label={t.fallback2d.mapAriaLabel}
        >
          <circle cx={CENTER} cy={CENTER} r={MAX_RADIUS} className={styles.guideRing} />
          <circle cx={CENTER} cy={CENTER} r={MAX_RADIUS * 0.66} className={styles.guideRing} />
          <circle cx={CENTER} cy={CENTER} r={MAX_RADIUS * 0.33} className={styles.guideRing} />

          {HUE_ANGLES.map((angle, index) => {
            const rad = (angle * Math.PI) / 180;
            const x2 = CENTER + MAX_RADIUS * Math.cos(rad);
            const y2 = CENTER + MAX_RADIUS * Math.sin(rad);
            const lx = CENTER + (MAX_RADIUS + 18) * Math.cos(rad);
            const ly = CENTER + (MAX_RADIUS + 18) * Math.sin(rad);
            return (
              <g key={angle}>
                <line x1={CENTER} y1={CENTER} x2={x2} y2={y2} className={styles.guideLine} />
                <text
                  x={lx}
                  y={ly}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  className={styles.guideLabel}
                >
                  {t.fallback2d.hueAxes[index]}
                </text>
              </g>
            );
          })}

          {visiblePoints.map((point) => {
            const rad = (point.hsv.h * Math.PI) / 180;
            const r = Math.max(0, Math.min(1, point.hsv.s)) * MAX_RADIUS;
            const cx = CENTER + r * Math.cos(rad);
            const cy = CENTER + r * Math.sin(rad);
            const isSelected = point.id === selectedColorId;
            const primaryName = formatColorPrimaryName(point.entry.color, locale);

            return (
              <g
                key={point.id}
                role="button"
                tabIndex={0}
                className={styles.pointButton}
                aria-label={`${primaryName} (${point.hex})`}
                aria-pressed={isSelected}
                onClick={() => onSelectColor(point.id)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onSelectColor(point.id);
                  }
                }}
              >
                <circle
                  cx={cx}
                  cy={cy}
                  r={isSelected ? 9 : 6}
                  fill={point.hex}
                  data-hex={point.hex}
                  className={`${styles.pointCircle} ${isSelected ? styles.pointCircleSelected : ""}`}
                />
              </g>
            );
          })}
        </svg>

        <p className={styles.caption}>{t.fallback2d.caption(visiblePoints.length)}</p>
      </div>
    </div>
  );
}
