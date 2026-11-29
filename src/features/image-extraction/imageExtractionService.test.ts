import { describe, expect, it, vi } from "vitest";
import { getDefaultColorRepository } from "../../data/colorRepository";
import { hexToLab } from "../../domain/color/colorConverter";
import { IMAGE_EXTRACTION_ALGORITHM_VERSION } from "../../domain/image/imageTypes";
import type {
  ImageWorkerExtractRequest,
  ImageWorkerResponse,
} from "../../workers/imageWorkerProtocol";
import {
  createImageExtractionRunner,
  extractColorsSync,
  findNearestJapaneseColors,
  ImageExtractionCancelledError,
  type WorkerLike,
} from "./imageExtractionService";

function createMockWorkerHarness() {
  let lastRequest: ImageWorkerExtractRequest | null = null;
  let terminateCount = 0;

  const worker: WorkerLike = {
    onmessage: null,
    onerror: null,
    postMessage: (message) => {
      lastRequest = message;
    },
    terminate: () => {
      terminateCount += 1;
    },
  };

  return {
    worker,
    getLastRequest: () => lastRequest,
    getTerminateCount: () => terminateCount,
    emitMessage: (payload: ImageWorkerResponse) => {
      worker.onmessage?.({ data: payload } as MessageEvent<ImageWorkerResponse>);
    },
    emitError: (message: string) => {
      worker.onerror?.({ message });
    },
  };
}

describe("imageExtractionService", () => {
  it("finds nearest recorded Japanese colors sorted by ΔE00", () => {
    const repo = getDefaultColorRepository();
    const nearest = findNearestJapaneseColors(repo, hexToLab("#C9171E"), 5);

    expect(nearest).toHaveLength(5);
    for (let i = 1; i < nearest.length; i += 1) {
      expect(nearest[i]!.deltaE00).toBeGreaterThanOrEqual(nearest[i - 1]!.deltaE00);
    }
    expect(nearest[0]?.deltaE00).toBeLessThan(15);
  });

  it("receives progress and ignores stale requestId responses from Worker", async () => {
    const harness = createMockWorkerHarness();
    const runner = createImageExtractionRunner(() => harness.worker);
    const onProgress = vi.fn();

    const rgba = new Uint8ClampedArray([201, 23, 30, 255, 22, 94, 131, 255]);
    const syncResult = extractColorsSync(rgba, 2, 1);

    const promise = runner.extract({
      rgba,
      width: 2,
      height: 1,
      onProgress,
    });

    const req = harness.getLastRequest();
    expect(req).not.toBeNull();
    expect(req?.type).toBe("extract");

    // Stale message should be ignored
    harness.emitMessage({
      type: "progress",
      requestId: 9999,
      stage: "sampling",
      progress: 99,
      message: "stale",
    });
    expect(onProgress).not.toHaveBeenCalled();

    // Matching progress & result
    harness.emitMessage({
      type: "progress",
      requestId: req!.requestId,
      stage: "clustering",
      progress: 60,
      message: "clustering",
    });
    expect(onProgress).toHaveBeenCalledWith({
      stage: "clustering",
      progress: 60,
      message: "clustering",
    });

    harness.emitMessage({
      type: "result",
      requestId: req!.requestId,
      result: syncResult,
    });

    const resolved = await promise;
    expect(resolved.algorithmVersion).toBe(IMAGE_EXTRACTION_ALGORITHM_VERSION);
    expect(resolved.clusters).toHaveLength(2);
    runner.dispose();
  });

  it("cancels an in-flight extraction and terminates the worker", async () => {
    const harness = createMockWorkerHarness();
    const runner = createImageExtractionRunner(() => harness.worker);
    const rgba = new Uint8ClampedArray([201, 23, 30, 255]);

    const promise = runner.extract({
      rgba,
      width: 1,
      height: 1,
    });

    runner.cancel();

    await expect(promise).rejects.toBeInstanceOf(ImageExtractionCancelledError);
    expect(harness.getTerminateCount()).toBe(1);
  });

  it("falls back to main-thread async execution when Worker is unavailable", async () => {
    const runner = createImageExtractionRunner(() => null);
    const rgba = new Uint8ClampedArray([201, 23, 30, 255, 201, 23, 30, 255]);
    const result = await runner.extract({
      rgba,
      width: 2,
      height: 1,
    });

    expect(result.clusters).toHaveLength(1);
    expect(result.clusters[0]?.representativeHex).toBe("#C9171E");
  });
});
