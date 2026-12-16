import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { ImageProcessingError } from "@/lib/image/errors";
import {
  calculateImageSavings,
  clampCropRect,
  computeCenteredAspectCrop,
  computeLockedDimensions,
  computeRotatedDimensions,
  normalizeRightAngleRotation,
  resolveUniqueZipName,
  validatePixelBounds,
} from "@/lib/image/math";
import {
  compressImageBatch,
  convertJpgToPngBatch,
  convertToWebpBatch,
  cropSingleImage,
  flipRotateImageBatch,
  packageProcessedImages,
  resizeImageBatch,
  type ImageRendererFn,
} from "@/lib/image/operations";
import type { CanvasRenderOutput } from "@/lib/image/canvasEngine";

function createFakeRenderer(options?: {
  readonly outputBytesLength?: number;
  readonly sourceWidth?: number;
  readonly sourceHeight?: number;
  readonly sourceAlpha?: boolean;
}): ImageRendererFn {
  const srcW = options?.sourceWidth ?? 800;
  const srcH = options?.sourceHeight ?? 600;
  const sourceAlpha = options?.sourceAlpha ?? false;

  return async (req) => {
    const outBytes = options?.outputBytesLength ?? Math.max(120, Math.round(req.file.size * 0.5));
    const sw = req.sourceRect ? req.sourceRect.width : srcW;
    const sh = req.sourceRect ? req.sourceRect.height : srcH;
    const baseW = req.targetWidth ?? sw;
    const baseH = req.targetHeight ?? sh;
    const swapped = req.transform?.rotation === 90 || req.transform?.rotation === 270;
    const width = swapped ? baseH : baseW;
    const height = swapped ? baseW : baseH;
    const flattenedTransparency = sourceAlpha && req.outputMime === "image/jpeg";

    const result: CanvasRenderOutput = {
      blob: new Blob([new Uint8Array(outBytes)], { type: req.outputMime }),
      width,
      height,
      sourceWidth: srcW,
      sourceHeight: srcH,
      sourceHadTransparency: sourceAlpha,
      flattenedTransparency,
    };
    return result;
  };
}

describe("Image math & safety helpers", () => {
  it("computes locked aspect ratio dimensions cleanly", () => {
    expect(computeLockedDimensions(1920, 1080, 960, "width")).toEqual({ width: 960, height: 540 });
    expect(computeLockedDimensions(1000, 500, 250, "height")).toEqual({ width: 500, height: 250 });
  });

  it("clamps crop rectangles inside source bounds and computes aspect presets", () => {
    expect(clampCropRect({ x: -10, y: 20, width: 500, height: 400 }, 200, 150)).toEqual({
      x: 0,
      y: 20,
      width: 200,
      height: 130,
    });
    expect(computeCenteredAspectCrop(1000, 800, "1:1")).toEqual({
      x: 100,
      y: 0,
      width: 800,
      height: 800,
    });
    expect(computeCenteredAspectCrop(1600, 1200, "16:9")).toEqual({
      x: 0,
      y: 150,
      width: 1600,
      height: 900,
    });
  });

  it("handles rotation dimension swapping and angle normalization", () => {
    expect(normalizeRightAngleRotation(-90)).toBe(270);
    expect(normalizeRightAngleRotation(450)).toBe(90);
    expect(computeRotatedDimensions(800, 600, 90)).toEqual({ width: 600, height: 800 });
    expect(computeRotatedDimensions(800, 600, 180)).toEqual({ width: 800, height: 600 });
  });

  it("calculates compression savings honestly and enforces pixel ceilings", () => {
    expect(calculateImageSavings(1000, 650)).toEqual({ savedPercent: 35, didShrink: true });
    expect(calculateImageSavings(1000, 1200)).toEqual({ savedPercent: 0, didShrink: false });

    expect(() => validatePixelBounds(8000, 8000, 16_000_000, "Test")).toThrowError(
      ImageProcessingError,
    );
  });

  it("deduplicates colliding ZIP entry filenames cleanly", () => {
    const used = new Set<string>();
    expect(resolveUniqueZipName("photo-converted.png", used)).toBe("photo-converted.png");
    expect(resolveUniqueZipName("photo-converted.png", used)).toBe("photo-converted-2.png");
    expect(resolveUniqueZipName("photo-converted.png", used)).toBe("photo-converted-3.png");
  });
});

