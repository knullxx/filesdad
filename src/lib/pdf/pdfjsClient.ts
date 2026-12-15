import { normalizePdfError, PdfProcessingError, throwIfAborted } from "@/lib/pdf/errors";
import {
  clampRenderScale,
  detectDeviceProfile,
  purgeCanvas,
  type DeviceProfile,
} from "@/lib/pdf/limits";
import type { ObjectUrlRegistry } from "@/lib/files/objectUrlRegistry";

export const LOCAL_PDF_WORKER_SRC = "/workers/pdf.worker.min.mjs";

type PdfJsModule = typeof import("pdfjs-dist");
export type PdfJsDocument = Awaited<ReturnType<PdfJsModule["getDocument"]>["promise"]>;

let pdfJsPromise: Promise<PdfJsModule> | null = null;

export async function getPdfJs(): Promise<PdfJsModule> {
  if (typeof window === "undefined") {
    throw new Error("PDF.js can only run in a browser environment.");
  }
  if (!pdfJsPromise) {
    pdfJsPromise = import("pdfjs-dist").then((mod) => {
      mod.GlobalWorkerOptions.workerSrc = LOCAL_PDF_WORKER_SRC;
      return mod;
    });
  }
  return pdfJsPromise;
}

export interface LoadedPdfJsSession {
  readonly doc: PdfJsDocument;
  readonly numPages: number;
  readonly destroy: () => Promise<void>;
}

/**
 * Open a PDF document using the local PDF.js worker.
 * Always passes a copy of bytes so PDF.js worker transfer never detaches caller memory.
 */
export async function openPdfJsSession(
  bytes: Uint8Array,
  filename?: string,
): Promise<LoadedPdfJsSession> {
  const pdfjs = await getPdfJs();
  const cloned = new Uint8Array(bytes);
  const loadingTask = pdfjs.getDocument({
    data: cloned,
    useWorkerFetch: false,
  });

  try {
    const doc = await loadingTask.promise;
    return {
      doc,
      numPages: doc.numPages,
      destroy: async () => {
        try {
          await loadingTask.destroy();
        } catch {
          // Ignore teardown errors if worker already closed
        }
      },
    };
  } catch (err) {
    try {
      await loadingTask.destroy();
    } catch {
      // Ignore secondary cleanup errors
    }
    throw normalizePdfError(err, filename);
  }
}

export interface PageThumbnail {
  readonly pageNumber: number;
  readonly url: string;
  readonly width: number;
  readonly height: number;
}

/**
 * Sequentially render a paginated range of thumbnails [startPage..endPage] (1-based inclusive)
 * onto a single recycled canvas, purging buffers and calling page.cleanup() after each page.
 */
export async function renderThumbnailSlice(
  doc: PdfJsDocument,
  startPage: number,
  endPage: number,
  options: {
    readonly maxWidthPx?: number;
    readonly signal?: AbortSignal;
    readonly registry: ObjectUrlRegistry;
    readonly profile?: DeviceProfile;
    readonly onPageReady?: (thumb: PageThumbnail) => void;
  },
): Promise<PageThumbnail[]> {
  const { maxWidthPx = 220, signal, registry, onPageReady } = options;
  const profile = options.profile ?? detectDeviceProfile();
  const canvas = document.createElement("canvas");
  const results: PageThumbnail[] = [];

  try {
    for (let pageNumber = startPage; pageNumber <= endPage; pageNumber += 1) {
      throwIfAborted(signal);

      const page = await doc.getPage(pageNumber);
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
        const desiredScale =
          baseViewport.width > 0 ? Math.min(1.5, maxWidthPx / baseViewport.width) : 0.4;
        const safeScale = clampRenderScale(
          baseViewport.width,
          baseViewport.height,
          desiredScale,
          profile,
        );
        const viewport = page.getViewport({ scale: safeScale });

        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));

        renderTask = page.render({
          canvas,
          viewport,
        });
        await renderTask.promise;
        throwIfAborted(signal);

        const blob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(
            (b) => (b ? resolve(b) : reject(new PdfProcessingError("CORRUPTED", "Failed to render page thumbnail."))),
            "image/jpeg",
            0.75,
          );
        });

        throwIfAborted(signal);
        const url = registry.create(blob);
        const item: PageThumbnail = {
          pageNumber,
          url,
          width: canvas.width,
          height: canvas.height,
        };
        results.push(item);
        onPageReady?.(item);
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
  } finally {
    purgeCanvas(canvas);
  }

  return results;
}
