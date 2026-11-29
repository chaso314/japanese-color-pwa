import { lazy, Suspense, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { ColorSwatch } from "../../components/ColorSwatch";
import { ColorValueDisplay } from "../../components/ColorValueDisplay";
import type { ColorRepository } from "../../data/colorRepository";
import { findNearest3DNeighbors } from "../../domain/palette3d/hsvCylinder";
import { useTheme } from "../../hooks/useTheme";
import { COLOR_FAMILY_KEYWORDS, type ColorFamilyKeyword } from "../color-search/searchService";
import { Fallback2DPalette } from "./Fallback2DPalette";
import {
  buildPalette3DPoints,
  detectWebGLSupport,
  filterPalette3DPoints,
  type CameraPreset,
} from "./palette3dService";
import styles from "./Palette3DPage.module.css";

const LazyHsvCylinderCanvas = lazy(() => import("./HsvCylinderCanvas"));

type ViewMode = "3d-standard" | "3d-low" | "2d";

export interface Palette3DPageProps {
  readonly repository: ColorRepository;
  readonly webglSupported?: boolean;
}

const CAMERA_PRESETS: ReadonlyArray<{ readonly value: CameraPreset; readonly label: string }> = [
  { value: "default", label: "斜め" },
  { value: "top", label: "上面 (H-S)" },
  { value: "side", label: "側面 (S-V)" },
];

/**
 * HSV 円柱 3D パレット探索画面（WebGL 非対応・低性能時は 2D 代替ビューを提供）。
 */
export function Palette3DPage({ repository, webglSupported }: Palette3DPageProps) {
  const [searchParams] = useSearchParams();
  const { theme } = useTheme();

  const initialWebGLAvailable = useMemo(
    () => (webglSupported !== undefined ? webglSupported : detectWebGLSupport()),
    [webglSupported],
  );

  const allPoints = useMemo(() => buildPalette3DPoints(repository), [repository]);

  const requestedColorId = useMemo(() => {
    const rawColorId = searchParams.get("color");
    if (rawColorId && allPoints.some((point) => point.id === rawColorId)) {
      return rawColorId;
    }
    const rawValueId = searchParams.get("valueId");
    if (rawValueId) {
      const valueMatch = repository.getColorValueById(rawValueId);
      if (valueMatch && allPoints.some((point) => point.id === valueMatch.value.colorId)) {
        return valueMatch.value.colorId;
      }
    }
    return null;
  }, [searchParams, repository, allPoints]);

  const [selectedColorId, setSelectedColorId] = useState<string | null>(
    () => requestedColorId ?? allPoints[0]?.id ?? null,
  );
  const [query, setQuery] = useState("");
  const [family, setFamily] = useState<ColorFamilyKeyword | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>(() =>
    initialWebGLAvailable ? "3d-standard" : "2d",
  );
  const [webglRuntimeFailed, setWebglRuntimeFailed] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>("default");

  const filteredPoints = useMemo(
    () => filterPalette3DPoints(repository, allPoints, { query, family }),
    [repository, allPoints, query, family],
  );

  const effectiveSelectedId = useMemo(() => {
    if (selectedColorId && allPoints.some((point) => point.id === selectedColorId)) {
      return selectedColorId;
    }
    return filteredPoints[0]?.id ?? allPoints[0]?.id ?? null;
  }, [selectedColorId, allPoints, filteredPoints]);

  const selectedPoint = useMemo(() => {
    if (!effectiveSelectedId) {
      return null;
    }
    return allPoints.find((point) => point.id === effectiveSelectedId) ?? null;
  }, [allPoints, effectiveSelectedId]);

  const neighbors3D = useMemo(() => {
    if (!selectedPoint) {
      return [];
    }
    return findNearest3DNeighbors(allPoints, selectedPoint.id, 5);
  }, [allPoints, selectedPoint]);

  const isWebGLAvailable = initialWebGLAvailable && !webglRuntimeFailed;
  const effectiveMode: ViewMode = isWebGLAvailable ? viewMode : "2d";

  const fallbackReasonMessage = !initialWebGLAvailable
    ? "この環境では WebGL が利用できないため、2D 極座標マップ＋和色一覧で表示しています。"
    : webglRuntimeFailed
      ? "WebGL コンテキストの初期化に失敗したため、2D 代替ビューへ切り替えました。"
      : undefined;

  return (
    <section className={styles.page} aria-labelledby="palette-3d-heading">
      <header className={styles.pageHeader}>
        <h1 id="palette-3d-heading" className={styles.heading}>
          3D HSV色空間パレット
        </h1>
        <p className={styles.lead}>
          収録和色を HSV 円柱モデル（色相 H = 角度・彩度 S = 半径・明度 V =
          高さ）上に配置し、立体的に探索できます。
        </p>
      </header>

      <aside className={styles.infoBanner} aria-label="HSV色空間の性質に関する注記">
        HSV円柱は探索・ナビゲーション用途のモデルであり、人間の知覚に対して均等な色空間ではありません（近似和色や色差比較には知覚色空間の
        CIEDE2000 を使用しています）。
      </aside>

      <section className={styles.toolbar} aria-label="表示設定と和色絞り込み">
        <div className={styles.controlGroupRow}>
          <div className={styles.segmentedGroup} role="group" aria-label="表示モード切替">
            <span className={styles.groupLabel}>表示</span>
            <button
              type="button"
              className={`${styles.chipButton} ${effectiveMode === "3d-standard" ? styles.chipButtonActive : ""}`}
              aria-pressed={effectiveMode === "3d-standard"}
              disabled={!isWebGLAvailable}
              onClick={() => setViewMode("3d-standard")}
            >
              3D（標準）
            </button>
            <button
              type="button"
              className={`${styles.chipButton} ${effectiveMode === "3d-low" ? styles.chipButtonActive : ""}`}
              aria-pressed={effectiveMode === "3d-low"}
              disabled={!isWebGLAvailable}
              onClick={() => setViewMode("3d-low")}
            >
              3D（軽量）
            </button>
            <button
              type="button"
              className={`${styles.chipButton} ${effectiveMode === "2d" ? styles.chipButtonActive : ""}`}
              aria-pressed={effectiveMode === "2d"}
              onClick={() => setViewMode("2d")}
            >
              2D代替表示
            </button>
          </div>

          {effectiveMode !== "2d" && (
            <div className={styles.segmentedGroup} role="group" aria-label="3D視点プリセット">
              <span className={styles.groupLabel}>視点</span>
              {CAMERA_PRESETS.map((preset) => {
                const isActive = cameraPreset === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    className={`${styles.chipButton} ${isActive ? styles.chipButtonActive : ""}`}
                    aria-pressed={isActive}
                    onClick={() => setCameraPreset(preset.value)}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className={styles.searchRow}>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="色名・読み・タグ・#HEX で絞り込み"
            aria-label="3Dパレットの和色絞り込み"
            className={styles.searchInput}
          />
          {(query || family) && (
            <button
              type="button"
              className={styles.clearButton}
              onClick={() => {
                setQuery("");
                setFamily(null);
              }}
            >
              絞り込み解除
            </button>
          )}
        </div>

        <div className={styles.segmentedGroup} role="group" aria-label="色系統フィルタ">
          <button
            type="button"
            className={`${styles.chipButton} ${family === null ? styles.chipButtonActive : ""}`}
            aria-pressed={family === null}
            onClick={() => setFamily(null)}
          >
            全系統
          </button>
          {COLOR_FAMILY_KEYWORDS.map((keyword) => {
            const isActive = family === keyword;
            return (
              <button
                key={keyword}
                type="button"
                className={`${styles.chipButton} ${isActive ? styles.chipButtonActive : ""}`}
                aria-pressed={isActive}
                onClick={() => setFamily((prev) => (prev === keyword ? null : keyword))}
              >
                {keyword}
              </button>
            );
          })}
        </div>
      </section>

      <div className={styles.mainGrid}>
        <section className={styles.card} aria-label="空間ビュー">
          <h2 className={styles.sectionTitle}>
            空間マップ（表示中 {filteredPoints.length} / {allPoints.length}色）
          </h2>

          {effectiveMode !== "2d" ? (
            <Suspense
              fallback={<div className={styles.loadingBox}>3Dパレットを読み込んでいます…</div>}
            >
              <LazyHsvCylinderCanvas
                points={filteredPoints}
                selectedColorId={effectiveSelectedId}
                onSelectColor={setSelectedColorId}
                quality={effectiveMode === "3d-low" ? "low" : "standard"}
                cameraPreset={cameraPreset}
                theme={theme}
                onWebGLUnavailable={() => setWebglRuntimeFailed(true)}
              />
            </Suspense>
          ) : (
            <Fallback2DPalette
              points={filteredPoints}
              selectedColorId={effectiveSelectedId}
              onSelectColor={setSelectedColorId}
              {...(fallbackReasonMessage ? { reasonMessage: fallbackReasonMessage } : {})}
            />
          )}
        </section>

        <section className={styles.card} aria-label="選択中の和色と周辺色">
          <h2 className={styles.sectionTitle}>選択中の和色</h2>

          {selectedPoint ? (
            <>
              <div className={styles.selectedHero}>
                <ColorSwatch
                  hex={selectedPoint.hex}
                  label={`${selectedPoint.entry.color.name} (${selectedPoint.hex})`}
                  size="sm"
                  {...(styles.selectedHeroSwatch ? { className: styles.selectedHeroSwatch } : {})}
                />
                <div className={styles.selectedMeta}>
                  <h3 className={styles.selectedName}>{selectedPoint.entry.color.name}</h3>
                  <p className={styles.selectedReading}>
                    {[selectedPoint.entry.color.reading, selectedPoint.entry.color.romanizedName]
                      .filter(Boolean)
                      .join(" / ")}
                  </p>
                </div>
              </div>

              <ColorValueDisplay calculated={selectedPoint.entry.preferredValue.calculated} />

              <div className={styles.actionLinks}>
                <Link
                  to={`/dictionary/${encodeURIComponent(selectedPoint.id)}`}
                  className={`${styles.actionLink} ${styles.actionLinkPrimary}`}
                >
                  和色辞典で詳細を見る
                </Link>
                <Link
                  to={`/harmony?base=${encodeURIComponent(selectedPoint.colorValueId)}`}
                  className={styles.actionLink}
                >
                  この色で配色提案
                </Link>
              </div>

              <div>
                <h3 className={styles.sectionTitle}>3D空間上の周辺和色</h3>
                <div className={styles.neighborList}>
                  {neighbors3D.map(({ item }) => (
                    <button
                      key={item.id}
                      type="button"
                      className={styles.neighborButton}
                      onClick={() => setSelectedColorId(item.id)}
                    >
                      <span
                        className={styles.neighborDot}
                        style={{ backgroundColor: item.hex }}
                        aria-hidden="true"
                      />
                      <span>{item.entry.color.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <p className={styles.emptyText}>和色が選択されていません。</p>
          )}

          <div className={styles.listBox}>
            <h3 className={styles.sectionTitle}>一覧から選択（キーボード対応）</h3>
            {filteredPoints.length === 0 ? (
              <p className={styles.emptyText}>条件に一致する和色が見つかりませんでした。</p>
            ) : (
              <ul className={styles.colorList} aria-label="パレット収録和色一覧">
                {filteredPoints.map((point) => {
                  const isActive = point.id === effectiveSelectedId;
                  return (
                    <li key={point.id}>
                      <button
                        type="button"
                        className={`${styles.colorItemButton} ${isActive ? styles.colorItemButtonActive : ""}`}
                        aria-pressed={isActive}
                        onClick={() => setSelectedColorId(point.id)}
                      >
                        <span
                          className={styles.neighborDot}
                          style={{ backgroundColor: point.hex }}
                          aria-hidden="true"
                        />
                        <span className={styles.colorItemText}>
                          <span className={styles.colorItemName}>{point.entry.color.name}</span>
                          <span className={styles.colorItemHex}>{point.hex}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      </div>
    </section>
  );
}
