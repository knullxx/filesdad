import { buildOutputFilename } from "@/lib/files/sanitizeFilename";
import { renderImageOnCanvas } from "@/lib/image/canvasEngine";
import { ImageProcessingError, throwIfImageAborted } from "@/lib/image/errors";
import { extensionForMime } from "@/lib/image/math";
import type { ImageRendererFn } from "@/lib/image/operations";
import type { ImageFormatKind, ImageOutputMime } from "@/lib/image/types";

export interface TargetSizeRequest {
  readonly file: Blob;
  readonly filename: string;
  readonly sourceKind: ImageFormatKind;
  readonly sourceWidth: number;
  readonly sourceHeight: number;
  readonly targetBytes: number;
  readonly outputMime: Exclude<ImageOutputMime, "image/png">;
  readonly allowDownscale: boolean;
  readonly maxWidth?: number;
  readonly signal?: AbortSignal;
  readonly onProgress?: (percent: number, label: string) => void;
  readonly renderer?: ImageRendererFn;
}

export interface TargetSizeOutcome {
  readonly filename: string;
  readonly blob: Blob;
  readonly mimeType: Exclude<ImageOutputMime, "image/png">;
  readonly width: number;
  readonly height: number;
  readonly originalWidth: number;
  readonly originalHeight: number;
  readonly originalBytes: number;
  readonly outputBytes: number;
  readonly targetBytes: number;
  readonly achievedTarget: boolean;
  readonly finalQuality: number;
  readonly didDownscale: boolean;
  readonly flattenedTransparency: boolean;
  readonly preservedTransparency: boolean;
  readonly attempts: number;
  readonly summaryNote: string;
}

const SCALE_STEPS = [1, 0.85, 0.72, 0.58, 0.45, 0.34, 0.25] as const;

/**
 * Compute initial target dimensions respecting an optional maxWidth ceiling
 * while preserving aspect ratio.
 */
export function computeStartingTargetDimensions(
  origWidth: number,
  origHeight: number,
  maxWidth?: number,
): { readonly width: number; readonly height: number } {
  const safeW = Math.max(1, Math.round(origWidth));
  const safeH = Math.max(1, Math.round(origHeight));
  if (!maxWidth || maxWidth <= 0 || safeW <= maxWidth) {
    return { width: safeW, height: safeH };
  }
  return {
    width: Math.max(1, Math.round(maxWidth)),
    height: Math.max(1, Math.round((maxWidth * safeH) / safeW)),
  };
}

/**
 * Iterative binary-search quality + optional progressive downscaling solver targeting
 * a user-specified byte ceiling. Never claims exact target success unless outputBytes <= targetBytes.
 */
