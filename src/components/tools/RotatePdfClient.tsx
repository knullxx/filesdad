"use client";

import { useCallback, useState } from "react";
import { RotateCcw, RotateCw } from "lucide-react";
import { PdfThumbnailGrid } from "@/components/pdf/PdfThumbnailGrid";
import {
  ToolWorkspace,
  type ProcessContext,
  type ProcessOutcome,
  type SelectedWorkspaceFile,
} from "@/components/tools/ToolWorkspace";
import { readBlobBytes } from "@/lib/files/readFileBytes";
import { buildOutputFilename } from "@/lib/files/sanitizeFilename";
import { normalizeRotationDegrees, rotatePdf } from "@/lib/pdf/rotatePdf";

const FAQS = [
  {
    question: "Can I rotate only specific pages instead of the whole PDF?",
    answer:
      "Yes. Use the 90° button under any page thumbnail to rotate individual pages, or use the quick toolbar buttons to rotate every page together.",
  },
  {
    question: "Does rotating a PDF reduce text or image quality?",
    answer:
      "No. Page rotation updates the PDF page rotation metadata losslessly without re-encoding text or embedded images.",
  },
  {
    question: "Are my changes saved permanently in the downloaded PDF?",
    answer:
      "Yes. The output PDF writes updated page rotation angles so every PDF viewer displays the pages in the new orientation.",
  },
] as const;

const RELATED_TOOLS = [
  {
    name: "Merge PDF",
    href: "/merge-pdf/",
    description: "Combine multiple PDFs after fixing page orientation.",
  },
  {
    name: "Split PDF",
    href: "/split-pdf/",
    description: "Extract specific pages or divide a PDF into ranges.",
  },
  {
    name: "JPG to PDF",
    href: "/jpg-to-pdf/",
    description: "Create a PDF from JPG or PNG photos.",
  },
] as const;

export function RotatePdfClient() {
  const [totalPages, setTotalPages] = useState<number>(0);
  const [pageDeltas, setPageDeltas] = useState<Record<number, number>>({});

  const handleFilesChanged = useCallback((files: readonly SelectedWorkspaceFile[]) => {
    setPageDeltas({});
    if (files.length === 0) {
      setTotalPages(0);
    }
  }, []);

  const rotateAllBy = useCallback(
    (delta: number) => {
      if (totalPages <= 0) return;
      setPageDeltas((prev) => {
        const next: Record<number, number> = {};
        for (let p = 1; p <= totalPages; p += 1) {
          next[p] = normalizeRotationDegrees((prev[p] ?? 0) + delta);
        }
        return next;
      });
    },
    [totalPages],
  );

  const rotateSinglePage = useCallback((pageNumber: number) => {
    setPageDeltas((prev) => ({
      ...prev,
      [pageNumber]: normalizeRotationDegrees((prev[pageNumber] ?? 0) + 90),
    }));
  }, []);

  const handleProcess = useCallback(
    async ({ files, signal, onProgress, registerUrl }: ProcessContext): Promise<ProcessOutcome> => {
      const entry = files[0];
      if (!entry) {
        throw new Error("Select a PDF file first.");
      }

      const bytes = await readBlobBytes(entry.file);
      const result = await rotatePdf(bytes, pageDeltas, {
        filename: entry.file.name,
        signal,
        onProgress,
      });

      const blob = new Blob([new Uint8Array(result.bytes)], { type: "application/pdf" });
      const downloadUrl = registerUrl(blob);
      const outputName = buildOutputFilename(entry.file.name, "rotated", "pdf");

      const rotatedCount = Object.values(pageDeltas).filter((d) => d !== 0).length;

      return {
        artifacts: [
          {
            id: "rotated-pdf",
            filename: outputName,
            blob,
            downloadUrl,
            summaryLabel: `${result.pageCount} ${result.pageCount === 1 ? "page" : "pages"}`,
          },
        ],
        notice:
          rotatedCount > 0
            ? `Updated rotation on ${rotatedCount} ${rotatedCount === 1 ? "page" : "pages"}.`
            : "Saved PDF with current page orientations.",
      };
    },
    [pageDeltas],
  );

  return (
    <ToolWorkspace
      title="Rotate PDF"
      description="Rotate all pages or individual pages in a PDF by 90°, 180°, or 270° locally in your browser."
      acceptAttribute=".pdf,application/pdf"
      allowedKinds={["pdf"]}
      multiple={false}
      actionLabel="Apply Rotation & Save PDF"
      onFilesChanged={handleFilesChanged}
      renderFileMeta={() =>
        totalPages > 0 ? `${totalPages} ${totalPages === 1 ? "page" : "pages"}` : undefined
      }
      renderSettings={({ files, disabled }) => {
        const currentFile = files[0]?.file;
        return (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={disabled || totalPages === 0}
                onClick={() => rotateAllBy(90)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                Rotate All +90°
              </button>
              <button
                type="button"
                disabled={disabled || totalPages === 0}
                onClick={() => rotateAllBy(180)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                Rotate All 180°
              </button>
              <button
                type="button"
                disabled={disabled || totalPages === 0}
                onClick={() => rotateAllBy(270)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Rotate All -90°
              </button>
              <button
                type="button"
                disabled={disabled || Object.keys(pageDeltas).length === 0}
                onClick={() => setPageDeltas({})}
                className="rounded-md px-2.5 py-2 text-xs font-medium text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                Reset Angles
              </button>
            </div>

            {currentFile && (
              <PdfThumbnailGrid
                file={currentFile}
                disabled={disabled}
                mode="rotate"
                pageRotations={pageDeltas}
                onRotatePage={rotateSinglePage}
                onDocumentLoaded={setTotalPages}
              />
            )}
          </div>
        );
      }}
      onProcess={handleProcess}
      overviewParagraph="Rotate PDF updates each page's PDF rotation dictionary entry (0°, 90°, 180°, or 270°) locally without decoding or recompressing text or images. Orientation previews rotate instantaneously on screen using paginated thumbnails."
      supportedFormats={{
        inputs: "One unencrypted PDF document (.pdf)",
        outputs: "Single .pdf with updated per-page rotation metadata",
      }}
      limitations={[
        "Encrypted or password-protected PDFs cannot be modified locally.",
        "Rotation updates standard PDF page orientation attributes; a few non-standard viewers ignore page-level rotation metadata.",
        "Large documents render preview thumbnails in paginated batches rather than all pages at once.",
      ]}
      instructions={[
        "Upload a PDF file to load paginated page thumbnails.",
        "Use the Rotate All buttons or tap 90° on individual pages to preview their new orientation.",
        "Click Apply Rotation & Save PDF to download the updated document.",
      ]}
      faqs={FAQS}
      relatedTools={RELATED_TOOLS}
    />
  );
}
