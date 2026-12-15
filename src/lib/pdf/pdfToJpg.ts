import { readBlobBytes } from "@/lib/files/readFileBytes";
import { sanitizeFilename } from "@/lib/files/sanitizeFilename";
import { PdfProcessingError, throwIfAborted } from "@/lib/pdf/errors";
import {
  clampRenderScale,
  detectDeviceProfile,
  purgeCanvas,
  type DeviceProfile,
} from "@/lib/pdf/limits";
import { openPdfJsSession } from "@/lib/pdf/pdfjsClient";
import { parsePageSelection } from "@/lib/pdf/ranges";
import { inspectPdfBufferSanity } from "@/lib/validation/magicBytes";

export type PdfToJpgSelectionMode = "all" | "selected";

export interface RenderedJpgPage {
  readonly pageNumber: number;
  readonly filename: string;
  readonly width: number;
  readonly height: number;
  readonly bytes: Uint8Array;
  readonly blob: Blob;
}

export interface PdfToJpgResult {
  readonly totalSourcePages: number;
  readonly renderedPages: readonly RenderedJpgPage[];
}

function buildUniquePageFilename(
  baseName: string,
  pageNumber: number,
  totalDigits: number,
  usedNames: Set<string>,
): string {
  const safeBase = sanitizeFilename(baseName, "document").replace(/\.[^.]+$/, "") || "document";
  const padded = String(pageNumber).padStart(totalDigits, "0");
  let candidate = `${safeBase}-page-${padded}.jpg`;
  let collisionIndex = 1;
  while (usedNames.has(candidate)) {
    candidate = `${safeBase}-page-${padded}-${collisionIndex}.jpg`;
    collisionIndex += 1;
  }
  usedNames.add(candidate);
  return candidate;
}

export async function renderPdfToJpgs(
  sourceBytes: Uint8Array,
  options: {
    readonly filename: string;
    readonly selectionMode: PdfToJpgSelectionMode;
    readonly rangeInput?: string;
    readonly selectedPages?: readonly number[];
    readonly scale: number;
    readonly quality: number;
    readonly profile?: DeviceProfile;
    readonly signal?: AbortSignal;
    readonly onProgress?: (percent: number, label: string) => void;
  },
): Promise<PdfToJpgResult> {
  const {
    filename,
    selectionMode,
    rangeInput = "",
    selectedPages = [],
    scale,
    quality,
    signal,
    onProgress,
  } = options;
  const profile = options.profile ?? detectDeviceProfile();
  const safeQuality = Math.max(0.3, Math.min(0.95, quality));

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

  onProgress?.(5, "Opening PDF locally...");
  const session = await openPdfJsSession(sourceBytes, filename);
  const canvas = document.createElement("canvas");
  const renderedPages: RenderedJpgPage[] = [];
  const usedNames = new Set<string>();

  try {
    const totalSourcePages = session.numPages;
    if (totalSourcePages <= 0) {
      throw new PdfProcessingError("EMPTY", "This PDF contains zero pages.");
    }

    let targetPages: number[];
    if (selectionMode === "all") {
      targetPages = Array.from({ length: totalSourcePages }, (_, idx) => idx + 1);
    } else if (rangeInput.trim().length > 0) {
      targetPages = parsePageSelection(rangeInput, totalSourcePages);
    } else {
      targetPages = Array.from(new Set(selectedPages)).sort((a, b) => a - b);
      if (targetPages.length === 0) {
        throw new PdfProcessingError(
          "INVALID_RANGE",
          "Select at least one page or enter a page range (e.g. 1-3, 5).",
        );
      }
    }

    const totalDigits = Math.max(2, String(totalSourcePages).length);

    for (let i = 0; i < targetPages.length; i += 1) {
      throwIfAborted(signal);
      const pageNumber = targetPages[i]!;
      onProgress?.(
        10 + Math.round((i / targetPages.length) * 85),
        `Rendering page ${pageNumber} (${i + 1} of ${targetPages.length})...`,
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
          scale,
          profile,
        );
        const viewport = page.getViewport({ scale: safeScale });

        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));

        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }

        renderTask = page.render({
          canvas,
          viewport,
          background: "rgb(255,255,255)",
        });
        await renderTask.promise;
        throwIfAborted(signal);

        const blob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(
            (b) =>
              b
                ? resolve(b)
                : reject(new PdfProcessingError("CORRUPTED", `Failed to encode page ${pageNumber} as JPG.`)),
            "image/jpeg",
            safeQuality,
          );
        });

        throwIfAborted(signal);
        const bytes = await readBlobBytes(blob);
        const outFilename = buildUniquePageFilename(filename, pageNumber, totalDigits, usedNames);

        renderedPages.push({
          pageNumber,
          filename: outFilename,
          width: canvas.width,
          height: canvas.height,
          bytes,
          blob,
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

    onProgress?.(100, "Complete");
    return {
      totalSourcePages,
      renderedPages,
    };
  } finally {
    purgeCanvas(canvas);
    await session.destroy();
  }
}
