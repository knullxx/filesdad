import { detectDeviceProfile, purgeCanvas, type DeviceProfile } from "@/lib/pdf/limits";
import { ImageProcessingError, throwIfImageAborted } from "@/lib/image/errors";
import { validatePixelBounds } from "@/lib/image/math";
import type { ImageInspectionResult, ImageOutputMime, TransformConfig } from "@/lib/image/types";

export interface DecodedDrawable {
  readonly width: number;
  readonly height: number;
  readonly drawable: CanvasImageSource;
  readonly close: () => void;
}

/**
 * Decode a validated image Blob via createImageBitmap with HTMLImageElement fallback.
 * Guarantees caller can always clean up GPU/bitmap memory in finally.
 */
export async function decodeBlobToDrawable(
  blob: Blob,
  filename: string,
): Promise<DecodedDrawable> {
  if (typeof window === "undefined") {
    throw new ImageProcessingError("CORRUPTED", "Browser image decoding is unavailable here.");
  }

  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(blob);
      return {
        width: bitmap.width,
        height: bitmap.height,
        drawable: bitmap,
        close: () => {
          try {
            bitmap.close();
          } catch {
            // Ignore double-close
          }
        },
      };
    } catch {
      // Fallback to HTMLImageElement below
    }
  }

  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`Could not decode image "${filename}".`));
      el.src = objectUrl;
    });
    return {
      width: img.naturalWidth,
      height: img.naturalHeight,
      drawable: img,
      close: () => {
        URL.revokeObjectURL(objectUrl);
      },
    };
  } catch {
    URL.revokeObjectURL(objectUrl);
    throw new ImageProcessingError(
      "CORRUPTED",
      `Could not decode "${filename}". The image may be corrupted or use an unsupported subformat.`,
    );
  }
}

/**
 * Probe whether an already-decoded image actually contains non-opaque pixels (alpha < 255)
 * on a tiny <= 64x64 probe canvas (negligible memory, immediately purged).
 */
