import type { PDFDocument } from "pdf-lib";
import { calculateReductionPercent } from "@/lib/files/formatBytes";
import { readBlobBytes } from "@/lib/files/readFileBytes";
import { PdfProcessingError, normalizePdfError, throwIfAborted } from "@/lib/pdf/errors";
import {
  clampRenderScale,
  detectDeviceProfile,
  purgeCanvas,
  type DeviceProfile,
} from "@/lib/pdf/limits";
import { openPdfJsSession } from "@/lib/pdf/pdfjsClient";
import { hasJpegSignature, inspectPdfBufferSanity } from "@/lib/validation/magicBytes";

export type CompressMode = "structural" | "raster";

export interface SkippedImageDetail {
  readonly reason: string;
  readonly count: number;
}

export interface StructuralCompressionResult {
  readonly mode: "structural";
  readonly originalBytes: number;
  readonly outputBytes: number;
  readonly reductionPercent: number;
  readonly meaningfulReduction: boolean;
  readonly bytes: Uint8Array;
  readonly pageCount: number;
  readonly scannedImages: number;
  readonly recompressedImages: number;
  readonly skippedImages: readonly SkippedImageDetail[];
}

export interface RasterCompressionResult {
  readonly mode: "raster";
  readonly originalBytes: number;
  readonly outputBytes: number;
  readonly reductionPercent: number;
  readonly smallerThanOriginal: boolean;
  readonly bytes: Uint8Array;
  readonly pageCount: number;
  readonly dpiLabel: string;
}

const MIN_IMAGE_BYTES_TO_RECOMPRESS = 8 * 1024;

function recordSkip(map: Map<string, number>, reason: string): void {
  map.set(reason, (map.get(reason) ?? 0) + 1);
}

async function recompressJpegBytesViaCanvas(
  jpegBytes: Uint8Array,
  maxEdgePx: number,
  quality: number,
  canvas: HTMLCanvasElement,
): Promise<{ readonly bytes: Uint8Array; readonly width: number; readonly height: number } | null> {
  if (typeof document === "undefined") {
    return null;
  }

  const inputBlob = new Blob([new Uint8Array(jpegBytes)], { type: "image/jpeg" });
  let width = 0;
  let height = 0;
  let bitmap: ImageBitmap | null = null;
  let imgEl: HTMLImageElement | null = null;
  let tempUrl: string | null = null;

  try {
    if (typeof createImageBitmap === "function") {
      bitmap = await createImageBitmap(inputBlob);
      width = bitmap.width;
      height = bitmap.height;
    } else {
      tempUrl = URL.createObjectURL(inputBlob);
      imgEl = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("Image decode failed"));
        el.src = tempUrl!;
      });
      width = imgEl.naturalWidth;
      height = imgEl.naturalHeight;
    }

    if (width < 32 || height < 32) {
      return null;
    }

    const longest = Math.max(width, height);
    const scale = longest > maxEdgePx ? maxEdgePx / longest : 1;
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));

    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return null;
    }

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, targetW, targetH);
    if (bitmap) {
      ctx.drawImage(bitmap, 0, 0, targetW, targetH);
    } else if (imgEl) {
      ctx.drawImage(imgEl, 0, 0, targetW, targetH);
    }

    const outBlob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((b) => resolve(b), "image/jpeg", quality);
    });
    if (!outBlob || outBlob.type !== "image/jpeg") {
      return null;
    }

    const outBytes = await readBlobBytes(outBlob);
    if (!hasJpegSignature(outBytes)) {
      return null;
    }

    return { bytes: outBytes, width: targetW, height: targetH };
  } catch {
    return null;
  } finally {
    try {
      bitmap?.close();
    } catch {
      // Ignore bitmap close failures
    }
    if (tempUrl) {
      URL.revokeObjectURL(tempUrl);
    }
    purgeCanvas(canvas);
  }
}

/**
 * Mode A — Experimental structural & safe embedded-JPEG optimization.
 * Preserves vector text, fonts, and page structure. Strictly skips unsupported
 * encodings (FlateDecode/JBIG2/CCITT/JPX), alpha SMasks, and CMYK/ICCBased/Indexed spaces.
 */