describe("Image processing operations", () => {
  it("converts batch JPG inputs to lossless PNG and packages ZIP with unique filenames", async () => {
    const jpgA = new Blob([new Uint8Array(2048)], { type: "image/jpeg" });
    const jpgB = new Blob([new Uint8Array(4096)], { type: "image/jpeg" });

    const results = await convertJpgToPngBatch(
      [
        { file: jpgA, name: "photo.jpg", kind: "jpg" },
        { file: jpgB, name: "photo.jpeg", kind: "jpg" },
      ],
      { renderer: createFakeRenderer({ sourceWidth: 640, sourceHeight: 480 }) },
    );

    expect(results).toHaveLength(2);
    expect(results[0]!.mimeType).toBe("image/png");
    expect(results[0]!.width).toBe(640);
    expect(results[0]!.height).toBe(480);

    const packaged = await packageProcessedImages(results, "batch.zip");
    expect(packaged.isZip).toBe(true);
    const zip = await JSZip.loadAsync(await packaged.primaryBlob.arrayBuffer());
    expect(Object.keys(zip.files).sort()).toEqual(["photo-converted-2.png", "photo-converted.png"]);
  });

  it("rejects non-JPG files in JPG to PNG", async () => {
    const pngBlob = new Blob([new Uint8Array(512)], { type: "image/png" });
    await expect(
      convertJpgToPngBatch([{ file: pngBlob, name: "logo.png", kind: "png" }], {
        renderer: createFakeRenderer(),
      }),
    ).rejects.toThrow(/expected JPG\/JPEG/i);
  });

  it("compresses JPEG/WebP and warns accurately when transparent PNG is converted to JPG vs WebP", async () => {
    const alphaPng = new Blob([new Uint8Array(10_000)], { type: "image/png" });

    const webpResults = await compressImageBatch(
      [{ file: alphaPng, name: "badge.png", kind: "png" }],
      {
        quality: 0.7,
        formatChoice: "webp",
        renderer: createFakeRenderer({ outputBytesLength: 3_000, sourceAlpha: true }),
      },
    );
    expect(webpResults[0]!.didShrink).toBe(true);
    expect(webpResults[0]!.savedPercent).toBe(70);
    expect(webpResults[0]!.preservedTransparency).toBe(true);
    expect(webpResults[0]!.flattenedTransparency).toBe(false);

    const jpgResults = await compressImageBatch(
      [{ file: alphaPng, name: "badge.png", kind: "png" }],
      {
        quality: 0.7,
        formatChoice: "jpg",
        renderer: createFakeRenderer({ outputBytesLength: 2_500, sourceAlpha: true }),
      },
    );
    expect(jpgResults[0]!.preservedTransparency).toBe(false);
    expect(jpgResults[0]!.flattenedTransparency).toBe(true);
  });

  it("resizes batch images proportionally when maintainAspectRatio is true", async () => {
    const img = new Blob([new Uint8Array(1000)], { type: "image/jpeg" });
    const results = await resizeImageBatch(
      [{ file: img, name: "banner.jpg", kind: "jpg" }],
      {
        width: 400,
        height: 400,
        maintainAspectRatio: true,
        formatChoice: "webp",
        quality: 0.85,
        getSourceDimensions: async () => ({ width: 800, height: 400 }),
        renderer: createFakeRenderer({ sourceWidth: 800, sourceHeight: 400 }),
      },
    );
    expect(results[0]!.width).toBe(400);
    expect(results[0]!.height).toBe(200);
    expect(results[0]!.mimeType).toBe("image/webp");
  });

  it("crops single image using clamped coordinates and preserves alpha on PNG", async () => {
    const png = new Blob([new Uint8Array(2000)], { type: "image/png" });
    const result = await cropSingleImage(
      { file: png, name: "sprite.png", kind: "png" },
      {
        cropRect: { x: 20, y: 15, width: 140, height: 100 },
        sourceWidth: 160,
        sourceHeight: 120,
        outputMime: "image/png",
        renderer: createFakeRenderer({ sourceWidth: 160, sourceHeight: 120, sourceAlpha: true }),
      },
    );
    expect(result.width).toBe(140);
    expect(result.height).toBe(100);
    expect(result.preservedTransparency).toBe(true);
  });

  it("converts PNG/JPG to WebP and supports Flip & Rotate with cancellation", async () => {
    const png = new Blob([new Uint8Array(3000)], { type: "image/png" });
    const webpOut = await convertToWebpBatch(
      [{ file: png, name: "icon.png", kind: "png" }],
      { quality: 0.8, renderer: createFakeRenderer({ sourceAlpha: true }) },
    );
    expect(webpOut[0]!.mimeType).toBe("image/webp");
    expect(webpOut[0]!.preservedTransparency).toBe(true);

    const rotated = await flipRotateImageBatch(
      [{ file: png, name: "icon.png", kind: "png" }],
      {
        transform: { rotation: 90, flipHorizontal: true, flipVertical: false },
        renderer: createFakeRenderer({ sourceWidth: 160, sourceHeight: 120, sourceAlpha: true }),
      },
    );
    expect(rotated[0]!.width).toBe(120);
    expect(rotated[0]!.height).toBe(160);
    expect(rotated[0]!.filename).toContain("rot90-fliph");

    const controller = new AbortController();
    controller.abort();
    await expect(
      flipRotateImageBatch([{ file: png, name: "icon.png", kind: "png" }], {
        transform: { rotation: 90, flipHorizontal: false, flipVertical: false },
        signal: controller.signal,
        renderer: createFakeRenderer(),
      }),
    ).rejects.toThrow(/cancelled/i);
  });
});
