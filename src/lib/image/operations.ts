import { buildOutputFilename } from "@/lib/files/sanitizeFilename";
import { buildZipBlob } from "@/lib/files/zipBuilder";
import { renderImageOnCanvas, type CanvasRenderRequest, type CanvasRenderOutput } from "@/lib/image/canvasEngine";
import { ImageProcessingError, throwIfImageAborted } from "@/lib/image/errors";
import {
  calculateImageSavings,
  clampCropRect,
  computeLockedDimensions,
  extensionForMime,
  mimeForKind,
  resolveUniqueZipName,
} from "@/lib/image/math";
import type {
  CompressFormatChoice,
  CropRect,
  ImageFormatKind,
  ImageOutputMime,
  ProcessedImageFileResult,
  ResizeFormatChoice,
  TransformConfig,
} from "@/lib/image/types";

export type ImageRendererFn = (req: CanvasRenderRequest) => Promise<CanvasRenderOutput>;

export interface ImageInputItem {
  readonly file: Blob;
  readonly name: string;
  readonly kind: ImageFormatKind;
}

export interface BatchProgressCallbacks {
  readonly signal?: AbortSignal;
  readonly onProgress?: (percent: number, label: string) => void;
  readonly renderer?: ImageRendererFn;
}

function buildResultEntry(
  filename: string,
  mimeType: ImageOutputMime,
  originalBytes: number,
  rendered: CanvasRenderOutput,
): ProcessedImageFileResult {
  const { savedPercent, didShrink } = calculateImageSavings(originalBytes, rendered.blob.size);
  return {
    filename,
    blob: rendered.blob,
    mimeType,
    width: rendered.width,
    height: rendered.height,
    originalBytes,
    outputBytes: rendered.blob.size,
    savedPercent,
    didShrink,
    preservedTransparency: rendered.sourceHadTransparency && !rendered.flattenedTransparency,
    flattenedTransparency: rendered.flattenedTransparency,
  };
}

export async function packageProcessedImages(
  results: readonly ProcessedImageFileResult[],
  zipFilename: string,
): Promise<{
  readonly isZip: boolean;
  readonly primaryBlob: Blob;
  readonly primaryFilename: string;
}> {
  if (results.length === 1) {
    return {
      isZip: false,
      primaryBlob: results[0]!.blob,
      primaryFilename: results[0]!.filename,
    };
  }

  const usedNames = new Set<string>();
  const entries: { filename: string; bytes: Uint8Array }[] = [];
  for (const item of results) {
    const uniqueName = resolveUniqueZipName(item.filename, usedNames);
    const ab = await item.blob.arrayBuffer();
    entries.push({ filename: uniqueName, bytes: new Uint8Array(ab) });
  }
  const zipBlob = await buildZipBlob(entries);
  return {
    isZip: true,
    primaryBlob: zipBlob,
    primaryFilename: zipFilename,
  };
}

/**
 * 1. JPG to PNG (lossless conversion, batch supported, preserves original dimensions)
 */
export async function convertJpgToPngBatch(
  inputs: readonly ImageInputItem[],
  callbacks: BatchProgressCallbacks = {},
): Promise<readonly ProcessedImageFileResult[]> {
  if (inputs.length === 0) {
    throw new ImageProcessingError("EMPTY", "Select at least one JPG or JPEG image.");
  }
  const renderer = callbacks.renderer ?? renderImageOnCanvas;
  const results: ProcessedImageFileResult[] = [];

  for (let i = 0; i < inputs.length; i += 1) {
    throwIfImageAborted(callbacks.signal);
    const input = inputs[i]!;
    if (input.kind !== "jpg") {
      throw new ImageProcessingError(
        "INVALID_FORMAT",
        `"${input.name}" is ${input.kind.toUpperCase()}, expected JPG/JPEG.`,
      );
    }
    callbacks.onProgress?.(
      Math.round((i / inputs.length) * 90),
      `Converting ${i + 1} of ${inputs.length}: ${input.name}`,
    );

    const rendered = await renderer({
      file: input.file,
      filename: input.name,
      outputMime: "image/png",
      signal: callbacks.signal,
    });

    const filename = buildOutputFilename(input.name, "converted", "png");
    results.push(buildResultEntry(filename, "image/png", input.file.size, rendered));
  }

  callbacks.onProgress?.(100, "Done");
  return results;
}

/**
 * 2. Compress Image (JPEG, PNG lossless, WebP, with optional WebP/JPG conversion)
 */
