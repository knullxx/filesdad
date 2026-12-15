import type { PDFDocument } from "pdf-lib";
import { PdfProcessingError, normalizePdfError, throwIfAborted } from "@/lib/pdf/errors";
import { parsePageSelection, parseSplitGroups } from "@/lib/pdf/ranges";
import { inspectPdfBufferSanity } from "@/lib/validation/magicBytes";

export type SplitMode = "extract-single" | "split-ranges" | "split-all";

export interface SplitPdfArtifact {
  readonly suffix: string;
  readonly pageNumbers: readonly number[];
  readonly bytes: Uint8Array;
}

export interface SplitPdfResult {
  readonly totalPages: number;
  readonly outputs: readonly SplitPdfArtifact[];
}

export async function splitPdf(
  sourceBytes: Uint8Array,
  options: {
    readonly filename?: string;
    readonly mode: SplitMode;
    readonly rangeInput?: string;
    readonly selectedPages?: readonly number[];
    readonly signal?: AbortSignal;
    readonly onProgress?: (percent: number, label: string) => void;
  },
): Promise<SplitPdfResult> {
  const { filename, mode, rangeInput = "", selectedPages = [], signal, onProgress } = options;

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

  onProgress?.(10, "Loading PDF document...");
  const { PDFDocument } = await import("pdf-lib");
  let srcDoc: PDFDocument;
  try {
    srcDoc = await PDFDocument.load(sourceBytes, { ignoreEncryption: false });
  } catch (err) {
    throw normalizePdfError(err, filename);
  }

  const totalPages = srcDoc.getPageCount();
  if (totalPages <= 0) {
    throw new PdfProcessingError("EMPTY", "The PDF document contains zero pages.");
  }

  let groups: number[][];
  if (mode === "extract-single") {
    const pages =
      rangeInput.trim().length > 0
        ? parsePageSelection(rangeInput, totalPages)
        : Array.from(new Set(selectedPages)).sort((a, b) => a - b);
    if (pages.length === 0) {
      throw new PdfProcessingError("INVALID_RANGE", "Select at least one page or enter a page range.");
    }
    groups = [pages];
  } else if (mode === "split-ranges") {
    groups = parseSplitGroups(rangeInput, totalPages);
  } else {
    groups = Array.from({ length: totalPages }, (_, idx) => [idx + 1]);
  }

  const outputs: SplitPdfArtifact[] = [];

  for (let i = 0; i < groups.length; i += 1) {
    throwIfAborted(signal);
    const group = groups[i]!;
    onProgress?.(
      15 + Math.round(((i + 1) / groups.length) * 80),
      `Creating part ${i + 1} of ${groups.length}...`,
    );

    const outDoc = await PDFDocument.create();
    const zeroBasedIndices = group.map((pageNum) => pageNum - 1);
    const copied = await outDoc.copyPages(srcDoc, zeroBasedIndices);
    for (const page of copied) {
      throwIfAborted(signal);
      outDoc.addPage(page);
    }

    const bytes = await outDoc.save();
    const suffix =
      mode === "extract-single"
        ? "extracted"
        : group.length === 1
          ? `page-${group[0]}`
          : `pages-${group[0]}-${group[group.length - 1]}`;

    outputs.push({
      suffix,
      pageNumbers: group,
      bytes,
    });
  }

  onProgress?.(100, "Complete");
  return {
    totalPages,
    outputs,
  };
}
