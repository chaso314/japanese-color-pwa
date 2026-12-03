import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { ColorSwatch } from "../../components/ColorSwatch";
import { ColorValueDisplay } from "../../components/ColorValueDisplay";
import type { ColorRepository } from "../../data/colorRepository";
import { clampNormalizedRect } from "../../domain/image/imageSampler";
import type { ImageExtractionResult, NormalizedRect } from "../../domain/image/imageTypes";
import { useLocale } from "../../hooks/useLocale";
import { formatColorPrimaryName, formatColorSecondaryName } from "../../i18n/colorDisplay";
import type { MessageCatalog } from "../../i18n/messages";
import {
  captureVideoFrameToCanvasData,
  createImageExtractionRunner,
  decodeImageFileToCanvasData,
  findNearestJapaneseColors,
  ImageExtractionCancelledError,
  type DecodedImagePreview,
  type ExtractionProgress,
  type ImageExtractionRunner,
} from "./imageExtractionService";
import styles from "./ImageExtractionPage.module.css";

export interface ImageExtractionPageProps {
  readonly repository: ColorRepository;
  readonly decodeImage?: (file: Blob) => Promise<DecodedImagePreview>;
  readonly createRunner?: () => ImageExtractionRunner;
}

const FULL_RECT: NormalizedRect = { x: 0, y: 0, width: 1, height: 1 };
const INPUT_DEBOUNCE_MS = 250;

interface DragOrigin {
  readonly x: number;
  readonly y: number;
}

type RectDrafts = Record<keyof NormalizedRect, string>;

function formatPercent(value: number): number {
  return Math.round(value * 100);
}

function rectToDrafts(rect: NormalizedRect): RectDrafts {
  return {
    x: String(formatPercent(rect.x)),
    y: String(formatPercent(rect.y)),
    width: String(formatPercent(rect.width)),
    height: String(formatPercent(rect.height)),
  };
}

function rectsNearlyEqual(a: NormalizedRect, b: NormalizedRect): boolean {
  return (
    Math.abs(a.x - b.x) < 0.005 &&
    Math.abs(a.y - b.y) < 0.005 &&
    Math.abs(a.width - b.width) < 0.005 &&
    Math.abs(a.height - b.height) < 0.005
  );
}

function isFullRect(rect: NormalizedRect): boolean {
  return rectsNearlyEqual(rect, FULL_RECT);
}

function getCameraErrorMessage(error: unknown, copy: MessageCatalog["extract"]): string {
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError" || error.name === "SecurityError") {
      return copy.cameraPermissionDenied;
    }
    if (error.name === "NotFoundError" || error.name === "DevicesNotFoundError") {
      return copy.cameraNotFound;
    }
    if (error.name === "NotReadableError") {
      return copy.cameraInUse;
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return copy.cameraGenericError;
}

/**
 * 画像からの代表3色抽出および近似和色検索画面。
 */
