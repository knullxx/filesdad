import type { PDFDocument as PdfLibDocument } from "pdf-lib";
import { normalizePdfError, PdfProcessingError, throwIfAborted } from "@/lib/pdf/errors";
import { inspectPdfBufferSanity } from "@/lib/validation/magicBytes";

export interface PdfPageDimensionInfo {
  readonly pageNumber: number;
  readonly widthPt: number;
  readonly heightPt: number;
  readonly widthIn: number;
  readonly heightIn: number;
  readonly widthMm: number;
  readonly heightMm: number;
  readonly rotation: number;
  readonly orientation: "Portrait" | "Landscape" | "Square";
  readonly paperMatch: string | null;
}

export interface PdfDocumentMetadataFields {
  readonly title: string | null;
  readonly author: string | null;
  readonly subject: string | null;
  readonly creator: string | null;
  readonly producer: string | null;
  readonly creationDate: string | null;
  readonly modificationDate: string | null;
}

export interface PdfInfoResult {
  readonly filename: string;
  readonly fileSizeBytes: number;
  readonly pdfVersion: string | null;
  readonly isEncrypted: boolean;
  readonly encryptionNote: string;
  readonly pageCount: number | null;
  readonly pages: readonly PdfPageDimensionInfo[];
  readonly metadata: PdfDocumentMetadataFields;
  readonly warnings: readonly string[];
}

const PAPER_SIZES: ReadonlyArray<{ readonly label: string; readonly w: number; readonly h: number }> = [
  { label: "US Letter", w: 612, h: 792 },
  { label: "US Legal", w: 612, h: 1008 },
  { label: "Tabloid / Ledger", w: 792, h: 1224 },
  { label: "A4", w: 595.28, h: 841.89 },
  { label: "A3", w: 841.89, h: 1190.55 },
  { label: "A5", w: 419.53, h: 595.28 },
];

export function detectPdfVersion(bytes: Uint8Array): string | null {
  const headText = new TextDecoder("latin1").decode(bytes.subarray(0, Math.min(bytes.length, 1024)));
  const match = /%PDF-(\d+\.\d+)/.exec(headText);
  return match?.[1] ?? null;
}

export function matchCommonPaperSize(widthPt: number, heightPt: number): string | null {
  const minDim = Math.min(widthPt, heightPt);
  const maxDim = Math.max(widthPt, heightPt);
  for (const preset of PAPER_SIZES) {
    if (Math.abs(minDim - preset.w) <= 4 && Math.abs(maxDim - preset.h) <= 4) {
      return preset.label;
    }
  }
  return null;
}

function cleanMetadataText(fn: () => string | undefined): string | null {
  try {
    const val = fn();
    if (!val) return null;
    const trimmed = val.trim();
    return trimmed.length > 0 ? trimmed : null;
  } catch {
    return null;
  }
}

function cleanMetadataDate(fn: () => Date | undefined): string | null {
  try {
    const val = fn();
    if (!val || Number.isNaN(val.getTime())) return null;
    return val.toISOString();
  } catch {
    return null;
  }
}

function isEncryptionError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return msg.includes("encrypt") || msg.includes("password") || msg.includes("protected");
}

const EMPTY_METADATA: PdfDocumentMetadataFields = {
  title: null,
  author: null,
  subject: null,
  creator: null,
  producer: null,
  creationDate: null,
  modificationDate: null,
};

/**
 * Inspect PDF structure, version, encryption status, metadata, and per-page dimensions
 * strictly locally in browser memory. Never throws solely because a PDF is encrypted—reports
 * encryption cleanly along with any readable fields.
 */
