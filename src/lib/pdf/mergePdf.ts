import type { PDFDocument } from "pdf-lib";
import { PdfProcessingError, normalizePdfError, throwIfAborted } from "@/lib/pdf/errors";
import { inspectPdfBufferSanity } from "@/lib/validation/magicBytes";

export interface MergePdfInput {
  readonly name: string;
  readonly bytes: Uint8Array;
}

export interface MergePdfResult {
  readonly bytes: Uint8Array;
  readonly totalPages: number;
  readonly filePageCounts: readonly { readonly name: string; readonly pageCount: number }[];
}

export async function inspectPdfPageCount(bytes: Uint8Array, filename?: string): Promise<number> {
  const sanity = inspectPdfBufferSanity(bytes);
  if (!sanity.ok) {
    throw new PdfProcessingError("CORRUPTED", sanity.reason ?? "Invalid PDF structure.");
  }
  if (sanity.looksEncrypted) {
    throw new PdfProcessingError(
      "ENCRYPTED",
      `${filename ? `"${filename}"` : "This PDF"} appears encrypted or password-protected.`,
    );
  }
  try {
    const { PDFDocument } = await import("pdf-lib");
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: false });
    return doc.getPageCount();
  } catch (err) {
    throw normalizePdfError(err, filename);
  }
}

export async function mergePdfs(
  inputs: readonly MergePdfInput[],
  options?: {
    readonly signal?: AbortSignal;
    readonly onProgress?: (percent: number, label: string) => void;
  },
): Promise<MergePdfResult> {
  if (inputs.length < 2) {
    throw new PdfProcessingError("INVALID_RANGE", "Select at least two PDF files to merge.");
  }

  const signal = options?.signal;
  const onProgress = options?.onProgress;

  throwIfAborted(signal);
  const { PDFDocument } = await import("pdf-lib");
  const mergedDoc = await PDFDocument.create();
  const filePageCounts: { name: string; pageCount: number }[] = [];

  for (let i = 0; i < inputs.length; i += 1) {
    throwIfAborted(signal);
    const input = inputs[i]!;
    const sanity = inspectPdfBufferSanity(input.bytes);
    if (!sanity.ok) {
      throw new PdfProcessingError(
        "CORRUPTED",
        `"${input.name}": ${sanity.reason ?? "Invalid PDF structure."}`,
      );
    }
    if (sanity.looksEncrypted) {
      throw new PdfProcessingError(
        "ENCRYPTED",
        `"${input.name}" is encrypted or password-protected and cannot be merged locally.`,
      );
    }

    onProgress?.(
      Math.round((i / inputs.length) * 85),
      `Reading file ${i + 1} of ${inputs.length}: ${input.name}`,
    );

    let srcDoc: PDFDocument;
    try {
      srcDoc = await PDFDocument.load(input.bytes, { ignoreEncryption: false });
    } catch (err) {
      throw normalizePdfError(err, input.name);
    }

    const indices = srcDoc.getPageIndices();
    if (indices.length === 0) {
      throw new PdfProcessingError("EMPTY", `"${input.name}" contains 0 pages.`);
    }

    const copiedPages = await mergedDoc.copyPages(srcDoc, indices);
    for (const page of copiedPages) {
      throwIfAborted(signal);
      mergedDoc.addPage(page);
    }

    filePageCounts.push({ name: input.name, pageCount: indices.length });
  }

  throwIfAborted(signal);
  onProgress?.(92, "Building merged PDF...");
  const outputBytes = await mergedDoc.save();
  onProgress?.(100, "Complete");

  return {
    bytes: outputBytes,
    totalPages: mergedDoc.getPageCount(),
    filePageCounts,
  };
}
