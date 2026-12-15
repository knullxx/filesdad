import { PdfProcessingError, throwIfAborted } from "@/lib/pdf/errors";

export type JpgToPdfPageSize = "fit" | "a4" | "letter";
export type JpgToPdfOrientation = "auto" | "portrait" | "landscape";

export interface ImageToPdfInput {
  readonly name: string;
  readonly kind: "jpg" | "png";
  readonly bytes: Uint8Array;
}

export interface JpgToPdfOptions {
  readonly pageSize: JpgToPdfPageSize;
  readonly orientation: JpgToPdfOrientation;
  readonly marginPt: number;
  readonly signal?: AbortSignal;
  readonly onProgress?: (percent: number, label: string) => void;
}

export interface JpgToPdfResult {
  readonly bytes: Uint8Array;
  readonly pageCount: number;
  readonly pageDimensions: readonly { readonly width: number; readonly height: number }[];
}

const STANDARD_SIZES: Record<"a4" | "letter", { readonly width: number; readonly height: number }> = {
  a4: { width: 595.28, height: 841.89 },
  letter: { width: 612, height: 792 },
};

export async function imagesToPdf(
  inputs: readonly ImageToPdfInput[],
  options: JpgToPdfOptions,
): Promise<JpgToPdfResult> {
  if (inputs.length === 0) {
    throw new PdfProcessingError("EMPTY", "Select at least one JPG or PNG image.");
  }

  const { pageSize, orientation, marginPt, signal, onProgress } = options;
  const safeMargin = Math.max(0, Math.min(100, marginPt));

  throwIfAborted(signal);
  const { PDFDocument } = await import("pdf-lib");
  const pdfDoc = await PDFDocument.create();
  const pageDimensions: { width: number; height: number }[] = [];

  for (let i = 0; i < inputs.length; i += 1) {
    throwIfAborted(signal);
    const imgInput = inputs[i]!;
    onProgress?.(
      Math.round((i / inputs.length) * 85),
      `Embedding image ${i + 1} of ${inputs.length}: ${imgInput.name}`,
    );

    let embedded;
    try {
      embedded =
        imgInput.kind === "png"
          ? await pdfDoc.embedPng(imgInput.bytes)
          : await pdfDoc.embedJpg(imgInput.bytes);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Invalid image encoding";
      throw new PdfProcessingError(
        "CORRUPTED",
        `Could not embed "${imgInput.name}" (${msg}). Ensure the file is a valid JPG or PNG.`,
      );
    }

    const imgW = embedded.width;
    const imgH = embedded.height;
    if (imgW <= 0 || imgH <= 0) {
      throw new PdfProcessingError("CORRUPTED", `"${imgInput.name}" has invalid dimensions.`);
    }

    let pageW: number;
    let pageH: number;

    if (pageSize === "fit") {
      pageW = imgW + safeMargin * 2;
      pageH = imgH + safeMargin * 2;
      if (orientation === "portrait" && pageW > pageH) {
        [pageW, pageH] = [pageH, pageW];
      } else if (orientation === "landscape" && pageH > pageW) {
        [pageW, pageH] = [pageH, pageW];
      }
    } else {
      const base = STANDARD_SIZES[pageSize];
      const useLandscape =
        orientation === "landscape" || (orientation === "auto" && imgW > imgH);
      pageW = useLandscape ? base.height : base.width;
      pageH = useLandscape ? base.width : base.height;
    }

    const page = pdfDoc.addPage([pageW, pageH]);
    const availW = Math.max(1, pageW - safeMargin * 2);
    const availH = Math.max(1, pageH - safeMargin * 2);
    const scale = Math.min(availW / imgW, availH / imgH);
    const drawW = imgW * scale;
    const drawH = imgH * scale;
    const x = (pageW - drawW) / 2;
    const y = (pageH - drawH) / 2;

    page.drawImage(embedded, { x, y, width: drawW, height: drawH });
    pageDimensions.push({ width: Number(pageW.toFixed(2)), height: Number(pageH.toFixed(2)) });
  }

  throwIfAborted(signal);
  onProgress?.(92, "Saving PDF document...");
  const bytes = await pdfDoc.save();
  onProgress?.(100, "Complete");

  return {
    bytes,
    pageCount: pdfDoc.getPageCount(),
    pageDimensions,
  };
}
