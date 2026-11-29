import type { ColorRepository } from "../../data/colorRepository";
import type { Lab } from "../../domain/color/colorTypes";
import { extractColorClusters } from "../../domain/image/clustering";
import { sampleRgbaBuffer } from "../../domain/image/imageSampler";
import type { ImageExtractionOptions, ImageExtractionResult } from "../../domain/image/imageTypes";
import { findNearestColors, type NearestColorEntry } from "../dictionary/dictionaryService";
import type {
  ImageWorkerExtractRequest,
  ImageWorkerResponse,
  ImageWorkerStage,
} from "../../workers/imageWorkerProtocol";

export const MAX_IMAGE_CANVAS_EDGE = 1280;

export class ImageExtractionCancelledError extends Error {
  constructor(message = "色抽出をキャンセルしました。") {
    super(message);
    this.name = "ImageExtractionCancelledError";
  }
}

export interface DecodedImageData {
  readonly buffer: ArrayBuffer;
  readonly width: number;
  readonly height: number;
  readonly naturalWidth: number;
  readonly naturalHeight: number;
}

export interface DecodedImagePreview {
  readonly image: DecodedImageData;
  readonly previewUrl: string;
  readonly revokePreviewUrl: () => void;
}

export interface ExtractionProgress {
  readonly stage: ImageWorkerStage;
  readonly progress: number;
  readonly message: string;
}

export interface ExtractionRunParams {
  readonly rgba: Uint8ClampedArray;
  readonly width: number;
  readonly height: number;
  readonly options?: ImageExtractionOptions;
  readonly onProgress?: (progress: ExtractionProgress) => void;
}

export interface WorkerLike {
  postMessage: (message: ImageWorkerExtractRequest, transfer?: Transferable[]) => void;
  terminate: () => void;
  onmessage: ((event: MessageEvent<ImageWorkerResponse>) => void) | null;
  onerror: ((event: { message?: string }) => void) | null;
}

export interface ImageExtractionRunner {
  extract: (params: ExtractionRunParams) => Promise<ImageExtractionResult>;
  cancel: () => void;
  dispose: () => void;
}

/**
 * 同期版画像色抽出パイプライン（単体テストおよび Worker 非対応環境フォールバック用）。
 */
export function extractColorsSync(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  options: ImageExtractionOptions = {},
): ImageExtractionResult {
  const sampling = sampleRgbaBuffer(rgba, width, height, {
    ...(options.rect !== undefined ? { rect: options.rect } : {}),
    ...(options.maxSamples !== undefined ? { maxSamples: options.maxSamples } : {}),
    ...(options.alphaThreshold !== undefined ? { alphaThreshold: options.alphaThreshold } : {}),
  });
  return extractColorClusters(sampling, options);
}

/**
 * 指定 Lab 値に最も近い収録和色を上位 limit 件返す。
 */
export function findNearestJapaneseColors(
  repository: ColorRepository,
  lab: Lab,
  limit = 5,
): readonly NearestColorEntry[] {
  return findNearestColors(repository, lab, { limit });
}

function createDefaultWorker(): WorkerLike | null {
  if (typeof Worker === "undefined") {
    return null;
  }
  return new Worker(new URL("../../workers/imageProcessing.worker.ts", import.meta.url), {
    type: "module",
  }) as unknown as WorkerLike;
}

/**
 * Web Worker + Transferable ArrayBuffer を用いて非同期・キャンセル可能に色抽出を行うランナー。
 */
export function createImageExtractionRunner(
  workerFactory: () => WorkerLike | null = createDefaultWorker,
): ImageExtractionRunner {
  let worker: WorkerLike | null = null;
  let nextRequestId = 1;
  let activeRequestId: number | null = null;
  let rejectPending: ((reason?: unknown) => void) | null = null;
  let resolvePending: ((value: ImageExtractionResult) => void) | null = null;
  let activeOnProgress: ((progress: ExtractionProgress) => void) | undefined;

  const clearPending = () => {
    activeRequestId = null;
    rejectPending = null;
    resolvePending = null;
    activeOnProgress = undefined;
  };

  const disposeWorker = () => {
    if (worker) {
      worker.onmessage = null;
      worker.onerror = null;
      worker.terminate();
      worker = null;
    }
  };

  const attachWorker = (): WorkerLike | null => {
    if (worker) {
      return worker;
    }
    try {
      const created = workerFactory();
      if (!created) {
        return null;
      }
      created.onmessage = (event: MessageEvent<ImageWorkerResponse>) => {
        const data = event.data;
        if (data.requestId !== activeRequestId) {
          return;
        }
        if (data.type === "progress") {
          activeOnProgress?.({
            stage: data.stage,
            progress: data.progress,
            message: data.message,
          });
          return;
        }
        if (data.type === "result") {
          const resolve = resolvePending;
          clearPending();
          resolve?.(data.result);
          return;
        }
        if (data.type === "error") {
          const reject = rejectPending;
          clearPending();
          reject?.(new Error(data.message));
        }
      };

      created.onerror = (event: { message?: string }) => {
        const reject = rejectPending;
        clearPending();
        disposeWorker();
        reject?.(new Error(event.message || "色抽出Workerでエラーが発生しました。"));
      };

      worker = created;
      return worker;
    } catch {
      return null;
    }
  };

  const cancel = () => {
    const reject = rejectPending;
    clearPending();
    disposeWorker();
    reject?.(new ImageExtractionCancelledError());
  };

  const extract = (params: ExtractionRunParams): Promise<ImageExtractionResult> => {
    if (activeRequestId !== null) {
      cancel();
    }

    const requestId = nextRequestId;
    nextRequestId += 1;

    return new Promise<ImageExtractionResult>((resolve, reject) => {
      activeRequestId = requestId;
      resolvePending = resolve;
      rejectPending = reject;
      activeOnProgress = params.onProgress;

      const activeWorker = attachWorker();
      if (!activeWorker) {
        params.onProgress?.({
          stage: "sampling",
          progress: 25,
          message: "画像を解析しています…",
        });

        setTimeout(() => {
          if (activeRequestId !== requestId) {
            return;
          }
          try {
            const result = extractColorsSync(
              params.rgba,
              params.width,
              params.height,
              params.options,
            );
            if (activeRequestId !== requestId) {
              return;
            }
            clearPending();
            resolve(result);
          } catch (error) {
            if (activeRequestId !== requestId) {
              return;
            }
            clearPending();
            reject(error);
          }
        }, 0);
        return;
      }

      // 呼び出し元のバッファを破壊しないようコピーを作成して Transferable として転送する
      const cloned = new Uint8ClampedArray(params.rgba);
      const buffer = cloned.buffer;
      const message: ImageWorkerExtractRequest = {
        type: "extract",
        requestId,
        buffer,
        width: params.width,
        height: params.height,
        ...(params.options !== undefined ? { options: params.options } : {}),
      };
      activeWorker.postMessage(message, [buffer]);
    });
  };

  const dispose = () => {
    if (activeRequestId !== null) {
      cancel();
    } else {
      disposeWorker();
    }
  };

  return { extract, cancel, dispose };
}

