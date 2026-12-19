import { clampCropRect } from "@/lib/image/math";
import type { CropRect, PixelDimensions } from "@/lib/image/types";

export interface PassportPhotoPreset {
  readonly id: string;
  readonly country: string;
  readonly label: string;
  readonly printWidthMm: number;
  readonly printHeightMm: number;
  readonly printDisplay: string;
  readonly defaultDpi: number;
  readonly digitalReferenceNote: string;
}

export const PASSPORT_PRESETS: readonly PassportPhotoPreset[] = [
  {
    id: "us-2x2",
    country: "United States",
    label: "US Passport / Visa (2 × 2 in)",
    printWidthMm: 50.8,
    printHeightMm: 50.8,
    printDisplay: "2 × 2 in (51 × 51 mm)",
    defaultDpi: 300,
    digitalReferenceNote: "600 × 600 px at 300 DPI (digital portals commonly cite 600×600 to 1200×1200 px).",
  },
  {
    id: "uk-35x45",
    country: "United Kingdom",
    label: "UK Passport / ID (35 × 45 mm)",
    printWidthMm: 35,
    printHeightMm: 45,
    printDisplay: "35 × 45 mm (1.38 × 1.77 in)",
    defaultDpi: 450,
    digitalReferenceNote: "413 × 531 px at 300 DPI for print; 620 × 797 px at 450 DPI for digital width >= 600 px.",
  },
  {
    id: "ca-50x70",
    country: "Canada",
    label: "Canada Passport / PR (50 × 70 mm)",
    printWidthMm: 50,
    printHeightMm: 70,
    printDisplay: "50 × 70 mm (1.97 × 2.76 in)",
    defaultDpi: 300,
    digitalReferenceNote: "591 × 827 px at 300 DPI for print; switch to 600 DPI (1181 × 1654 px) for higher-res digital.",
  },
  {
    id: "schengen-35x45",
    country: "Schengen / EU",
    label: "Schengen Visa (35 × 45 mm)",
    printWidthMm: 35,
    printHeightMm: 45,
    printDisplay: "35 × 45 mm",
    defaultDpi: 300,
    digitalReferenceNote: "413 × 531 px at 300 DPI (7:9 portrait ratio).",
  },
  {
    id: "in-35x45",
    country: "India / Global ID",
    label: "Standard ID / OCI (35 × 45 mm)",
    printWidthMm: 35,
    printHeightMm: 45,
    printDisplay: "35 × 45 mm",
    defaultDpi: 300,
    digitalReferenceNote: "413 × 531 px at 300 DPI. Check portal KB limits separately.",
  },
  {
    id: "custom",
    country: "Custom",
    label: "Custom Dimensions",
    printWidthMm: 0,
    printHeightMm: 0,
    printDisplay: "User-defined pixels",
    defaultDpi: 300,
    digitalReferenceNote: "Specify custom pixel width and height directly.",
  },
];

export function getPassportPresetById(id: string): PassportPhotoPreset {
  return PASSPORT_PRESETS.find((preset) => preset.id === id) ?? PASSPORT_PRESETS[0]!;
}

/**
 * Convert physical dimensions (millimeters) and print DPI into exact integer pixels.
 * 1 inch = 25.4 mm.
 */
export function computePixelsFromMillimeters(
  widthMm: number,
  heightMm: number,
  dpi: number,
): PixelDimensions {
  const safeDpi = Math.max(72, Math.min(1200, Math.round(dpi)));
  const safeW = Math.max(1, widthMm);
  const safeH = Math.max(1, heightMm);
  return {
    width: Math.max(1, Math.round((safeW / 25.4) * safeDpi)),
    height: Math.max(1, Math.round((safeH / 25.4) * safeDpi)),
  };
}

/**
 * Compute centered crop box within an image matching a target aspect ratio (targetW / targetH).
 */
export function computeCenteredRatioCrop(
  imgWidth: number,
  imgHeight: number,
  targetWidth: number,
  targetHeight: number,
): CropRect {
  const w = Math.max(1, Math.floor(imgWidth));
  const h = Math.max(1, Math.floor(imgHeight));
  const ratio = Math.max(0.1, targetWidth / Math.max(1, targetHeight));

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
