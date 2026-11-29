import { extractColorClusters } from "../domain/image/clustering";
import { sampleRgbaBuffer } from "../domain/image/imageSampler";
import type { ImageExtractionOptions } from "../domain/image/imageTypes";
import type { ImageWorkerExtractRequest, ImageWorkerResponse } from "./imageWorkerProtocol";

interface WorkerScopeLike {
  postMessage: (message: ImageWorkerResponse) => void;
  onmessage: ((event: MessageEvent<ImageWorkerExtractRequest>) => void) | null;
}

const workerScope = globalThis as unknown as WorkerScopeLike;

function postWorkerMessage(message: ImageWorkerResponse): void {
  workerScope.postMessage(message);
}

export function handleWorkerMessage(request: ImageWorkerExtractRequest): void {
  if (request.type !== "extract") {
    return;
  }

  const { requestId, buffer, width, height, options } = request;

  try {
    postWorkerMessage({
      type: "progress",
      requestId,
      stage: "sampling",
      progress: 15,
      message: "選択範囲のピクセルをサンプリングしています…",
    });

    const rgba = new Uint8ClampedArray(buffer);
    const sampling = sampleRgbaBuffer(rgba, width, height, {
      ...(options?.rect !== undefined ? { rect: options.rect } : {}),
      ...(options?.maxSamples !== undefined ? { maxSamples: options.maxSamples } : {}),
      ...(options?.alphaThreshold !== undefined ? { alphaThreshold: options.alphaThreshold } : {}),
    });

    postWorkerMessage({
      type: "progress",
      requestId,
      stage: "clustering",
      progress: 60,
      message: "CIELAB色空間で代表色をクラスタリングしています…",
    });

    const clusterOptions: ImageExtractionOptions = {
      ...(options ?? {}),
    };
    const result = extractColorClusters(sampling, clusterOptions);

    postWorkerMessage({
      type: "result",
      requestId,
      result,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "画像の色抽出中に不明なエラーが発生しました。";
    postWorkerMessage({
      type: "error",
      requestId,
      message,
    });
  }
}

workerScope.onmessage = (event: MessageEvent<ImageWorkerExtractRequest>) => {
  handleWorkerMessage(event.data);
};
