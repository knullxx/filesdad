import { readBlobBytes } from "@/lib/files/readFileBytes";
import { inspectPdfBufferSanity } from "@/lib/validation/magicBytes";

export class PdfProcessingError extends Error {
  readonly code: "ABORTED" | "ENCRYPTED" | "CORRUPTED" | "EMPTY" | "INVALID_RANGE";

  constructor(
    code: "ABORTED" | "ENCRYPTED" | "CORRUPTED" | "EMPTY" | "INVALID_RANGE",
    message: string,
  ) {
    super(message);
    this.name = code === "ABORTED" ? "AbortError" : "PdfProcessingError";
    this.code = code;
  }
}

export function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new PdfProcessingError("ABORTED", "Processing was cancelled.");
  }
}

/**
 * Translate raw pdf-lib / pdf.js errors into predictable, user-safe messages
 * without leaking internal stack traces or file contents.
 */
export function normalizePdfError(err: unknown, filename?: string): Error {
  if (err instanceof PdfProcessingError) {
    return err;
  }
  if (err instanceof Error && err.name === "AbortError") {
    return new PdfProcessingError("ABORTED", "Processing was cancelled.");
  }

  const label = filename ? `"${filename}"` : "the PDF";
  const rawMessage = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();

  if (
    rawMessage.includes("encrypt") ||
    rawMessage.includes("password") ||
    rawMessage.includes("protected")
  ) {
    return new PdfProcessingError(
      "ENCRYPTED",
      `${label} is encrypted or password-protected. Please unlock the PDF before processing locally.`,
    );
  }

  if (
    rawMessage.includes("pdf header") ||
    rawMessage.includes("invalid pdf") ||
    rawMessage.includes("xref") ||
    rawMessage.includes("eof") ||
    rawMessage.includes("unexpected end") ||
    rawMessage.includes("parse") ||
    rawMessage.includes("corrupt")
  ) {
    return new PdfProcessingError(
      "CORRUPTED",
      `${label} could not be parsed and appears corrupted or malformed.`,
    );
  }

  return err instanceof Error
    ? new PdfProcessingError("CORRUPTED", `Unable to process ${label}: ${err.message}`)
    : new PdfProcessingError("CORRUPTED", `Unable to process ${label}.`);
}

export async function validatePdfUploadFiles(
  files: ReadonlyArray<{ readonly file: File }>,
): Promise<void> {
  for (const item of files) {
    const bytes = await readBlobBytes(item.file);
    const sanity = inspectPdfBufferSanity(bytes);
    if (!sanity.ok) {
      throw new PdfProcessingError("CORRUPTED", sanity.reason ?? "Invalid PDF structure.");
    }
    if (sanity.looksEncrypted) {
      throw new PdfProcessingError(
        "ENCRYPTED",
        `"${item.file.name}" is encrypted or password-protected and cannot be processed locally.`,
      );
    }
  }
}