export async function compressPdfStructural(
  sourceBytes: Uint8Array,
  options?: {
    readonly filename?: string;
    readonly imageQuality?: number;
    readonly maxImageEdgePx?: number;
    readonly signal?: AbortSignal;
    readonly onProgress?: (percent: number, label: string) => void;
  },
): Promise<StructuralCompressionResult> {
  const {
    filename,
    imageQuality = 0.72,
    maxImageEdgePx = 1600,
    signal,
    onProgress,
  } = options ?? {};

  throwIfAborted(signal);
  const sanity = inspectPdfBufferSanity(sourceBytes);
  if (!sanity.ok) {
    throw new PdfProcessingError("CORRUPTED", sanity.reason ?? "Invalid PDF file.");
  }
  if (sanity.looksEncrypted) {
    throw new PdfProcessingError(
      "ENCRYPTED",
      `${filename ? `"${filename}"` : "This PDF"} is encrypted or password-protected.`,
    );
  }

  onProgress?.(10, "Inspecting PDF structure...");
  const { PDFDict, PDFDocument, PDFName, PDFNumber, PDFRawStream } = await import("pdf-lib");
  let pdfDoc: PDFDocument;
  try {
    pdfDoc = await PDFDocument.load(sourceBytes, { ignoreEncryption: false });
  } catch (err) {
    throw normalizePdfError(err, filename);
  }

  const pageCount = pdfDoc.getPageCount();
  if (pageCount <= 0) {
    throw new PdfProcessingError("EMPTY", "The PDF document contains 0 pages.");
  }

  const indirectObjects = pdfDoc.context.enumerateIndirectObjects();
  const skipReasons = new Map<string, number>();
  let scannedImages = 0;
  let recompressedImages = 0;

  const canvas = typeof document !== "undefined" ? document.createElement("canvas") : null;

  try {
    for (let i = 0; i < indirectObjects.length; i += 1) {
      throwIfAborted(signal);
      const [ref, obj] = indirectObjects[i]!;
      if (!(obj instanceof PDFRawStream)) continue;

      const dict = obj.dict;
      const subtype = dict.lookupMaybe(PDFName.of("Subtype"), PDFName);
      if (subtype !== PDFName.of("Image")) continue;

      scannedImages += 1;

      if (i % 5 === 0) {
        onProgress?.(
          20 + Math.round((i / Math.max(1, indirectObjects.length)) * 60),
          `Inspecting embedded image ${scannedImages}...`,
        );
      }

      if (dict.has(PDFName.of("SMask")) || dict.has(PDFName.of("Mask")) || dict.has(PDFName.of("ImageMask"))) {
        recordSkip(skipReasons, "Image has transparency /SMask or /Mask");
        continue;
      }
      if (dict.has(PDFName.of("Decode")) || dict.has(PDFName.of("DecodeParms")) || dict.has(PDFName.of("Alternates"))) {
        recordSkip(skipReasons, "Image uses custom /Decode or /DecodeParms");
        continue;
      }

      const filter = dict.lookupMaybe(PDFName.of("Filter"), PDFName);
      if (filter !== PDFName.of("DCTDecode")) {
        recordSkip(skipReasons, "Non-JPEG stream (Flate/CCITT/JBIG2/JPX left untouched)");
        continue;
      }

      const colorSpace = dict.lookupMaybe(PDFName.of("ColorSpace"), PDFName);
      if (
        colorSpace !== PDFName.of("DeviceRGB") &&
        colorSpace !== PDFName.of("DeviceGray")
      ) {
        recordSkip(skipReasons, "Unsupported color space (CMYK/ICCBased/Indexed left untouched)");
        continue;
      }

      if (obj.contents.length < MIN_IMAGE_BYTES_TO_RECOMPRESS) {
        recordSkip(skipReasons, "Already small (< 8 KB)");
        continue;
      }

      if (!canvas) {
        recordSkip(skipReasons, "Canvas unavailable in current environment");
        continue;
      }

      const reencoded = await recompressJpegBytesViaCanvas(
        obj.contents,
        maxImageEdgePx,
        imageQuality,
        canvas,
      );

      if (!reencoded) {
        recordSkip(skipReasons, "Could not decode image stream safely");
        continue;
      }

      // Only replace if genuinely smaller (at least 5% and 512 bytes smaller)
      if (
        reencoded.bytes.length >= obj.contents.length - 512 ||
        reencoded.bytes.length > obj.contents.length * 0.95
      ) {
        recordSkip(skipReasons, "Re-encoding did not reduce image size");
        continue;
      }

      const newDict = PDFDict.fromMapWithContext(new Map(dict.asMap()), pdfDoc.context);
      newDict.set(PDFName.of("Filter"), PDFName.of("DCTDecode"));
      newDict.set(PDFName.of("ColorSpace"), PDFName.of("DeviceRGB"));
      newDict.set(PDFName.of("BitsPerComponent"), PDFNumber.of(8));
      newDict.set(PDFName.of("Width"), PDFNumber.of(reencoded.width));
      newDict.set(PDFName.of("Height"), PDFNumber.of(reencoded.height));
      newDict.set(PDFName.of("Length"), PDFNumber.of(reencoded.bytes.length));

      pdfDoc.context.assign(ref, PDFRawStream.of(newDict, reencoded.bytes));
      recompressedImages += 1;
    }

    throwIfAborted(signal);
    onProgress?.(88, "Optimizing PDF object streams...");
    const outputBytes = await pdfDoc.save({ useObjectStreams: true });
    onProgress?.(100, "Complete");

    const originalSize = sourceBytes.byteLength;
    const outputSize = outputBytes.byteLength;
    const reductionPercent = calculateReductionPercent(originalSize, outputSize);
    const bytesSaved = originalSize - outputSize;
    const meaningfulReduction = bytesSaved > 512 && reductionPercent >= 2;

    const skippedImages: SkippedImageDetail[] = Array.from(skipReasons.entries()).map(
      ([reason, count]) => ({ reason, count }),
    );

    return {
      mode: "structural",
      originalBytes: originalSize,
      outputBytes: outputSize,
      reductionPercent,
      meaningfulReduction,
      bytes: outputBytes,
      pageCount,
      scannedImages,
      recompressedImages,
      skippedImages,
    };
  } finally {
    if (canvas) {
      purgeCanvas(canvas);
    }
  }
}

