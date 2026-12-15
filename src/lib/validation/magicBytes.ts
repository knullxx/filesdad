export type SupportedFileKind = "pdf" | "jpg" | "png" | "webp";

export interface MagicByteCheckResult {
  readonly valid: boolean;
  readonly detectedKind: SupportedFileKind | null;
  readonly reason?: string;
}

const PDF_SIGNATURE = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function matchesAt(bytes: Uint8Array, offset: number, signature: readonly number[]): boolean {
  if (offset < 0 || bytes.length < offset + signature.length) {
    return false;
  }
  for (let i = 0; i < signature.length; i += 1) {
    if (bytes[offset + i] !== signature[i]) {
      return false;
    }
  }
  return true;
}

/**
 * Detect PDF header within the first 1024 bytes (matching PDF specification allowance
 * for leading BOM/whitespace while rejecting non-PDF files).
 */
export function hasPdfSignature(bytes: Uint8Array): boolean {
  const searchLimit = Math.min(bytes.length - PDF_SIGNATURE.length, 1024);
  for (let offset = 0; offset <= searchLimit; offset += 1) {
    if (matchesAt(bytes, offset, PDF_SIGNATURE)) {
      return true;
    }
  }
  return false;
}

export function hasJpegSignature(bytes: Uint8Array): boolean {
  return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

export function hasPngSignature(bytes: Uint8Array): boolean {
  return matchesAt(bytes, 0, PNG_SIGNATURE);
}

export function hasWebpSignature(bytes: Uint8Array): boolean {
  if (bytes.length < 12) {
    return false;
  }
  // "RIFF" .... "WEBP"
  const isRiff =
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46;
  const isWebp =
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50;
  return isRiff && isWebp;
}

/**
 * Inspect actual binary bytes (never trusting file extension or MIME string alone).
 */
export function detectKindFromBytes(bytes: Uint8Array): SupportedFileKind | null {
  if (hasPdfSignature(bytes)) return "pdf";
  if (hasJpegSignature(bytes)) return "jpg";
  if (hasPngSignature(bytes)) return "png";
  if (hasWebpSignature(bytes)) return "webp";
  return null;
}

async function readBlobBytes(blob: Blob): Promise<Uint8Array> {
  if (typeof blob.arrayBuffer === "function") {
    return new Uint8Array(await blob.arrayBuffer());
  }
  return new Promise<Uint8Array>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(new Uint8Array(reader.result));
      } else {
        reject(new Error("Unable to read file bytes."));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error("FileReader failed."));
    reader.readAsArrayBuffer(blob);
  });
}

/**
 * Validate a browser File's size and magic header against expected formats.
 */
export async function validateFileHeader(
  file: Pick<File, "name" | "size" | "slice">,
  allowedKinds: readonly SupportedFileKind[],
): Promise<MagicByteCheckResult> {
  if (file.size === 0) {
    return {
      valid: false,
      detectedKind: null,
      reason: `"${file.name}" is empty (0 bytes) and cannot be processed.`,
    };
  }

  const headSlice = file.slice(0, 1024);
  const bytes = await readBlobBytes(headSlice);
  const detectedKind = detectKindFromBytes(bytes);

  if (!detectedKind || !allowedKinds.includes(detectedKind)) {
    const expectedList = allowedKinds.map((kind) => kind.toUpperCase()).join(", ");
    return {
      valid: false,
      detectedKind,
      reason: `"${file.name}" does not have a valid ${expectedList} file signature. The file may be corrupted or renamed from another format.`,
    };
  }

  return {
    valid: true,
    detectedKind,
  };
}

/**
 * Quick structural sanity check for PDF files:
 * verifies %PDF- header and basic %%EOF / encryption dictionary indicators in small buffers
 * (full structural validation is still enforced by the PDF parser when tools run).
 */
export function inspectPdfBufferSanity(bytes: Uint8Array): {
  readonly ok: boolean;
  readonly looksEncrypted: boolean;
  readonly reason?: string;
} {
  if (bytes.length === 0) {
    return { ok: false, looksEncrypted: false, reason: "The PDF file is empty (0 bytes)." };
  }
  if (!hasPdfSignature(bytes)) {
    return {
      ok: false,
      looksEncrypted: false,
      reason: "Invalid PDF signature (%PDF- header not found).",
    };
  }
  if (bytes.length < 64) {
    return {
      ok: false,
      looksEncrypted: false,
      reason: "The PDF file appears truncated or incomplete.",
    };
  }

  // Check tail for %%EOF marker
  const tailStart = Math.max(0, bytes.length - 1024);
  const tailText = new TextDecoder("latin1").decode(bytes.subarray(tailStart));
  if (!tailText.includes("%%EOF")) {
    return {
      ok: false,
      looksEncrypted: false,
      reason: "The PDF file is missing its end-of-file (%%EOF) marker and appears corrupted.",
    };
  }

  // Check for /Encrypt dictionary marker inside trailer/head scan
  const headText = new TextDecoder("latin1").decode(bytes.subarray(0, Math.min(bytes.length, 4096)));
  const looksEncrypted = headText.includes("/Encrypt") || tailText.includes("/Encrypt");

  return {
    ok: true,
    looksEncrypted,
    reason: looksEncrypted
      ? "This PDF appears to be encrypted or password-protected."
      : undefined,
  };
}
