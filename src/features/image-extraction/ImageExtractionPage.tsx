import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { ColorSwatch } from "../../components/ColorSwatch";
import { ColorValueDisplay } from "../../components/ColorValueDisplay";
import type { ColorRepository } from "../../data/colorRepository";
import { clampNormalizedRect } from "../../domain/image/imageSampler";
import type { ImageExtractionResult, NormalizedRect } from "../../domain/image/imageTypes";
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

interface DragOrigin {
  readonly x: number;
  readonly y: number;
}

function formatPercent(value: number): number {
  return Math.round(value * 100);
}

function getCameraErrorMessage(error: unknown): string {
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError" || error.name === "SecurityError") {
      return "カメラへのアクセス権限が許可されませんでした。ブラウザ設定からカメラ許可を有効にするか、画像ファイル選択をご利用ください。";
    }
    if (error.name === "NotFoundError" || error.name === "DevicesNotFoundError") {
      return "利用可能なカメラが見つかりませんでした。画像ファイル選択をご利用ください。";
    }
    if (error.name === "NotReadableError") {
      return "他のアプリがカメラを使用中です。閉じてから再度お試しください。";
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return "カメラを起動できませんでした。画像ファイル選択をご利用ください。";
}

/**
 * 画像からの代表3色抽出および近似和色検索画面。
 */
