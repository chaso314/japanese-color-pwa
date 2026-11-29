import type { ImageExtractionOptions, ImageExtractionResult } from "../domain/image/imageTypes";

export type ImageWorkerStage = "sampling" | "clustering";

export interface ImageWorkerExtractRequest {
  readonly type: "extract";
  readonly requestId: number;
  readonly buffer: ArrayBuffer;
  readonly width: number;
  readonly height: number;
  readonly options?: ImageExtractionOptions;
}

export interface ImageWorkerProgressResponse {
  readonly type: "progress";
  readonly requestId: number;
  readonly stage: ImageWorkerStage;
  readonly progress: number;
  readonly message: string;
}

export interface ImageWorkerResultResponse {
  readonly type: "result";
  readonly requestId: number;
  readonly result: ImageExtractionResult;
}

export interface ImageWorkerErrorResponse {
  readonly type: "error";
  readonly requestId: number;
  readonly message: string;
}

export type ImageWorkerResponse =
  ImageWorkerProgressResponse | ImageWorkerResultResponse | ImageWorkerErrorResponse;
