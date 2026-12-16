import { ImageProcessingError } from "@/lib/image/errors";
import type { CropAspectPreset, CropRect, ImageFormatKind, ImageOutputMime, PixelDimensions, RightAngleRotation } from "@/lib/image/types";

export function mimeForKind(kind: ImageFormatKind): ImageOutputMime {
  if (kind === "png") return "image/png";
  if (kind === "webp") return "image/webp";
  return "image/jpeg";
}

export function extensionForMime(mime: ImageOutputMime): "png" | "jpg" | "webp" {
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  return "jpg";
}

export function computeLockedDimensions(
  origWidth: number,
  origHeight: number,
  nextValue: number,
  axis: "width" | "height",
): PixelDimensions {
  const safeOrigW = Math.max(1, Math.round(origWidth));
  const safeOrigH = Math.max(1, Math.round(origHeight));
  const safeNext = Math.max(1, Math.round(nextValue));

  if (axis === "width") {
    return {
      width: safeNext,
      height: Math.max(1, Math.round((safeNext * safeOrigH) / safeOrigW)),
    };
  }
  return {
    width: Math.max(1, Math.round((safeNext * safeOrigW) / safeOrigH)),
    height: safeNext,
  };
}

export function aspectRatioNumber(preset: CropAspectPreset): number | null {
  switch (preset) {
    case "1:1":
      return 1;
    case "4:3":
      return 4 / 3;
    case "16:9":
      return 16 / 9;
    default:
      return null;
  }
}

export function clampCropRect(rect: CropRect, imgWidth: number, imgHeight: number): CropRect {
  const maxW = Math.max(1, Math.floor(imgWidth));
  const maxH = Math.max(1, Math.floor(imgHeight));
  const x = Math.max(0, Math.min(maxW - 1, Math.round(rect.x)));
  const y = Math.max(0, Math.min(maxH - 1, Math.round(rect.y)));
  const width = Math.max(1, Math.min(maxW - x, Math.round(rect.width)));
  const height = Math.max(1, Math.min(maxH - y, Math.round(rect.height)));
  return { x, y, width, height };
}

export function computeCenteredAspectCrop(
  imgWidth: number,
  imgHeight: number,
  preset: CropAspectPreset,
): CropRect {
  const w = Math.max(1, Math.floor(imgWidth));
  const h = Math.max(1, Math.floor(imgHeight));
  const ratio = aspectRatioNumber(preset);
  if (!ratio) {
    // 80% centered starter crop for "free"
    const cropW = Math.max(1, Math.round(w * 0.8));
    const cropH = Math.max(1, Math.round(h * 0.8));
    return clampCropRect(
      {
        x: Math.round((w - cropW) / 2),
        y: Math.round((h - cropH) / 2),
        width: cropW,
        height: cropH,
      },
      w,
      h,
    );
  }

  let cropW = w;
  let cropH = Math.round(cropW / ratio);
  if (cropH > h) {
    cropH = h;
    cropW = Math.round(cropH * ratio);
  }
  return clampCropRect(
    {
      x: Math.round((w - cropW) / 2),
      y: Math.round((h - cropH) / 2),
      width: cropW,
      height: cropH,
    },
    w,
    h,
  );
}

export function computeRotatedDimensions(
  width: number,
  height: number,
  rotation: RightAngleRotation,
): PixelDimensions {
  const normalized = ((rotation % 360) + 360) % 360;
  if (normalized === 90 || normalized === 270) {
    return { width: height, height: width };
  }
  return { width, height };
}

export function normalizeRightAngleRotation(angle: number): RightAngleRotation {
  const normalized = ((Math.round(angle / 90) * 90) % 360 + 360) % 360;
  if (normalized === 90) return 90;
  if (normalized === 180) return 180;
  if (normalized === 270) return 270;
  return 0;
}

export function calculateImageSavings(
  originalBytes: number,
  outputBytes: number,
): { readonly savedPercent: number; readonly didShrink: boolean } {
  if (originalBytes <= 0) {
    return { savedPercent: 0, didShrink: false };
  }
  if (outputBytes >= originalBytes) {
    return { savedPercent: 0, didShrink: false };
  }
  const pct = Math.max(0, Math.round(((originalBytes - outputBytes) / originalBytes) * 100));
  return { savedPercent: pct, didShrink: true };
}

export function validatePixelBounds(
  width: number,
  height: number,
  maxPixels: number,
  label = "Image",
): void {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new ImageProcessingError("CORRUPTED", `${label} dimensions (${width}×${height}) are invalid.`);
  }
  const total = width * height;
  if (total > maxPixels) {
    throw new ImageProcessingError(
      "TOO_LARGE",
      `${label} dimensions (${width}×${height} px = ${(total / 1_000_000).toFixed(1)} MP) exceed the ${(maxPixels / 1_000_000).toFixed(0)} MP safe browser canvas limit on this device.`,
    );
  }
}

export function resolveUniqueZipName(candidate: string, used: Set<string>): string {
  if (!used.has(candidate)) {
    used.add(candidate);
    return candidate;
  }
  const dot = candidate.lastIndexOf(".");
  const base = dot > 0 ? candidate.slice(0, dot) : candidate;
  const ext = dot > 0 ? candidate.slice(dot) : "";
  let counter = 2;
  while (used.has(`${base}-${counter}${ext}`)) {
    counter += 1;
  }
  const unique = `${base}-${counter}${ext}`;
  used.add(unique);
  return unique;
}
