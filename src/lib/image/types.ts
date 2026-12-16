import type { SupportedFileKind } from "@/lib/validation/magicBytes";

export type ImageFormatKind = Exclude<SupportedFileKind, "pdf">;

export type ImageOutputMime = "image/png" | "image/jpeg" | "image/webp";

export type CropAspectPreset = "free" | "1:1" | "4:3" | "16:9";

export type ResizeFormatChoice = "match" | "png" | "jpg" | "webp";

export type CompressFormatChoice = "match" | "webp" | "jpg";

export type RightAngleRotation = 0 | 90 | 180 | 270;

export interface PixelDimensions {
  readonly width: number;
  readonly height: number;
}

export interface CropRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface ImageInspectionResult {
  readonly width: number;
  readonly height: number;
  readonly hasTransparency: boolean;
}

export interface ProcessedImageFileResult {
  readonly filename: string;
  readonly blob: Blob;
  readonly mimeType: ImageOutputMime;
  readonly width: number;
  readonly height: number;
  readonly originalBytes: number;
  readonly outputBytes: number;
  readonly savedPercent: number;
  readonly didShrink: boolean;
  readonly preservedTransparency: boolean;
  readonly flattenedTransparency: boolean;
}

export interface TransformConfig {
  readonly rotation: RightAngleRotation;
  readonly flipHorizontal: boolean;
  readonly flipVertical: boolean;
}
