"use client";

import { useCallback, useState } from "react";
import {
  ToolWorkspace,
  type ProcessContext,
  type ProcessOutcome,
} from "@/components/tools/ToolWorkspace";
import { readBlobBytes } from "@/lib/files/readFileBytes";
import { buildOutputFilename } from "@/lib/files/sanitizeFilename";
import {
  imagesToPdf,
  type JpgToPdfOrientation,
  type JpgToPdfPageSize,
} from "@/lib/pdf/jpgToPdf";

const FAQS = [
  {
    question: "Can I mix JPG and PNG images when creating a PDF?",
    answer:
      "Yes. Both JPG/JPEG and PNG images are supported and validated by their binary file signature before embedding.",
  },
  {
    question: "What does 'Fit to image' vs A4 or US Letter mean?",
    answer:
      "'Fit to image' sizes each PDF page cleanly around the image dimensions plus margins. International A4 (210 × 297 mm, standard across the UK and Canada) and US Letter (8.5 × 11 in) place each photo neatly inside standard print paper sheets.",
  },
  {
    question: "How do I change image page order?",
    answer:
      "Use the Move Up and Move Down buttons next to each thumbnail in the file list before clicking Create PDF.",
  },
] as const;

const RELATED_TOOLS = [
  {
    name: "Merge PDF",
    href: "/merge-pdf/",
    description: "Combine your newly created PDF with other PDF documents.",
  },
  {
    name: "Rotate PDF",
    href: "/rotate-pdf/",
    description: "Rotate individual pages if an image scan was sideways.",
  },
  {
    name: "Split PDF",
    href: "/split-pdf/",
    description: "Extract or separate pages from any PDF.",
  },
] as const;

export function JpgToPdfClient() {
  const [pageSize, setPageSize] = useState<JpgToPdfPageSize>("a4");
  const [orientation, setOrientation] = useState<JpgToPdfOrientation>("auto");
  const [marginPt, setMarginPt] = useState<number>(20);

  const handleProcess = useCallback(
    async ({ files, signal, onProgress, registerUrl }: ProcessContext): Promise<ProcessOutcome> => {
      const inputs = [];
      for (const item of files) {
        const bytes = await readBlobBytes(item.file);
        inputs.push({
          name: item.file.name,
          kind: item.detectedKind === "png" ? ("png" as const) : ("jpg" as const),
          bytes,
        });
      }

      const result = await imagesToPdf(inputs, {
        pageSize,
        orientation,
        marginPt,
        signal,
        onProgress,
      });

      const blob = new Blob([new Uint8Array(result.bytes)], { type: "application/pdf" });
      const downloadUrl = registerUrl(blob);
      const outputName = buildOutputFilename(files[0]!.file.name, "converted", "pdf");

      return {
        artifacts: [
          {
            id: "jpg-to-pdf-out",
            filename: outputName,
            blob,
            downloadUrl,
            summaryLabel: `${result.pageCount} ${result.pageCount === 1 ? "page" : "pages"}`,
          },
        ],
        notice: `Embedded ${result.pageCount} ${result.pageCount === 1 ? "image" : "images"} into a PDF (${pageSize.toUpperCase()}, ${orientation}).`,
      };
    },
    [marginPt, orientation, pageSize],
  );

  return (
    <ToolWorkspace
      title="JPG to PDF"
      description="Convert one or more JPG and PNG images into an ordered PDF with configurable page size, orientation, and margins."
      acceptAttribute=".jpg,.jpeg,.png,image/jpeg,image/png"
      allowedKinds={["jpg", "png"]}
      multiple
      enableReorder
      enableImagePreviews
      actionLabel="Create PDF"
      renderSettings={({ disabled }) => (
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="jpg-pdf-size" className="block text-xs font-semibold text-[var(--ink-secondary)]">
              Page size
            </label>
            <select
              id="jpg-pdf-size"
              disabled={disabled}
              value={pageSize}
              onChange={(e) => setPageSize(e.target.value as JpgToPdfPageSize)}
              className="mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)] focus:outline-none"
            >
              <option value="a4">A4 (595 × 842 pt)</option>
              <option value="letter">US Letter (612 × 792 pt)</option>
              <option value="fit">Fit to image size</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="jpg-pdf-orientation"
              className="block text-xs font-semibold text-[var(--ink-secondary)]"
            >
              Orientation
            </label>
            <select
              id="jpg-pdf-orientation"
              disabled={disabled}
              value={orientation}
              onChange={(e) => setOrientation(e.target.value as JpgToPdfOrientation)}
              className="mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)] focus:outline-none"
            >
              <option value="auto">Auto (match image)</option>
              <option value="portrait">Portrait</option>
              <option value="landscape">Landscape</option>
            </select>
          </div>

          <div>
            <label htmlFor="jpg-pdf-margin" className="block text-xs font-semibold text-[var(--ink-secondary)]">
              Margin
            </label>
            <select
              id="jpg-pdf-margin"
              disabled={disabled}
              value={marginPt}
              onChange={(e) => setMarginPt(Number(e.target.value))}
              className="mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)] focus:outline-none"
            >
              <option value={0}>None (0 pt)</option>
              <option value={20}>Small (20 pt)</option>
              <option value={40}>Normal (40 pt)</option>
            </select>
          </div>
        </div>
      )}
      onProcess={handleProcess}
      overviewParagraph="JPG to PDF embeds your JPG, JPEG, and PNG images directly into PDF pages inside browser memory. Images are never uploaded to a server and are scaled proportionally inside your selected page size and margin."
      supportedFormats={{
        inputs: "One or more JPG/JPEG or PNG images (validated by binary file header)",
        outputs: "Single multi-page .pdf sized to A4, US Letter, or exact Fit-to-Image dimensions",
      }}
      limitations={[
        "Accepts JPG, JPEG, and PNG inputs validated by binary header; convert WebP photos using PNG/JPG tools if needed first.",
        "Because PDF pages store raster image frames, text inside photographed documents is not automatically OCR-searchable.",
        "Total image batch size is bounded by device memory limits (150 MB desktop / 75 MB mobile).",
      ]}
      instructions={[
        "Drop or browse one or more JPG or PNG images.",
        "Reorder thumbnails using the Up and Down buttons and choose page size, orientation, and margin.",
        "Click Create PDF and download your generated document.",
      ]}
      faqs={FAQS}
      relatedTools={RELATED_TOOLS}
    />
  );
}
