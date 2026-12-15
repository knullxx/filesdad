import type { PDFDocument } from "pdf-lib";
import { PdfProcessingError, normalizePdfError, throwIfAborted } from "@/lib/pdf/errors";
import { inspectPdfBufferSanity } from "@/lib/validation/magicBytes";

export type RotationDelta = 0 | 90 | 180 | 270;

export interface RotatePdfResult {
  readonly bytes: Uint8Array;
  readonly pageCount: number;
  readonly appliedRotations: readonly number[];
}

export function normalizeRotationDegrees(angle: number): RotationDelta {
  const normalized = ((angle % 360) + 360) % 360;
  if (normalized === 90 || normalized === 180 || normalized === 270) {
    return normalized;
  }
  return 0;
}

/**
 * Rotate selected or all pages in a PDF by adding per-page delta degrees
 * (1-based page keys in pageDeltas).
 */
export async function rotatePdf(
  sourceBytes: Uint8Array,
  pageDeltas: ReadonlyMap<number, number> | Readonly<Record<number, number>>,
  options?: {
    readonly filename?: string;
    readonly signal?: AbortSignal;
    readonly onProgress?: (percent: number, label: string) => void;
  },
): Promise<RotatePdfResult> {
  const { filename, signal, onProgress } = options ?? {};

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

  onProgress?.(15, "Loading PDF document...");
  const { PDFDocument, degrees } = await import("pdf-lib");
  let pdfDoc: PDFDocument;
  try {
    pdfDoc = await PDFDocument.load(sourceBytes, { ignoreEncryption: false });
  } catch (err) {
    throw normalizePdfError(err, filename);
  }

  const pages = pdfDoc.getPages();
  if (pages.length === 0) {
    throw new PdfProcessingError("EMPTY", "This PDF has 0 pages.");
  }

  const appliedRotations: number[] = [];

  for (let i = 0; i < pages.length; i += 1) {
    throwIfAborted(signal);
    const pageNumber = i + 1;
    const page = pages[i]!;
    const delta =
      pageDeltas instanceof Map
        ? (pageDeltas.get(pageNumber) ?? 0)
        : ((pageDeltas as Readonly<Record<number, number>>)[pageNumber] ?? 0);

    const existingAngle = page.getRotation().angle;
    const nextAngle = normalizeRotationDegrees(existingAngle + delta);
    if (delta !== 0) {
      page.setRotation(degrees(nextAngle));
    }
    appliedRotations.push(nextAngle);

    if (i % 10 === 0 || i === pages.length - 1) {
      onProgress?.(
        20 + Math.round(((i + 1) / pages.length) * 65),
        `Updating page ${pageNumber} of ${pages.length}...`,
      );
    }
  }

  throwIfAborted(signal);
  onProgress?.(92, "Saving rotated PDF...");
  const bytes = await pdfDoc.save();
  onProgress?.(100, "Complete");

  return {
    bytes,
    pageCount: pages.length,
    appliedRotations,
  };
}