export function ImageExtractionPage({
  repository,
  decodeImage = decodeImageFileToCanvasData,
  createRunner = createImageExtractionRunner,
}: ImageExtractionPageProps) {
  const [loadedImage, setLoadedImage] = useState<DecodedImagePreview | null>(null);
  const [sourceLabel, setSourceLabel] = useState<string>("");
  const [rect, setRect] = useState<NormalizedRect>(FULL_RECT);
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
    setErrorMessage(null);
    setStatusNotice(null);
    setIsExtracting(true);
    setProgress({
      stage: "sampling",
      progress: 5,
      message: "画像を解析しています…",
    });

    try {
      const rgba = new Uint8ClampedArray(preview.image.buffer);
      const extraction = await getRunner().extract({
        rgba,
        width: preview.image.width,
        height: preview.image.height,
        options: { rect: targetRect },
        onProgress: (nextProgress) => {
          setProgress(nextProgress);
        },
      });
      setResult(extraction);
      setSelectedClusterId(extraction.clusters[0]?.id ?? null);
      if (extraction.clusters.length === 0) {
        setStatusNotice(
          "選択範囲に不透明なピクセルが見つかりませんでした。範囲を広げるか別の画像を選択してください。",
        );
      }
    } catch (error) {
      if (error instanceof ImageExtractionCancelledError) {
        setStatusNotice(error.message);
      } else {
        setErrorMessage(
          error instanceof Error ? error.message : "画像から色を抽出できませんでした。",
        );
      }
    } finally {
      setIsExtracting(false);
      setProgress(null);
    }
  };

  const applyLoadedPreview = async (preview: DecodedImagePreview, label: string) => {
    previewRevokeRef.current?.();
    previewRevokeRef.current = preview.revokePreviewUrl;
    setLoadedImage(preview);
    setSourceLabel(label);
    setRect(FULL_RECT);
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
      await applyLoadedPreview(preview, file.name || "選択画像");
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "選択された画像を読み込めませんでした。",
      );
    }
  };

  const handleOpenCamera = async () => {
    setCameraError(null);
    setErrorMessage(null);

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        "このブラウザではライブカメラを利用できません。「端末カメラで撮影」または「画像ファイルを選ぶ」をご利用ください。",
      );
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
      setCameraError(getCameraErrorMessage(error));
    }
  };

  const handleCaptureCameraFrame = async () => {
    const video = videoRef.current;
    if (!video || video.videoWidth <= 0 || video.videoHeight <= 0) {
      setCameraError("カメラ映像の準備が完了していません。少し待ってから再度お試しください。");
      return;
    }

    try {
      const preview = captureVideoFrameToCanvasData(video);
      stopCameraStream();
      await applyLoadedPreview(preview, "カメラ撮影フレーム");
    } catch (error) {
      setCameraError(
        error instanceof Error ? error.message : "カメラ映像から静止画を取得できませんでした。",
      );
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
    if (!loadedImage || isExtracting) {
      return;
    }
    const point = toNormalizedPoint(event.clientX, event.clientY);
    if (!point) {
      return;
    }
    dragOriginRef.current = point;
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
    setRect(
      clampNormalizedRect({
        x: Math.min(origin.x, point.x),
        y: Math.min(origin.y, point.y),
        width,
        height,
      }),
    );
  };

  const handlePointerUp = () => {
    dragOriginRef.current = null;
  };

  const handleRectPercentChange = (field: keyof NormalizedRect, rawPercentValue: string) => {
    const parsed = Number(rawPercentValue);
    if (!Number.isFinite(parsed)) {
      return;
    }
    const unit = Math.max(0, Math.min(1, parsed / 100));
    setRect((prev) =>
      clampNormalizedRect({
        ...prev,
        [field]: unit,
      }),
    );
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
          画像からの色抽出
        </h1>
        <p className={styles.lead}>
          写真やカメラ画像から主要な色を上位3クラスタまで抽出し、近い日本の伝統色・和色を調べます。
        </p>
      </header>

      <aside className={styles.privacyNotice} aria-label="プライバシーと色抽出の前提">
        <p className={styles.privacyTitle}>端末内完結処理（サーバー送信なし）</p>
        <p className={styles.privacyText}>
          選択・撮影した画像はブラウザ内の Canvas と Web Worker
          だけで解析され、外部サーバーへ送信・保存されません。光源や撮影環境により実際の染織色・物理色とは見え方が異なる場合があります。
        </p>
      </aside>

      <section className={styles.card} aria-label="画像入力">
        <h2 className={styles.sectionTitle}>1. 画像を読み込む</h2>
        <div className={styles.inputActions}>
          <label className={`${styles.fileInputLabel} ${styles.fileInputLabelPrimary}`}>
            <span>画像ファイルを選ぶ</span>
            <input
              type="file"
              accept="image/*"
              className={styles.hiddenFileInput}
              onChange={(event) => void handleFileChange(event)}
              data-testid="image-file-input"
            />
          </label>

          <label className={styles.fileInputLabel}>
            <span>端末カメラで撮影</span>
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
            ライブカメラを起動
          </button>
        </div>

        {cameraError && (
          <p className={styles.errorBox} role="alert">
            {cameraError}
          </p>
        )}

        {isCameraOpen && (
          <div className={styles.cameraPanel} aria-label="ライブカメラプレビュー">
            <video ref={videoRef} className={styles.cameraVideo} autoPlay playsInline muted />
            <div className={styles.cameraControls}>
              <button
                type="button"
                className={`${styles.button} ${styles.buttonPrimary}`}
                onClick={() => void handleCaptureCameraFrame()}
              >
                このフレームを取り込む
              </button>
              <button type="button" className={styles.button} onClick={stopCameraStream}>
                カメラを閉じる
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
              <span>{progress.message}</span>
              <button type="button" className={styles.button} onClick={handleCancelExtraction}>
                抽出をキャンセル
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
          <section className={styles.card} aria-label="抽出範囲の選択">
            <h2 className={styles.sectionTitle}>2. 解析範囲を調整する（{sourceLabel}）</h2>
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
                  alt={`${sourceLabel} のプレビュー`}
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

              <p className={styles.lead}>
                画像上をドラッグするか、下の数値入力で解析範囲（%）を指定できます。
              </p>

              <div className={styles.rectInputsGrid}>
                <label className={styles.rectField}>
                  <span>X (%)</span>
                  <input
                    type="number"
                    min={0}
                    max={99}
                    value={formatPercent(rect.x)}
                    onChange={(event) => handleRectPercentChange("x", event.target.value)}
                    className={styles.rectInput}
                  />
                </label>
                <label className={styles.rectField}>
                  <span>Y (%)</span>
                  <input
                    type="number"
                    min={0}
                    max={99}
                    value={formatPercent(rect.y)}
                    onChange={(event) => handleRectPercentChange("y", event.target.value)}
                    className={styles.rectInput}
                  />
                </label>
                <label className={styles.rectField}>
                  <span>幅 (%)</span>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={formatPercent(rect.width)}
                    onChange={(event) => handleRectPercentChange("width", event.target.value)}
                    className={styles.rectInput}
                  />
                </label>
                <label className={styles.rectField}>
                  <span>高さ (%)</span>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={formatPercent(rect.height)}
                    onChange={(event) => handleRectPercentChange("height", event.target.value)}
                    className={styles.rectInput}
                  />
                </label>
              </div>

              <div className={styles.rectActionRow}>
                <button
                  type="button"
                  className={`${styles.button} ${styles.buttonPrimary}`}
                  disabled={isExtracting}
                  onClick={() => void runExtraction(loadedImage, rect)}
                >
                  この範囲から色を抽出
                </button>
                <button
                  type="button"
                  className={styles.button}
                  disabled={isExtracting}
                  onClick={() => {
                    setRect(FULL_RECT);
                    void runExtraction(loadedImage, FULL_RECT);
                  }}
                >
                  全範囲にリセット
                </button>
              </div>
            </div>
          </section>

          <section className={styles.card} aria-label="抽出結果">
            <h2 className={styles.sectionTitle}>3. 抽出された主要色（上位3クラスタ）</h2>

            {result && (
              <>
                <p className={styles.statsList}>
                  <span>
                    解析解像度: {loadedImage.image.width}×{loadedImage.image.height}
                  </span>
                  <span>有効サンプル: {result.validPixelCount.toLocaleString()}点</span>
                  <span>透過除外: {result.ignoredTransparentPixelCount.toLocaleString()}点</span>
                </p>

                {result.clusters.length > 0 && (
                  <div className={styles.clusterList} role="list" aria-label="抽出クラスタ一覧">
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
                              label={`抽出第${cluster.rank}位 ${cluster.representativeHex}`}
                              size="sm"
                              {...(styles.clusterSwatch ? { className: styles.clusterSwatch } : {})}
                            />
                            <div className={styles.clusterMeta}>
                              <div className={styles.clusterTitleRow}>
                                <span>第{cluster.rank}位</span>
                                <span className={styles.clusterRatio}>占有率 {percentage}%</span>
                              </div>
                              <span className={styles.clusterSub}>
                                代表色 {cluster.representativeHex}（クリックで近似和色を表示）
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
        <section className={styles.card} aria-label="選択クラスタの詳細と近似和色">
          <h2 className={styles.sectionTitle}>
            第{selectedCluster.rank}位の色詳細と近似和色（上位5件）
          </h2>

          <div className={styles.detailBlock}>
            <div className={styles.medoidRow}>
              <ColorSwatch
                hex={selectedCluster.representativeHex}
                label={`代表色 ${selectedCluster.representativeHex}`}
                size="sm"
                {...(styles.detailSwatch ? { className: styles.detailSwatch } : {})}
              />
              <div>
                <strong>クラスタ代表色（重み付きLab中央値）</strong>
                <div className={styles.nearestMeta}>
                  実データ内の分布中央値から算出した代表色です（収録済み和色そのものではありません）。
                </div>
              </div>
            </div>

            <ColorValueDisplay calculated={selectedCluster.representativeCalculated} />

            <div className={styles.medoidRow}>
              <ColorSwatch
                hex={selectedCluster.medoidHex}
                label={`メドイド実色 ${selectedCluster.medoidHex}`}
                size="sm"
              />
              <div>
                <strong>実ピクセル代表（メドイド）: {selectedCluster.medoidHex}</strong>
                <div className={styles.nearestMeta}>
                  RGB({selectedCluster.medoidRgb.r}, {selectedCluster.medoidRgb.g},{" "}
                  {selectedCluster.medoidRgb.b}) — 画像内に実際に存在した代表色に最も近いピクセル
                </div>
              </div>
            </div>

            <div>
              <h3 className={styles.sectionTitle}>近似和色（CIEDE2000順）</h3>
              <ul className={styles.nearestList}>
                {nearestJapaneseColors.map((item) => {
                  const hex = item.entry.preferredValue.calculated.hex;
                  return (
                    <li key={item.entry.color.id} className={styles.nearestItem}>
                      <div className={styles.nearestMain}>
                        <ColorSwatch
                          hex={hex}
                          label={`${item.entry.color.name} (${hex})`}
                          size="sm"
                        />
                        <div>
                          <div className={styles.nearestName}>
                            {item.entry.color.name}（{item.entry.color.reading}）
                          </div>
                          <div className={styles.nearestMeta}>
                            {hex} ・ ΔE00: {item.deltaE00.toFixed(2)}
                          </div>
                        </div>
                      </div>

                      <div className={styles.nearestLinks}>
                        <Link
                          to={`/dictionary/${encodeURIComponent(item.entry.color.id)}`}
                          className={styles.inlineLink}
                        >
                          辞典で見る
                        </Link>
                        <Link
                          to={`/harmony?base=${encodeURIComponent(item.entry.preferredValue.value.id)}`}
                          className={styles.inlineLink}
                        >
                          この和色で配色提案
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