export async function compressImageBatch(
  inputs: readonly ImageInputItem[],
  options: {
    readonly quality: number;
    readonly formatChoice: CompressFormatChoice;
    readonly jpegBackground?: string;
  } & BatchProgressCallbacks,
): Promise<readonly ProcessedImageFileResult[]> {
  if (inputs.length === 0) {
    throw new ImageProcessingError("EMPTY", "Select at least one image to compress.");
  }
  const renderer = options.renderer ?? renderImageOnCanvas;
  const safeQuality = Math.max(0.15, Math.min(0.95, options.quality));
  const results: ProcessedImageFileResult[] = [];

  for (let i = 0; i < inputs.length; i += 1) {
    throwIfImageAborted(options.signal);
    const input = inputs[i]!;
    options.onProgress?.(
      Math.round((i / inputs.length) * 90),
      `Compressing ${i + 1} of ${inputs.length}: ${input.name}`,
    );

    let outputMime: ImageOutputMime;
    if (options.formatChoice === "webp") {
      outputMime = "image/webp";
    } else if (options.formatChoice === "jpg") {
      outputMime = "image/jpeg";
    } else {
      outputMime = mimeForKind(input.kind);
    }

    const rendered = await renderer({
      file: input.file,
      filename: input.name,
      outputMime,
      quality: safeQuality,
      jpegBackground: options.jpegBackground,
      signal: options.signal,
    });

    const ext = extensionForMime(outputMime);
    const filename = buildOutputFilename(input.name, "compressed", ext);
    results.push(buildResultEntry(filename, outputMime, input.file.size, rendered));
  }

  options.onProgress?.(100, "Done");
  return results;
}

/**
 * 3. Resize Image (exact custom pixels or aspect-locked per image, selectable output format)
 */
export async function resizeImageBatch(
  inputs: readonly ImageInputItem[],
  options: {
    readonly width: number;
    readonly height: number;
    readonly maintainAspectRatio: boolean;
    readonly formatChoice: ResizeFormatChoice;
    readonly quality: number;
    readonly jpegBackground?: string;
    readonly getSourceDimensions?: (item: ImageInputItem) => Promise<{ width: number; height: number }>;
  } & BatchProgressCallbacks,
): Promise<readonly ProcessedImageFileResult[]> {
  if (inputs.length === 0) {
    throw new ImageProcessingError("EMPTY", "Select at least one image to resize.");
  }
  const renderer = options.renderer ?? renderImageOnCanvas;
  const results: ProcessedImageFileResult[] = [];

  for (let i = 0; i < inputs.length; i += 1) {
    throwIfImageAborted(options.signal);
    const input = inputs[i]!;
    options.onProgress?.(
      Math.round((i / inputs.length) * 90),
      `Resizing ${i + 1} of ${inputs.length}: ${input.name}`,
    );

    let targetW = Math.max(1, Math.round(options.width));
    let targetH = Math.max(1, Math.round(options.height));

    if (options.maintainAspectRatio && options.getSourceDimensions) {
      const dims = await options.getSourceDimensions(input);
      const locked = computeLockedDimensions(dims.width, dims.height, targetW, "width");
      targetW = locked.width;
      targetH = locked.height;
    }

    const outputMime: ImageOutputMime =
      options.formatChoice === "match"
        ? mimeForKind(input.kind)
        : options.formatChoice === "png"
          ? "image/png"
          : options.formatChoice === "webp"
            ? "image/webp"
            : "image/jpeg";

    const rendered = await renderer({
      file: input.file,
      filename: input.name,
      outputMime,
      quality: options.quality,
      targetWidth: targetW,
      targetHeight: targetH,
      jpegBackground: options.jpegBackground,
      signal: options.signal,
    });

    const ext = extensionForMime(outputMime);
    const filename = buildOutputFilename(input.name, `${rendered.width}x${rendered.height}`, ext);
    results.push(buildResultEntry(filename, outputMime, input.file.size, rendered));
  }

  options.onProgress?.(100, "Done");
  return results;
}

/**
 * 4. Crop Image (exact pixel slice clamped within source bounds, transparency preserved unless JPG selected)
 */