function fitWithinMaxEdge(
  naturalWidth: number,
  naturalHeight: number,
  maxEdge: number,
): { width: number; height: number } {
  if (naturalWidth <= 0 || naturalHeight <= 0) {
    throw new Error("画像の寸法を取得できませんでした。");
  }
  const longest = Math.max(naturalWidth, naturalHeight);
  if (longest <= maxEdge) {
    return { width: naturalWidth, height: naturalHeight };
  }
  const scale = maxEdge / longest;
  return {
    width: Math.max(1, Math.round(naturalWidth * scale)),
    height: Math.max(1, Math.round(naturalHeight * scale)),
  };
}

function readCanvasPixels(
  drawSource: CanvasImageSource,
  naturalWidth: number,
  naturalHeight: number,
  maxEdge: number,
): DecodedImageData {
  const { width, height } = fitWithinMaxEdge(naturalWidth, naturalHeight, maxEdge);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    throw new Error("Canvas 2D コンテキストを初期化できませんでした。");
  }
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(drawSource, 0, 0, width, height);
  const imageData = ctx.getImageData(0, 0, width, height);
  const cloned = new Uint8ClampedArray(imageData.data);
  return {
    buffer: cloned.buffer,
    width,
    height,
    naturalWidth,
    naturalHeight,
  };
}

/**
 * 選択画像ファイル (PNG / JPEG / WebP 等) をデコードし、縮小済み RGBA バッファを返す。
 */
export async function decodeImageFileToCanvasData(
  file: Blob,
  maxEdge = MAX_IMAGE_CANVAS_EDGE,
): Promise<DecodedImagePreview> {
  const objectUrl = URL.createObjectURL(file);

  try {
    if (typeof createImageBitmap === "function") {
      try {
        const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
        try {
          const image = readCanvasPixels(bitmap, bitmap.width, bitmap.height, maxEdge);
          return {
            image,
            previewUrl: objectUrl,
            revokePreviewUrl: () => URL.revokeObjectURL(objectUrl),
          };
        } finally {
          bitmap.close();
        }
      } catch {
        // createImageBitmap が未対応オプション等で失敗した場合は Image 要素へフォールバックする
      }
    }

    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () =>
        reject(new Error("画像の読み込みに失敗しました。対応形式の画像を選んでください。"));
      el.src = objectUrl;
    });

    const image = readCanvasPixels(img, img.naturalWidth, img.naturalHeight, maxEdge);
    return {
      image,
      previewUrl: objectUrl,
      revokePreviewUrl: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (error) {
    URL.revokeObjectURL(objectUrl);
    throw error;
  }
}

/**
 * ライブカメラ映像 (HTMLVideoElement) から1フレームを静止画・RGBAバッファとして取得する。
 */
export function captureVideoFrameToCanvasData(
  video: HTMLVideoElement,
  maxEdge = MAX_IMAGE_CANVAS_EDGE,
): DecodedImagePreview {
  const naturalWidth = video.videoWidth;
  const naturalHeight = video.videoHeight;
  const { width, height } = fitWithinMaxEdge(naturalWidth, naturalHeight, maxEdge);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    throw new Error("カメラ映像のキャプチャ用 Canvas を初期化できませんでした。");
  }
  ctx.drawImage(video, 0, 0, width, height);
  const imageData = ctx.getImageData(0, 0, width, height);
  const cloned = new Uint8ClampedArray(imageData.data);
  const previewUrl = canvas.toDataURL("image/png");

  return {
    image: {
      buffer: cloned.buffer,
      width,
      height,
      naturalWidth,
      naturalHeight,
    },
    previewUrl,
    revokePreviewUrl: () => {},
  };
}