export function probeAlphaChannel(decoded: DecodedDrawable): boolean {
  const probeW = Math.max(1, Math.min(64, decoded.width));
  const probeH = Math.max(1, Math.min(64, decoded.height));
  const canvas = document.createElement("canvas");
  canvas.width = probeW;
  canvas.height = probeH;
  try {
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return false;
    ctx.clearRect(0, 0, probeW, probeH);
    ctx.drawImage(decoded.drawable, 0, 0, probeW, probeH);
    const data = ctx.getImageData(0, 0, probeW, probeH).data;
    for (let i = 3; i < data.length; i += 4) {
      if ((data[i] ?? 255) < 255) {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  } finally {
    purgeCanvas(canvas);
  }
}

export async function inspectImageFile(
  file: Blob,
  filename: string,
): Promise<ImageInspectionResult> {
  const decoded = await decodeBlobToDrawable(file, filename);
  try {
    if (decoded.width <= 0 || decoded.height <= 0) {
      throw new ImageProcessingError("CORRUPTED", `"${filename}" has invalid zero dimensions.`);
    }
    const hasTransparency = probeAlphaChannel(decoded);
    return {
      width: decoded.width,
      height: decoded.height,
      hasTransparency,
    };
  } finally {
    decoded.close();
  }
}

export async function encodeCanvasBlob(
  canvas: HTMLCanvasElement,
  mimeType: ImageOutputMime,
  quality?: number,
): Promise<Blob> {
  const blob = await new Promise<Blob | null>((resolve) => {
    const q = mimeType === "image/png" ? undefined : quality;
    canvas.toBlob((out) => resolve(out), mimeType, q);
  });

  if (!blob || blob.size === 0) {
    throw new ImageProcessingError(
      "UNSUPPORTED_ENCODE",
      `Your browser could not encode output as ${mimeType.replace("image/", "").toUpperCase()}.`,
    );
  }

  // Per HTML Canvas spec, unsupported MIME types silently fall back to image/png.
  if (blob.type && blob.type !== mimeType) {
    throw new ImageProcessingError(
      "UNSUPPORTED_ENCODE",
      `This browser does not support encoding ${mimeType.replace("image/", "").toUpperCase()} natively (fell back to ${blob.type}).`,
    );
  }

  return blob;
}

export interface CanvasRenderRequest {
  readonly file: Blob;
  readonly filename: string;
  readonly outputMime: ImageOutputMime;
  readonly quality?: number;
  readonly targetWidth?: number;
  readonly targetHeight?: number;
  readonly sourceRect?: {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
  };
  readonly transform?: TransformConfig;
  readonly jpegBackground?: string;
  readonly profile?: DeviceProfile;
  readonly signal?: AbortSignal;
}

export interface CanvasRenderOutput {
  readonly blob: Blob;
  readonly width: number;
  readonly height: number;
  readonly sourceWidth: number;
  readonly sourceHeight: number;
  readonly sourceHadTransparency: boolean;
  readonly flattenedTransparency: boolean;
}

/**
 * Shared sequential image canvas pipeline with strict pixel limits, transparency handling,
 * bitmap disposal, and canvas purging.
 */
export async function renderImageOnCanvas(
  req: CanvasRenderRequest,
): Promise<CanvasRenderOutput> {
  throwIfImageAborted(req.signal);
  const profile = req.profile ?? detectDeviceProfile();

  const decoded = await decodeBlobToDrawable(req.file, req.filename);
  const canvas = document.createElement("canvas");

  try {
    throwIfImageAborted(req.signal);

    // Protect device from extreme input bitmaps before rendering
    validatePixelBounds(
      decoded.width,
      decoded.height,
      profile.maxCanvasPixels * 2,
      `Source image "${req.filename}"`,
    );

    const sx = req.sourceRect ? req.sourceRect.x : 0;
    const sy = req.sourceRect ? req.sourceRect.y : 0;
    const sw = req.sourceRect ? req.sourceRect.width : decoded.width;
    const sh = req.sourceRect ? req.sourceRect.height : decoded.height;

    const baseOutW = req.targetWidth ?? sw;
    const baseOutH = req.targetHeight ?? sh;

    const rotation = req.transform?.rotation ?? 0;
    const swapped = rotation === 90 || rotation === 270;
    const finalW = Math.max(1, Math.round(swapped ? baseOutH : baseOutW));
    const finalH = Math.max(1, Math.round(swapped ? baseOutW : baseOutH));

    validatePixelBounds(finalW, finalH, profile.maxCanvasPixels, `Output "${req.filename}"`);

    const sourceHadTransparency = probeAlphaChannel(decoded);
    const flattenedTransparency = sourceHadTransparency && req.outputMime === "image/jpeg";

    canvas.width = finalW;
    canvas.height = finalH;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new ImageProcessingError("CORRUPTED", "Unable to initialize 2D image canvas context.");
    }

    if (req.outputMime === "image/jpeg") {
      ctx.fillStyle = req.jpegBackground ?? "#ffffff";
      ctx.fillRect(0, 0, finalW, finalH);
    } else {
      ctx.clearRect(0, 0, finalW, finalH);
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    ctx.save();
    ctx.translate(finalW / 2, finalH / 2);
    if (rotation !== 0) {
      ctx.rotate((rotation * Math.PI) / 180);
    }
    const scaleX = req.transform?.flipHorizontal ? -1 : 1;
    const scaleY = req.transform?.flipVertical ? -1 : 1;
    if (scaleX !== 1 || scaleY !== 1) {
      ctx.scale(scaleX, scaleY);
    }

    const drawW = Math.max(1, Math.round(baseOutW));
    const drawH = Math.max(1, Math.round(baseOutH));
    ctx.drawImage(decoded.drawable, sx, sy, sw, sh, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();

    throwIfImageAborted(req.signal);
    const blob = await encodeCanvasBlob(canvas, req.outputMime, req.quality);

    return {
      blob,
      width: finalW,
      height: finalH,
      sourceWidth: decoded.width,
      sourceHeight: decoded.height,
      sourceHadTransparency,
      flattenedTransparency,
    };
  } finally {
    decoded.close();
    purgeCanvas(canvas);
  }
}