export async function inspectPdfDocument(
  bytes: Uint8Array,
  filename: string,
  options?: {
    readonly fileSizeBytes?: number;
    readonly signal?: AbortSignal;
    readonly onProgress?: (percent: number, label: string) => void;
  },
): Promise<PdfInfoResult> {
  throwIfAborted(options?.signal);
  const fileSizeBytes = options?.fileSizeBytes ?? bytes.byteLength;
  options?.onProgress?.(10, "Checking PDF header and structure...");

  const sanity = inspectPdfBufferSanity(bytes);
  if (!sanity.ok) {
    throw new PdfProcessingError("CORRUPTED", sanity.reason ?? `"${filename}" is not a valid PDF.`);
  }

  const pdfVersion = detectPdfVersion(bytes);
  const warnings: string[] = [];

  if (!pdfVersion) {
    warnings.push("PDF version header (%PDF-x.y) could not be detected.");
  }

  options?.onProgress?.(35, "Inspecting encryption and document catalog...");

  let isEncrypted = sanity.looksEncrypted;
  let pdfDoc: PdfLibDocument | null = null;
  const { PDFDocument } = await import("pdf-lib");

  try {
    pdfDoc = await PDFDocument.load(bytes, {
      ignoreEncryption: false,
      updateMetadata: false,
    });
    if (pdfDoc.isEncrypted) {
      isEncrypted = true;
    }
  } catch (err) {
    if (isEncryptionError(err) || sanity.looksEncrypted) {
      isEncrypted = true;
      try {
        pdfDoc = await PDFDocument.load(bytes, {
          ignoreEncryption: true,
          updateMetadata: false,
        });
      } catch {
        pdfDoc = null;
      }
    } else {
      throw normalizePdfError(err, filename);
    }
  }

  throwIfAborted(options?.signal);

  if (!pdfDoc) {
    warnings.push(
      "This PDF is encrypted or uses protected object streams. Page count, dimensions, and metadata cannot be decoded without unlocking it first.",
    );
    options?.onProgress?.(100, "Inspection complete");
    return {
      filename,
      fileSizeBytes,
      pdfVersion,
      isEncrypted: true,
      encryptionNote: "Encrypted / Password-protected (locked)",
      pageCount: null,
      pages: [],
      metadata: EMPTY_METADATA,
      warnings,
    };
  }

  options?.onProgress?.(60, "Reading document metadata and page dimensions...");

  const metadata: PdfDocumentMetadataFields = {
    title: cleanMetadataText(() => pdfDoc.getTitle()),
    author: cleanMetadataText(() => pdfDoc.getAuthor()),
    subject: cleanMetadataText(() => pdfDoc.getSubject()),
    creator: cleanMetadataText(() => pdfDoc.getCreator()),
    producer: cleanMetadataText(() => pdfDoc.getProducer()),
    creationDate: cleanMetadataDate(() => pdfDoc.getCreationDate()),
    modificationDate: cleanMetadataDate(() => pdfDoc.getModificationDate()),
  };

  if (isEncrypted) {
    warnings.push(
      "Encryption dictionary (/Encrypt) detected. Some fields or text may be obfuscated or unreadable without a password.",
    );
  }

  const rawPages = pdfDoc.getPages();
  const pages: PdfPageDimensionInfo[] = [];

  for (let i = 0; i < rawPages.length; i += 1) {
    if (i % 50 === 0) {
      throwIfAborted(options?.signal);
      options?.onProgress?.(
        60 + Math.round((i / Math.max(1, rawPages.length)) * 35),
        `Reading page ${i + 1} of ${rawPages.length}...`,
      );
    }

    const page = rawPages[i]!;
    const { width, height } = page.getSize();
    const widthPt = Number(width.toFixed(1));
    const heightPt = Number(height.toFixed(1));
    const widthIn = Number((width / 72).toFixed(2));
    const heightIn = Number((height / 72).toFixed(2));
    const widthMm = Math.round((width * 25.4) / 72);
    const heightMm = Math.round((height * 25.4) / 72);
    const orientation: PdfPageDimensionInfo["orientation"] =
      Math.abs(width - height) < 1 ? "Square" : width > height ? "Landscape" : "Portrait";
    let rotation = 0;
    try {
      rotation = page.getRotation().angle;
    } catch {
      rotation = 0;
    }

    pages.push({
      pageNumber: i + 1,
      widthPt,
      heightPt,
      widthIn,
      heightIn,
      widthMm,
      heightMm,
      rotation,
      orientation,
      paperMatch: matchCommonPaperSize(width, height),
    });
  }

  if (
    !metadata.title &&
    !metadata.author &&
    !metadata.subject &&
    !metadata.creator &&
    !metadata.producer &&
    !metadata.creationDate &&
    !metadata.modificationDate
  ) {
    warnings.push("No document Info metadata fields were embedded in this PDF.");
  }

  options?.onProgress?.(100, "Inspection complete");

  return {
    filename,
    fileSizeBytes,
    pdfVersion,
    isEncrypted,
    encryptionNote: isEncrypted ? "Encrypted / Password-protected" : "Not encrypted",
    pageCount: pages.length,
    pages,
    metadata,
    warnings,
  };
}
