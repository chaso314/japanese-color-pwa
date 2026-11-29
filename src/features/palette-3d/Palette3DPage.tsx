import { lazy, Suspense, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { ColorSwatch } from "../../components/ColorSwatch";
import { ColorValueDisplay } from "../../components/ColorValueDisplay";
import type { ColorRepository } from "../../data/colorRepository";
import { findNearest3DNeighbors } from "../../domain/palette3d/hsvCylinder";
import { useLocale } from "../../hooks/useLocale";
import { useTheme } from "../../hooks/useTheme";
import { formatColorPrimaryName, formatColorSecondaryName } from "../../i18n/colorDisplay";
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

const CAMERA_PRESET_VALUES: readonly CameraPreset[] = ["default", "top", "side"];

/**
 * HSV 円柱 3D パレット探索画面（WebGL 非対応・低性能時は 2D 代替ビューを提供）。
 */
export function Palette3DPage({ repository, webglSupported }: Palette3DPageProps) {
  const [searchParams] = useSearchParams();
  const { theme } = useTheme();
  const { locale, t } = useLocale();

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
    ? t.palette3d.fallbackNoWebgl
    : webglRuntimeFailed
      ? t.palette3d.fallbackInitFailed
      : undefined;

  const selectedPrimaryName = selectedPoint
    ? formatColorPrimaryName(selectedPoint.entry.color, locale)
    : "";
  const selectedSecondaryName = selectedPoint
    ? formatColorSecondaryName(selectedPoint.entry.color, locale)
    : undefined;

  return (
    <section className={styles.page} aria-labelledby="palette-3d-heading">
      <header className={styles.pageHeader}>
        <h1 id="palette-3d-heading" className={styles.heading}>
          {t.palette3d.heading}
        </h1>
        <p className={styles.lead}>{t.palette3d.lead}</p>
      </header>

      <aside className={styles.infoBanner} aria-label={t.palette3d.infoBannerAriaLabel}>
        {t.palette3d.infoBannerText}
      </aside>

      <section className={styles.toolbar} aria-label={t.palette3d.toolbarAriaLabel}>
        <div className={styles.controlGroupRow}>
          <div
            className={styles.segmentedGroup}
            role="group"
            aria-label={t.palette3d.viewModeAriaLabel}
          >
            <span className={styles.groupLabel}>{t.palette3d.viewLabel}</span>
            <button
              type="button"
              className={`${styles.chipButton} ${effectiveMode === "3d-standard" ? styles.chipButtonActive : ""}`}
              aria-pressed={effectiveMode === "3d-standard"}
              disabled={!isWebGLAvailable}
              onClick={() => setViewMode("3d-standard")}
            >
              {t.palette3d.mode3dStandard}
            </button>
            <button
              type="button"
              className={`${styles.chipButton} ${effectiveMode === "3d-low" ? styles.chipButtonActive : ""}`}
              aria-pressed={effectiveMode === "3d-low"}
              disabled={!isWebGLAvailable}
              onClick={() => setViewMode("3d-low")}
            >
              {t.palette3d.mode3dLow}
            </button>
            <button
              type="button"
              className={`${styles.chipButton} ${effectiveMode === "2d" ? styles.chipButtonActive : ""}`}
              aria-pressed={effectiveMode === "2d"}
              onClick={() => setViewMode("2d")}
            >
              {t.palette3d.mode2d}
            </button>
          </div>

          {effectiveMode !== "2d" && (
            <div
              className={styles.segmentedGroup}
              role="group"
              aria-label={t.palette3d.cameraPresetAriaLabel}
            >
              <span className={styles.groupLabel}>{t.palette3d.cameraLabel}</span>
              {CAMERA_PRESET_VALUES.map((presetValue) => {
                const isActive = cameraPreset === presetValue;
                return (
                  <button
                    key={presetValue}
                    type="button"
                    className={`${styles.chipButton} ${isActive ? styles.chipButtonActive : ""}`}
                    aria-pressed={isActive}
                    onClick={() => setCameraPreset(presetValue)}
                  >
                    {t.palette3d.cameraPresets[presetValue]}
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
            placeholder={t.palette3d.searchPlaceholder}
            aria-label={t.palette3d.searchAriaLabel}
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
              {t.palette3d.clearFilters}
            </button>
          )}
        </div>

        <div
          className={styles.segmentedGroup}
          role="group"
          aria-label={t.palette3d.familyFilterAriaLabel}
        >
          <button
            type="button"
            className={`${styles.chipButton} ${family === null ? styles.chipButtonActive : ""}`}
            aria-pressed={family === null}
            onClick={() => setFamily(null)}
          >
            {t.palette3d.allFamilies}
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
                {t.colorFamilies[keyword]}
              </button>
            );
          })}
        </div>
      </section>

      <div className={styles.mainGrid}>
        <section className={styles.card} aria-label={t.palette3d.spatialViewAriaLabel}>
          <h2 className={styles.sectionTitle}>
            {t.palette3d.spatialMapHeading(filteredPoints.length, allPoints.length)}
          </h2>

          {effectiveMode !== "2d" ? (
            <Suspense fallback={<div className={styles.loadingBox}>{t.palette3d.loading3d}</div>}>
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

        <section className={styles.card} aria-label={t.palette3d.selectedSectionAriaLabel}>
          <h2 className={styles.sectionTitle}>{t.palette3d.selectedSectionHeading}</h2>

          {selectedPoint ? (
            <>
              <div className={styles.selectedHero}>
                <ColorSwatch
                  hex={selectedPoint.hex}
                  label={`${selectedPrimaryName} (${selectedPoint.hex})`}
                  size="sm"
                  {...(styles.selectedHeroSwatch ? { className: styles.selectedHeroSwatch } : {})}
                />
                <div className={styles.selectedMeta}>
                  <h3 className={styles.selectedName} translate="no">
                    {selectedPrimaryName}
                  </h3>
                  <p className={styles.selectedReading}>
                    {locale === "ja"
                      ? [selectedPoint.entry.color.reading, selectedPoint.entry.color.romanizedName]
                          .filter(Boolean)
                          .join(" / ")
                      : [selectedSecondaryName, selectedPoint.entry.color.reading]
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
                  {t.palette3d.detailLink}
                </Link>
                <Link
                  to={`/harmony?base=${encodeURIComponent(selectedPoint.colorValueId)}`}
                  className={styles.actionLink}
                >
                  {t.palette3d.harmonyLink}
                </Link>
              </div>

              <div>
                <h3 className={styles.sectionTitle}>{t.palette3d.neighborsHeading}</h3>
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
                      <span translate="no">{formatColorPrimaryName(item.entry.color, locale)}</span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <p className={styles.emptyText}>{t.palette3d.noSelection}</p>
          )}

          <div className={styles.listBox}>
            <h3 className={styles.sectionTitle}>{t.palette3d.listHeading}</h3>
            {filteredPoints.length === 0 ? (
              <p className={styles.emptyText}>{t.palette3d.emptyList}</p>
            ) : (
              <ul className={styles.colorList} aria-label={t.palette3d.listAriaLabel}>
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
                          <span className={styles.colorItemName} translate="no">
                            {formatColorPrimaryName(point.entry.color, locale)}
                          </span>
                          <span className={styles.colorItemHex} translate="no">
                            {point.hex}
                          </span>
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