export async function compressImageToTargetBytes(
  req: TargetSizeRequest,
): Promise<TargetSizeOutcome> {
  if (!Number.isFinite(req.targetBytes) || req.targetBytes < 1024) {
    throw new ImageProcessingError("INVALID_DIMENSIONS", "Target size must be at least 1 KB.");
  }

  const renderer = req.renderer ?? renderImageOnCanvas;
  const startDims = computeStartingTargetDimensions(req.sourceWidth, req.sourceHeight, req.maxWidth);
  const scalesToTry = req.allowDownscale ? SCALE_STEPS : ([1] as const);

  let attempts = 0;
  let bestUnderTarget: {
    blob: Blob;
    width: number;
    height: number;
    quality: number;
    flattenedTransparency: boolean;
    sourceHadTransparency: boolean;
  } | null = null;

  let smallestOverall: {
    blob: Blob;
    width: number;
    height: number;
    quality: number;
    flattenedTransparency: boolean;
    sourceHadTransparency: boolean;
  } | null = null;

  const renderAt = async (width: number, height: number, quality: number) => {
    attempts += 1;
    const out = await renderer({
      file: req.file,
      filename: req.filename,
      outputMime: req.outputMime,
      quality,
      targetWidth: width,
      targetHeight: height,
      signal: req.signal,
    });
    if (!smallestOverall || out.blob.size < smallestOverall.blob.size) {
      smallestOverall = {
        blob: out.blob,
        width: out.width,
        height: out.height,
        quality,
        flattenedTransparency: out.flattenedTransparency,
        sourceHadTransparency: out.sourceHadTransparency,
      };
    }
    return out;
  };

  for (let sIdx = 0; sIdx < scalesToTry.length; sIdx += 1) {
    throwIfImageAborted(req.signal);
    const scale = scalesToTry[sIdx]!;
    const trialW = Math.max(96, Math.round(startDims.width * scale));
    const trialH = Math.max(96, Math.round(startDims.height * scale));
    if (sIdx > 0 && trialW === startDims.width && trialH === startDims.height) {
      continue;
    }

    req.onProgress?.(
      Math.min(90, Math.round(((sIdx + 0.2) / scalesToTry.length) * 90)),
      `Testing ${trialW} × ${trialH} px against target...`,
    );

    // First check high quality (0.92) to avoid degrading images that already fit easily
    const highProbe = await renderAt(trialW, trialH, 0.92);
    if (highProbe.blob.size <= req.targetBytes) {
      bestUnderTarget = {
        blob: highProbe.blob,
        width: highProbe.width,
        height: highProbe.height,
        quality: 0.92,
        flattenedTransparency: highProbe.flattenedTransparency,
        sourceHadTransparency: highProbe.sourceHadTransparency,
      };
      break;
    }

    // Check minimum acceptable quality floor (0.12) before binary searching
    const lowProbe = await renderAt(trialW, trialH, 0.12);
    if (lowProbe.blob.size > req.targetBytes) {
      // Even at quality 0.12, this resolution is too heavy — try next smaller scale if allowed
      continue;
    }

    bestUnderTarget = {
      blob: lowProbe.blob,
      width: lowProbe.width,
      height: lowProbe.height,
      quality: 0.12,
      flattenedTransparency: lowProbe.flattenedTransparency,
      sourceHadTransparency: lowProbe.sourceHadTransparency,
    };

    // Binary search [0.12, 0.92] to maximize visual quality within targetBytes
    let lo = 0.12;
    let hi = 0.92;
    for (let iter = 0; iter < 6; iter += 1) {
      throwIfImageAborted(req.signal);
      const mid = Number(((lo + hi) / 2).toFixed(3));
      const probe = await renderAt(trialW, trialH, mid);
      if (probe.blob.size <= req.targetBytes) {
        bestUnderTarget = {
          blob: probe.blob,
          width: probe.width,
          height: probe.height,
          quality: mid,
          flattenedTransparency: probe.flattenedTransparency,
          sourceHadTransparency: probe.sourceHadTransparency,
        };
        lo = mid;
      } else {
        hi = mid;
      }
    }
    break;
  }

  const chosen = bestUnderTarget ?? smallestOverall;
  if (!chosen) {
    throw new ImageProcessingError("CORRUPTED", `Unable to encode "${req.filename}".`);
  }

  req.onProgress?.(100, "Done");

  const achievedTarget = chosen.blob.size <= req.targetBytes;
  const didDownscale = chosen.width < req.sourceWidth || chosen.height < req.sourceHeight;
  const ext = extensionForMime(req.outputMime);
  const filename = buildOutputFilename(req.filename, `target-${Math.round(req.targetBytes / 1024)}kb`, ext);

  let summaryNote: string;
  if (achievedTarget) {
    summaryNote = didDownscale
      ? `Target met cleanly (${chosen.width} × ${chosen.height} px at ${Math.round(chosen.quality * 100)}% quality).`
      : `Target met at original ${chosen.width} × ${chosen.height} px (${Math.round(chosen.quality * 100)}% quality).`;
  } else {
    summaryNote = req.allowDownscale
      ? `Closest achievable output was ${(chosen.blob.size / 1024).toFixed(1)} KB even after quality reduction and safe downscaling. Try raising the target KB or switching output format to WebP.`
      : `Target could not be reached at ${chosen.width} × ${chosen.height} px without unacceptable quality loss. Enable automatic dimension scaling or raise the KB limit.`;
  }

  return {
    filename,
    blob: chosen.blob,
    mimeType: req.outputMime,
    width: chosen.width,
    height: chosen.height,
    originalWidth: req.sourceWidth,
    originalHeight: req.sourceHeight,
    originalBytes: req.file.size,
    outputBytes: chosen.blob.size,
    targetBytes: req.targetBytes,
    achievedTarget,
    finalQuality: chosen.quality,
    didDownscale,
    flattenedTransparency: chosen.flattenedTransparency,
    preservedTransparency: chosen.sourceHadTransparency && !chosen.flattenedTransparency,
    attempts,
    summaryNote,
  };
}