/**
 * Mode B — Lossy page rasterization compression.
 * Sequentially renders each page to JPEG via PDF.js and rebuilds a PDF at the original
 * physical dimensions. Removes selectable text, links, forms, and vector sharpness.
 */
export async function compressPdfRaster(
  sourceBytes: Uint8Array,
  options: {
    readonly filename: string;
    readonly renderScale: number;
    readonly jpegQuality: number;
    readonly dpiLabel: string;
    readonly profile?: DeviceProfile;
    readonly signal?: AbortSignal;
    readonly onProgress?: (percent: number, label: string) => void;
  },
): Promise<RasterCompressionResult> {
  const { filename, renderScale, jpegQuality, dpiLabel, signal, onProgress } = options;
  const profile = options.profile ?? detectDeviceProfile();
  const safeQuality = Math.max(0.3, Math.min(0.92, jpegQuality));

  throwIfAborted(signal);
  const sanity = inspectPdfBufferSanity(sourceBytes);
  if (!sanity.ok) {
    throw new PdfProcessingError("CORRUPTED", sanity.reason ?? "Invalid PDF file.");
  }
  if (sanity.looksEncrypted) {
    throw new PdfProcessingError(
      "ENCRYPTED",
      `"${filename}" is encrypted or password-protected.`,
    );
  }

  onProgress?.(5, "Opening PDF for sequential rasterization...");
  const session = await openPdfJsSession(sourceBytes, filename);
  const canvas = document.createElement("canvas");

  try {
    const pageCount = session.numPages;
    if (pageCount <= 0) {
      throw new PdfProcessingError("EMPTY", "The PDF document contains 0 pages.");
    }

    const { PDFDocument } = await import("pdf-lib");
    const outDoc = await PDFDocument.create();

    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
      throwIfAborted(signal);
      onProgress?.(
        10 + Math.round(((pageNumber - 1) / pageCount) * 80),
        `Rasterizing page ${pageNumber} of ${pageCount}...`,
      );

      const page = await session.doc.getPage(pageNumber);
      let renderTask: ReturnType<typeof page.render> | null = null;
      const onAbort = () => {
        try {
          renderTask?.cancel();
        } catch {
          // Ignore cancel race
        }
      };
      signal?.addEventListener("abort", onAbort, { once: true });

      try {
        const baseViewport = page.getViewport({ scale: 1 });
        const safeScale = clampRenderScale(
          baseViewport.width,
          baseViewport.height,
          renderScale,
          profile,
        );
        const renderViewport = page.getViewport({ scale: safeScale });

        canvas.width = Math.max(1, Math.floor(renderViewport.width));
        canvas.height = Math.max(1, Math.floor(renderViewport.height));

        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }

        renderTask = page.render({
          canvas,
          viewport: renderViewport,
          background: "rgb(255,255,255)",
        });
        await renderTask.promise;
        throwIfAborted(signal);

        const jpgBlob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(
            (b) =>
              b
                ? resolve(b)
                : reject(
                    new PdfProcessingError("CORRUPTED", `Failed to rasterize page ${pageNumber}.`),
                  ),
            "image/jpeg",
            safeQuality,
          );
        });

        throwIfAborted(signal);
        const jpgBytes = await readBlobBytes(jpgBlob);
        const embedded = await outDoc.embedJpg(jpgBytes);

        // Preserve original physical page size in PDF points
        const outPage = outDoc.addPage([baseViewport.width, baseViewport.height]);
        outPage.drawImage(embedded, {
          x: 0,
          y: 0,
          width: baseViewport.width,
          height: baseViewport.height,
        });
      } finally {
        signal?.removeEventListener("abort", onAbort);
        try {
          page.cleanup();
        } catch {
          // Ignore cleanup errors
        }
        purgeCanvas(canvas);
      }
    }

    throwIfAborted(signal);
    onProgress?.(92, "Building compressed PDF...");
    const outputBytes = await outDoc.save({ useObjectStreams: true });
    onProgress?.(100, "Complete");

    const originalSize = sourceBytes.byteLength;
    const outputSize = outputBytes.byteLength;

    return {
      mode: "raster",
      originalBytes: originalSize,
      outputBytes: outputSize,
      reductionPercent: calculateReductionPercent(originalSize, outputSize),
      smallerThanOriginal: outputSize < originalSize,
      bytes: outputBytes,
      pageCount,
      dpiLabel,
    };
  } finally {
    purgeCanvas(canvas);
    await session.destroy();
  }
}
