export type ImageErrorCode =
  | "EMPTY"
  | "INVALID_FORMAT"
  | "INVALID_DIMENSIONS"
  | "CORRUPTED"
  | "TOO_LARGE"
  | "UNSUPPORTED_ENCODE"
  | "CANCELLED"
  | "UNKNOWN";

export class ImageProcessingError extends Error {
  readonly code: ImageErrorCode;

  constructor(code: ImageErrorCode, message: string) {
    super(message);
    this.name = "ImageProcessingError";
    this.code = code;
  }
}

export function throwIfImageAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new DOMException("Image operation was cancelled.", "AbortError");
  }
}