export async function cropSingleImage(
  input: ImageInputItem,
  options: {
    readonly cropRect: CropRect;
    readonly sourceWidth: number;
    readonly sourceHeight: number;
    readonly outputMime?: ImageOutputMime;
    readonly quality?: number;
    readonly jpegBackground?: string;
  } & BatchProgressCallbacks,
): Promise<ProcessedImageFileResult> {
  const renderer = options.renderer ?? renderImageOnCanvas;
  const safeRect = clampCropRect(options.cropRect, options.sourceWidth, options.sourceHeight);
  const outputMime = options.outputMime ?? mimeForKind(input.kind);

  options.onProgress?.(35, `Cropping ${input.name}...`);
  const rendered = await renderer({
    file: input.file,
    filename: input.name,
    outputMime,
    quality: options.quality ?? 0.9,
    sourceRect: safeRect,
    targetWidth: safeRect.width,
    targetHeight: safeRect.height,
    jpegBackground: options.jpegBackground,
    signal: options.signal,
  });

  options.onProgress?.(100, "Done");
  const ext = extensionForMime(outputMime);
  const filename = buildOutputFilename(input.name, `cropped-${rendered.width}x${rendered.height}`, ext);
  return buildResultEntry(filename, outputMime, input.file.size, rendered);
}

/**
 * 5. PNG/JPG to WebP (preserves transparency cleanly on PNGs, quality slider)
 */
export async function convertToWebpBatch(
  inputs: readonly ImageInputItem[],
  options: {
    readonly quality: number;
  } & BatchProgressCallbacks,
): Promise<readonly ProcessedImageFileResult[]> {
  if (inputs.length === 0) {
    throw new ImageProcessingError("EMPTY", "Select at least one PNG or JPG image.");
  }
  const renderer = options.renderer ?? renderImageOnCanvas;
  const safeQuality = Math.max(0.15, Math.min(0.95, options.quality));
  const results: ProcessedImageFileResult[] = [];

  for (let i = 0; i < inputs.length; i += 1) {
    throwIfImageAborted(options.signal);
    const input = inputs[i]!;
    if (input.kind !== "png" && input.kind !== "jpg") {
      throw new ImageProcessingError(
        "INVALID_FORMAT",
        `"${input.name}" is ${input.kind.toUpperCase()}, expected PNG or JPG/JPEG.`,
      );
    }

    options.onProgress?.(
      Math.round((i / inputs.length) * 90),
      `Converting ${i + 1} of ${inputs.length} to WebP: ${input.name}`,
    );

    const rendered = await renderer({
      file: input.file,
      filename: input.name,
      outputMime: "image/webp",
      quality: safeQuality,
      signal: options.signal,
    });

    const filename = buildOutputFilename(input.name, "webp", "webp");
    results.push(buildResultEntry(filename, "image/webp", input.file.size, rendered));
  }

  options.onProgress?.(100, "Done");
  return results;
}

/**
 * 6. Flip & Rotate Image (left/right 90°, horizontal/vertical flip, batch supported)
 */
export async function flipRotateImageBatch(
  inputs: readonly ImageInputItem[],
  options: {
    readonly transform: TransformConfig;
    readonly quality?: number;
  } & BatchProgressCallbacks,
): Promise<readonly ProcessedImageFileResult[]> {
  if (inputs.length === 0) {
    throw new ImageProcessingError("EMPTY", "Select at least one image to rotate or flip.");
  }
  const renderer = options.renderer ?? renderImageOnCanvas;
  const results: ProcessedImageFileResult[] = [];

  for (let i = 0; i < inputs.length; i += 1) {
    throwIfImageAborted(options.signal);
    const input = inputs[i]!;
    options.onProgress?.(
      Math.round((i / inputs.length) * 90),
      `Transforming ${i + 1} of ${inputs.length}: ${input.name}`,
    );

    const outputMime = mimeForKind(input.kind);
    const rendered = await renderer({
      file: input.file,
      filename: input.name,
      outputMime,
      quality: options.quality ?? 0.92,
      transform: options.transform,
      signal: options.signal,
    });

    const ext = extensionForMime(outputMime);
    const tags: string[] = [];
    if (options.transform.rotation !== 0) tags.push(`rot${options.transform.rotation}`);
    if (options.transform.flipHorizontal) tags.push("fliph");
    if (options.transform.flipVertical) tags.push("flipv");
    const suffix = tags.length > 0 ? tags.join("-") : "transformed";

    const filename = buildOutputFilename(input.name, suffix, ext);
    results.push(buildResultEntry(filename, outputMime, input.file.size, rendered));
  }

  options.onProgress?.(100, "Done");
  return results;
}