export function ImageExtractionPage({
  repository,
  decodeImage = decodeImageFileToCanvasData,
  createRunner = createImageExtractionRunner,
}: ImageExtractionPageProps) {
  const { locale, t } = useLocale();
  const [loadedImage, setLoadedImage] = useState<DecodedImagePreview | null>(null);
  const [sourceLabel, setSourceLabel] = useState<string>("");
  const [rect, setRect] = useState<NormalizedRect>(FULL_RECT);
  const [rectDrafts, setRectDrafts] = useState<RectDrafts>(() => rectToDrafts(FULL_RECT));
  const [isExtracting, setIsExtracting] = useState(false);
  const [progress, setProgress] = useState<ExtractionProgress | null>(null);
  const [result, setResult] = useState<ImageExtractionResult | null>(null);
  const [selectedClusterId, setSelectedClusterId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const runnerRef = useRef<ImageExtractionRunner | null>(null);
  const previewRevokeRef = useRef<(() => void) | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragOriginRef = useRef<DragOrigin | null>(null);
  const dragMovedRef = useRef(false);
  const rectRef = useRef<NormalizedRect>(FULL_RECT);
  const lastExtractedRectRef = useRef<NormalizedRect | null>(null);
  const debounceTimerRef = useRef<number | null>(null);
  const extractionSeqRef = useRef(0);

  const clearDebounceTimer = () => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
  };

  const getRunner = (): ImageExtractionRunner => {
    if (!runnerRef.current) {
      runnerRef.current = createRunner();
    }
    return runnerRef.current;
  };

  const stopCameraStream = () => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraOpen(false);
  };

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      runnerRef.current?.dispose();
      previewRevokeRef.current?.();
      if (streamRef.current) {
        for (const track of streamRef.current.getTracks()) {
          track.stop();
        }
        streamRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (isCameraOpen && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      void videoRef.current.play().catch(() => {
        // 自動再生ポリシー等で再生できない場合は明示的エラーを抑制
      });
    }
  }, [isCameraOpen]);

  const runExtraction = async (preview: DecodedImagePreview, targetRect: NormalizedRect) => {
    const seq = extractionSeqRef.current + 1;
    extractionSeqRef.current = seq;
    lastExtractedRectRef.current = targetRect;

    setErrorMessage(null);
    setStatusNotice(null);
    setIsExtracting(true);
    setProgress({
      stage: "sampling",
      progress: 5,
      message: t.extract.analyzingProgress,
    });

    try {
      const rgba = new Uint8ClampedArray(preview.image.buffer);
      const extraction = await getRunner().extract({
        rgba,
        width: preview.image.width,
        height: preview.image.height,
        options: { rect: targetRect },
        onProgress: (nextProgress) => {
          if (extractionSeqRef.current === seq) {
            setProgress(nextProgress);
          }
        },
      });
      if (extractionSeqRef.current !== seq) {
        return;
      }
      setResult(extraction);
      setSelectedClusterId(extraction.clusters[0]?.id ?? null);
      if (extraction.clusters.length === 0) {
        setStatusNotice(t.extract.noOpaquePixels);
      }
    } catch (error) {
      if (error instanceof ImageExtractionCancelledError && error.superseded) {
        return;
      }
      if (extractionSeqRef.current !== seq) {
        return;
      }
      if (error instanceof ImageExtractionCancelledError) {
        setStatusNotice(locale === "en" ? t.extract.cancelledNotice : error.message);
      } else {
        setErrorMessage(error instanceof Error ? error.message : t.extract.extractErrorFallback);
      }
    } finally {
      if (extractionSeqRef.current === seq) {
        setIsExtracting(false);
        setProgress(null);
      }
    }
  };

  const applyLoadedPreview = async (preview: DecodedImagePreview, label: string) => {
    clearDebounceTimer();
    previewRevokeRef.current?.();
    previewRevokeRef.current = preview.revokePreviewUrl;
    setLoadedImage(preview);
    setSourceLabel(label);
    rectRef.current = FULL_RECT;
    lastExtractedRectRef.current = null;
    setRect(FULL_RECT);
    setRectDrafts(rectToDrafts(FULL_RECT));
    setResult(null);
    setSelectedClusterId(null);
    await runExtraction(preview, FULL_RECT);
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }

    setErrorMessage(null);
    setStatusNotice(null);
    setCameraError(null);

    try {
      const preview = await decodeImage(file);
      await applyLoadedPreview(preview, file.name || t.extract.defaultSourceLabel);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : t.extract.loadErrorFallback);
    }
  };

  const handleOpenCamera = async () => {
    setCameraError(null);
    setErrorMessage(null);

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setCameraError(t.extract.cameraNotSupported);
      return;
    }

    try {
      stopCameraStream();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      streamRef.current = stream;
      setIsCameraOpen(true);
    } catch (error) {
      stopCameraStream();
      setCameraError(getCameraErrorMessage(error, t.extract));
    }
  };

  const handleCaptureCameraFrame = async () => {
    const video = videoRef.current;
    if (!video || video.videoWidth <= 0 || video.videoHeight <= 0) {
      setCameraError(t.extract.cameraNotReady);
      return;
    }

    try {
      const preview = captureVideoFrameToCanvasData(video);
      stopCameraStream();
      await applyLoadedPreview(preview, t.extract.cameraFrameLabel);
    } catch (error) {
      setCameraError(error instanceof Error ? error.message : t.extract.cameraCaptureErrorFallback);
    }
  };

  const handleCancelExtraction = () => {
    getRunner().cancel();
  };

  const toNormalizedPoint = (clientX: number, clientY: number): DragOrigin | null => {
    const stage = stageRef.current;
    if (!stage) {
      return null;
    }
    const bounds = stage.getBoundingClientRect();
    if (bounds.width <= 0 || bounds.height <= 0) {
      return null;
    }
    return {
      x: Math.max(0, Math.min(1, (clientX - bounds.left) / bounds.width)),
      y: Math.max(0, Math.min(1, (clientY - bounds.top) / bounds.height)),
    };
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!loadedImage) {
      return;
    }
    const point = toNormalizedPoint(event.clientX, event.clientY);
    if (!point) {
      return;
    }
    clearDebounceTimer();
    dragOriginRef.current = point;
    dragMovedRef.current = false;
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const origin = dragOriginRef.current;
    if (!origin) {
      return;
    }
    const point = toNormalizedPoint(event.clientX, event.clientY);
    if (!point) {
      return;
    }
    const width = Math.abs(point.x - origin.x);
    const height = Math.abs(point.y - origin.y);
    if (width < 0.02 || height < 0.02) {
      return;
    }
    const nextRect = clampNormalizedRect({
      x: Math.min(origin.x, point.x),
      y: Math.min(origin.y, point.y),
      width,
      height,
    });
    dragMovedRef.current = true;
    rectRef.current = nextRect;
    setRect(nextRect);
    setRectDrafts(rectToDrafts(nextRect));
  };

  const handlePointerUp = () => {
    dragOriginRef.current = null;
    if (!dragMovedRef.current) {
      return;
    }
    dragMovedRef.current = false;
    if (!loadedImage) {
      return;
    }
    const targetRect = rectRef.current;
    if (
      lastExtractedRectRef.current &&
      rectsNearlyEqual(targetRect, lastExtractedRectRef.current)
    ) {
      return;
    }
    void runExtraction(loadedImage, targetRect);
  };

  const scheduleDebouncedExtraction = (
    preview: DecodedImagePreview,
    targetRect: NormalizedRect,
  ) => {
    clearDebounceTimer();
    debounceTimerRef.current = window.setTimeout(() => {
      debounceTimerRef.current = null;
      if (
        lastExtractedRectRef.current &&
        rectsNearlyEqual(targetRect, lastExtractedRectRef.current)
      ) {
        return;
      }
      void runExtraction(preview, targetRect);
    }, INPUT_DEBOUNCE_MS);
  };

  const handleRectPercentChange = (field: keyof NormalizedRect, rawPercentValue: string) => {
    setRectDrafts((prev) => ({ ...prev, [field]: rawPercentValue }));
    if (rawPercentValue.trim() === "") {
      return;
    }
    const parsed = Number(rawPercentValue);
    if (!Number.isFinite(parsed)) {
      return;
    }
    const unit = Math.max(0, Math.min(1, parsed / 100));
    const nextRect = clampNormalizedRect({
      ...rectRef.current,
      [field]: unit,
    });
    rectRef.current = nextRect;
    setRect(nextRect);

    const normalizedDrafts = rectToDrafts(nextRect);
    setRectDrafts({
      ...normalizedDrafts,
      [field]: rawPercentValue,
    });

    if (loadedImage) {
      scheduleDebouncedExtraction(loadedImage, nextRect);
    }
  };

  const flushPendingRectExtraction = () => {
    setRectDrafts(rectToDrafts(rectRef.current));
    if (debounceTimerRef.current !== null && loadedImage) {
      clearDebounceTimer();
      const targetRect = rectRef.current;
      if (
        !lastExtractedRectRef.current ||
        !rectsNearlyEqual(targetRect, lastExtractedRectRef.current)
      ) {
        void runExtraction(loadedImage, targetRect);
      }
    }
  };

  const handleRectInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      flushPendingRectExtraction();
    }
  };

  const handleResetRect = () => {
    clearDebounceTimer();
    dragOriginRef.current = null;
    dragMovedRef.current = false;
    rectRef.current = FULL_RECT;
    setRect(FULL_RECT);
    setRectDrafts(rectToDrafts(FULL_RECT));
    if (loadedImage) {
      void runExtraction(loadedImage, FULL_RECT);
    }
  };

  const selectedCluster = useMemo(() => {
    if (!result || result.clusters.length === 0) {
      return null;
    }
    return (
      result.clusters.find((cluster) => cluster.id === selectedClusterId) ??
      result.clusters[0] ??
      null
    );
  }, [result, selectedClusterId]);

  const nearestJapaneseColors = useMemo(() => {
    if (!selectedCluster) {
      return [];
    }
    return findNearestJapaneseColors(repository, selectedCluster.representativeLab, 5);
  }, [repository, selectedCluster]);

  return (
    <section className={styles.page} aria-labelledby="image-extract-heading">
      <header className={styles.pageHeader}>
        <h1 id="image-extract-heading" className={styles.heading}>
          {t.extract.heading}
        </h1>
        <p className={styles.lead}>{t.extract.lead}</p>
      </header>

      <aside className={styles.privacyNotice} aria-label={t.extract.privacyAriaLabel}>
        <p className={styles.privacyTitle}>{t.extract.privacyTitle}</p>
        <p className={styles.privacyText}>{t.extract.privacyText}</p>
      </aside>

      <section className={styles.card} aria-label={t.extract.inputCardAriaLabel}>
        <h2 className={styles.sectionTitle}>{t.extract.step1Title}</h2>
        <div className={styles.inputActions}>
          <label className={`${styles.fileInputLabel} ${styles.fileInputLabelPrimary}`}>
            <span>{t.extract.chooseFile}</span>
            <input
              type="file"
              accept="image/*"
              className={styles.hiddenFileInput}
              onChange={(event) => void handleFileChange(event)}
              data-testid="image-file-input"
            />
          </label>

          <label className={styles.fileInputLabel}>
            <span>{t.extract.takePhoto}</span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className={styles.hiddenFileInput}
              onChange={(event) => void handleFileChange(event)}
              data-testid="mobile-camera-input"
            />
          </label>

          <button
            type="button"
            className={styles.button}
            onClick={() => void handleOpenCamera()}
            disabled={isExtracting}
          >
            {t.extract.openLiveCamera}
          </button>
        </div>

        {cameraError && (
          <p className={styles.errorBox} role="alert">
            {cameraError}
          </p>
        )}

        {isCameraOpen && (
          <div className={styles.cameraPanel} aria-label={t.extract.cameraPreviewAriaLabel}>
            <video ref={videoRef} className={styles.cameraVideo} autoPlay playsInline muted />
            <div className={styles.cameraControls}>
              <button
                type="button"
                className={`${styles.button} ${styles.buttonPrimary}`}
                onClick={() => void handleCaptureCameraFrame()}
              >
                {t.extract.captureFrame}
              </button>
              <button type="button" className={styles.button} onClick={stopCameraStream}>
                {t.extract.closeCamera}
              </button>
            </div>
          </div>
        )}

        {errorMessage && (
          <p className={styles.errorBox} role="alert">
            {errorMessage}
          </p>
        )}

        {statusNotice && (
          <p className={styles.statusMessage} role="status">
            {statusNotice}
          </p>
        )}

        {isExtracting && progress && (
          <div className={styles.progressRow} role="status" aria-live="polite">
            <div className={styles.progressHeader}>
              <span>
                {locale === "en" ? t.extract.progressMessages[progress.stage] : progress.message}
              </span>
              <button type="button" className={styles.button} onClick={handleCancelExtraction}>
                {t.extract.cancelExtraction}
              </button>
            </div>
            <div className={styles.progressBarTrack} aria-hidden="true">
              <div
                className={styles.progressBarFill}
                style={{ width: `${Math.max(5, Math.min(100, progress.progress))}%` }}
              />
            </div>
          </div>
        )}
      </section>

      {loadedImage && (
        <div className={styles.workspaceGrid}>
          <section className={styles.card} aria-label={t.extract.rectSectionAriaLabel}>
            <h2 className={styles.sectionTitle}>{t.extract.step2Title(sourceLabel)}</h2>
            <div className={styles.previewWrapper}>
              <div
                ref={stageRef}
                className={styles.previewStage}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                data-testid="image-preview-stage"
              >
                <img
                  src={loadedImage.previewUrl}
                  alt={t.extract.previewAlt(sourceLabel)}
                  className={styles.previewImage}
                />
                <div
                  className={styles.selectionOverlay}
                  aria-hidden="true"
                  style={{
                    left: `${rect.x * 100}%`,
                    top: `${rect.y * 100}%`,
                    width: `${rect.width * 100}%`,
                    height: `${rect.height * 100}%`,
                  }}
                />
              </div>

              <p className={styles.lead}>{t.extract.rectLead}</p>

              <div className={styles.rectInputsGrid}>
                <label className={styles.rectField}>
                  <span>{t.extract.rectXLabel}</span>
                  <input
                    type="number"
                    min={0}
                    max={99}
                    value={rectDrafts.x}
                    onChange={(event) => handleRectPercentChange("x", event.target.value)}
                    onBlur={flushPendingRectExtraction}
                    onKeyDown={handleRectInputKeyDown}
                    className={styles.rectInput}
                  />
                </label>
                <label className={styles.rectField}>
                  <span>{t.extract.rectYLabel}</span>
                  <input
                    type="number"
                    min={0}
                    max={99}
                    value={rectDrafts.y}
                    onChange={(event) => handleRectPercentChange("y", event.target.value)}
                    onBlur={flushPendingRectExtraction}
                    onKeyDown={handleRectInputKeyDown}
                    className={styles.rectInput}
                  />
                </label>
                <label className={styles.rectField}>
                  <span>{t.extract.rectWidthLabel}</span>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={rectDrafts.width}
                    onChange={(event) => handleRectPercentChange("width", event.target.value)}
                    onBlur={flushPendingRectExtraction}
                    onKeyDown={handleRectInputKeyDown}
                    className={styles.rectInput}
                  />
                </label>
                <label className={styles.rectField}>
                  <span>{t.extract.rectHeightLabel}</span>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={rectDrafts.height}
                    onChange={(event) => handleRectPercentChange("height", event.target.value)}
                    onBlur={flushPendingRectExtraction}
                    onKeyDown={handleRectInputKeyDown}
                    className={styles.rectInput}
                  />
                </label>
              </div>

              <div className={styles.rectActionRow}>
                <button
                  type="button"
                  className={styles.button}
                  disabled={isFullRect(rect)}
                  onClick={handleResetRect}
                >
                  {t.extract.resetRectButton}
                </button>
                <p className={styles.autoExtractNote} role="status" aria-live="polite">
                  {isExtracting ? t.extract.autoUpdatingStatus : t.extract.autoExtractReadyNote}
                </p>
              </div>
            </div>
          </section>

          <section
            className={styles.card}
            aria-label={t.extract.resultSectionAriaLabel}
            aria-busy={isExtracting}
          >
            <h2 className={styles.sectionTitle}>{t.extract.step3Title}</h2>

            {result && (
              <>
                <p className={styles.statsList}>
                  <span>
                    {t.extract.resolutionLabel(loadedImage.image.width, loadedImage.image.height)}
                  </span>
                  <span>
                    {t.extract.validSamplesLabel(result.validPixelCount.toLocaleString())}
                  </span>
                  <span>
                    {t.extract.transparentIgnoredLabel(
                      result.ignoredTransparentPixelCount.toLocaleString(),
                    )}
                  </span>
                </p>

                {result.clusters.length > 0 && (
                  <div
                    className={`${styles.clusterList} ${isExtracting ? styles.clusterListUpdating : ""}`}
                    role="list"
                    aria-label={t.extract.clustersAriaLabel}
                  >
                    {result.clusters.map((cluster) => {
                      const isSelected = selectedCluster?.id === cluster.id;
                      const percentage = (cluster.ratio * 100).toFixed(1);
                      return (
                        <article
                          key={cluster.id}
                          role="listitem"
                          className={`${styles.clusterCard} ${isSelected ? styles.clusterCardSelected : ""}`}
                        >
                          <button
                            type="button"
                            className={styles.clusterHeaderButton}
                            onClick={() => setSelectedClusterId(cluster.id)}
                            aria-pressed={isSelected}
                          >
                            <ColorSwatch
                              hex={cluster.representativeHex}
                              label={t.extract.clusterSwatchAriaLabel(
                                cluster.rank,
                                cluster.representativeHex,
                              )}
                              size="sm"
                              {...(styles.clusterSwatch ? { className: styles.clusterSwatch } : {})}
                            />
                            <div className={styles.clusterMeta}>
                              <div className={styles.clusterTitleRow}>
                                <span>{t.extract.rankTitle(cluster.rank)}</span>
                                <span className={styles.clusterRatio}>
                                  {t.extract.ratioLabel(percentage)}
                                </span>
                              </div>
                              <span className={styles.clusterSub}>
                                {t.extract.clusterSubLabel(cluster.representativeHex)}
                              </span>
                            </div>
                          </button>

                          <ColorValueDisplay
                            calculated={cluster.representativeCalculated}
                            variant="compact"
                          />
                        </article>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      )}

      {selectedCluster && (
        <section className={styles.card} aria-label={t.extract.selectedClusterAriaLabel}>
          <h2 className={styles.sectionTitle}>
            {t.extract.selectedClusterHeading(selectedCluster.rank)}
          </h2>

          <div className={styles.detailBlock}>
            <div className={styles.medoidRow}>
              <ColorSwatch
                hex={selectedCluster.representativeHex}
                label={t.extract.repSwatchAriaLabel(selectedCluster.representativeHex)}
                size="sm"
                {...(styles.detailSwatch ? { className: styles.detailSwatch } : {})}
              />
              <div>
                <strong>{t.extract.repTitle}</strong>
                <div className={styles.nearestMeta}>{t.extract.repNote}</div>
              </div>
            </div>

            <ColorValueDisplay calculated={selectedCluster.representativeCalculated} />

            <div className={styles.medoidRow}>
              <ColorSwatch
                hex={selectedCluster.medoidHex}
                label={t.extract.medoidSwatchAriaLabel(selectedCluster.medoidHex)}
                size="sm"
              />
              <div>
                <strong>{t.extract.medoidTitle(selectedCluster.medoidHex)}</strong>
                <div className={styles.nearestMeta}>
                  {t.extract.medoidNote(
                    selectedCluster.medoidRgb.r,
                    selectedCluster.medoidRgb.g,
                    selectedCluster.medoidRgb.b,
                  )}
                </div>
              </div>
            </div>

            <div>
              <h3 className={styles.sectionTitle}>{t.extract.nearestHeading}</h3>
              <ul className={styles.nearestList}>
                {nearestJapaneseColors.map((item) => {
                  const hex = item.entry.preferredValue.calculated.hex;
                  const primaryName = formatColorPrimaryName(item.entry.color, locale);
                  const secondaryName = formatColorSecondaryName(item.entry.color, locale);
                  return (
                    <li key={item.entry.color.id} className={styles.nearestItem}>
                      <div className={styles.nearestMain}>
                        <ColorSwatch hex={hex} label={`${primaryName} (${hex})`} size="sm" />
                        <div>
                          <div className={styles.nearestName}>
                            <span translate="no">{primaryName}</span>
                            {secondaryName ? `（${secondaryName}）` : ""}
                          </div>
                          <div className={styles.nearestMeta}>
                            <span translate="no">{hex}</span> ・ ΔE00: {item.deltaE00.toFixed(2)}
                          </div>
                        </div>
                      </div>

                      <div className={styles.nearestLinks}>
                        <Link
                          to={`/dictionary/${encodeURIComponent(item.entry.color.id)}`}
                          className={styles.inlineLink}
                        >
                          {t.extract.viewInDictionary}
                        </Link>
                        <Link
                          to={`/harmony?base=${encodeURIComponent(item.entry.preferredValue.value.id)}`}
                          className={styles.inlineLink}
                        >
                          {t.extract.proposeHarmony}
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </section>
      )}
    </section>
  );
}
