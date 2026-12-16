"use client";

import { useCallback, useState } from "react";
import { PdfThumbnailGrid } from "@/components/pdf/PdfThumbnailGrid";
import {
  ToolWorkspace,
  type ProcessContext,
  type ProcessOutcome,
  type SelectedWorkspaceFile,
  type WorkspaceOutputArtifact,
} from "@/components/tools/ToolWorkspace";
import { readBlobBytes } from "@/lib/files/readFileBytes";
import { buildOutputFilename } from "@/lib/files/sanitizeFilename";
import { buildZipBlob } from "@/lib/files/zipBuilder";
import { validatePdfUploadFiles } from "@/lib/pdf/errors";
import { renderPdfToJpgs, type PdfToJpgSelectionMode } from "@/lib/pdf/pdfToJpg";
import { formatPageSelection } from "@/lib/pdf/ranges";

const FAQS = [
  {
    question: "Can I convert only specific pages of a PDF to JPG?",
    answer:
      "Yes. Switch from 'All pages' to 'Selected pages', then tap pages in the paginated thumbnail grid or enter ranges such as 1-3, 5.",
  },
  {
    question: "How are multiple JPG pages delivered?",
    answer:
      "When exporting more than one page, all rendered JPG images are bundled into a downloadable ZIP archive with collision-free filenames. Up to 15 pages are also listed individually for quick one-click saving.",
  },
  {
    question: "Why is maximum output resolution capped on mobile devices?",
    answer:
      "Mobile browsers limit total canvas memory. Pages are rendered one at a time on a recycled canvas and clamped to safe pixel ceilings to prevent tab crashes.",
  },
] as const;

const RELATED_TOOLS = [
  {
    name: "Compress PDF",
    href: "/compress-pdf/",
    description: "Shrink PDF size using structural optimization or rasterization.",
  },
  {
    name: "Split PDF",
    href: "/split-pdf/",
    description: "Extract pages into separate PDF documents.",
  },
  {
    name: "JPG to PDF",
    href: "/jpg-to-pdf/",
    description: "Combine JPG or PNG images back into a PDF.",
  },
] as const;

export function PdfToJpgClient() {
  const [selectionMode, setSelectionMode] = useState<PdfToJpgSelectionMode>("all");
  const [rangeInput, setRangeInput] = useState<string>("");
  const [selectedPages, setSelectedPages] = useState<Set<number>>(new Set());
  const [scale, setScale] = useState<number>(1.5);
  const [quality, setQuality] = useState<number>(0.85);
  const [totalPages, setTotalPages] = useState<number>(0);

  const handleFilesChanged = useCallback((files: readonly SelectedWorkspaceFile[]) => {
    setSelectedPages(new Set());
    setRangeInput("");
    if (files.length === 0) {
      setTotalPages(0);
    }
  }, []);

  const handleTogglePage = useCallback((pageNumber: number) => {
    setSelectedPages((prev) => {
      const next = new Set(prev);
      if (next.has(pageNumber)) {
        next.delete(pageNumber);
      } else {
        next.add(pageNumber);
      }
      setRangeInput(formatPageSelection(Array.from(next)));
      return next;
    });
  }, []);

  const handleProcess = useCallback(
    async ({ files, signal, onProgress, registerUrl }: ProcessContext): Promise<ProcessOutcome> => {
      const entry = files[0];
      if (!entry) {
        throw new Error("Select a PDF file first.");
      }

      const bytes = await readBlobBytes(entry.file);
      const result = await renderPdfToJpgs(bytes, {
        filename: entry.file.name,
        selectionMode,
        rangeInput,
        selectedPages: Array.from(selectedPages),
        scale,
        quality,
        signal,
        onProgress,
      });

      const artifacts: WorkspaceOutputArtifact[] = [];

      if (result.renderedPages.length > 1) {
        const zipBlob = await buildZipBlob(
          result.renderedPages.map((item) => ({
            filename: item.filename,
            bytes: item.bytes,
          })),
        );
        artifacts.push({
          id: "pdf-to-jpg-zip",
          filename: buildOutputFilename(entry.file.name, "images", "zip"),
          blob: zipBlob,
          downloadUrl: registerUrl(zipBlob),
          summaryLabel: `ZIP archive (${result.renderedPages.length} JPGs)`,
        });
      }

      // Avoid creating dozens of simultaneous individual download rows/URLs on huge exports
      const listIndividual = result.renderedPages.length <= 15;
      if (listIndividual) {
        for (const item of result.renderedPages) {
          artifacts.push({
            id: `jpg-p-${item.pageNumber}`,
            filename: item.filename,
            blob: item.blob,
            downloadUrl: registerUrl(item.blob),
            summaryLabel: `${item.width} × ${item.height} px`,
          });
        }
      }

      const firstDim = result.renderedPages[0];
      return {
        artifacts,
        notice:
          result.renderedPages.length === 1 && firstDim
            ? `Rendered page ${firstDim.pageNumber} at ${firstDim.width} × ${firstDim.height} px.`
            : listIndividual
              ? `Rendered ${result.renderedPages.length} JPG images from ${result.totalSourcePages} pages.`
              : `Rendered ${result.renderedPages.length} JPG images and packaged all files into the ZIP archive above.`,
      };
    },
    [quality, rangeInput, scale, selectionMode, selectedPages],
  );

  return (
    <ToolWorkspace
      title="PDF to JPG"
      description="Render PDF pages to JPG images sequentially inside your browser with resolution and quality controls."
      acceptAttribute=".pdf,application/pdf"
      allowedKinds={["pdf"]}
      multiple={false}
      actionLabel="Convert to JPG"
      validateExtraOnUpload={validatePdfUploadFiles}
      onFilesChanged={handleFilesChanged}
      renderFileMeta={() =>
        totalPages > 0 ? `${totalPages} ${totalPages === 1 ? "page" : "pages"}` : undefined
      }
      renderSettings={({ files, disabled }) => {
        const currentFile = files[0]?.file;
        return (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label
                className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3.5 text-sm transition-colors ${
                  selectionMode === "all"
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]"
                }`}
              >
                <input
                  type="radio"
                  name="pdf-jpg-selection"
                  checked={selectionMode === "all"}
                  disabled={disabled}
                  onChange={() => setSelectionMode("all")}
                  className="mt-1 accent-[var(--accent)]"
                />
                <span>
                  <span className="block font-medium text-[var(--ink-primary)]">All pages</span>
                  <span className="text-xs text-[var(--ink-muted)]">Export every page as JPG</span>
                </span>
              </label>

              <label
                className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3.5 text-sm transition-colors ${
                  selectionMode === "selected"
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]"
                }`}
              >
                <input
                  type="radio"
                  name="pdf-jpg-selection"
                  checked={selectionMode === "selected"}
                  disabled={disabled}
                  onChange={() => setSelectionMode("selected")}
                  className="mt-1 accent-[var(--accent)]"
                />
                <span>
                  <span className="block font-medium text-[var(--ink-primary)]">
                    Selected pages
                  </span>
                  <span className="text-xs text-[var(--ink-muted)]">
                    Click thumbnails or enter ranges
                  </span>
                </span>
              </label>
            </div>

            {selectionMode === "selected" && (
              <div>
                <label
                  htmlFor="pdf-jpg-range"
                  className="block text-xs font-semibold text-[var(--ink-secondary)]"
                >
                  Pages to export (e.g. 1-3, 5)
                </label>
                <input
                  id="pdf-jpg-range"
                  type="text"
                  disabled={disabled}
                  value={rangeInput}
                  onChange={(e) => setRangeInput(e.target.value)}
                  placeholder="1-3, 5"
                  className="mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)] focus:outline-none"
                />
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="pdf-jpg-resolution"
                  className="block text-xs font-semibold text-[var(--ink-secondary)]"
                >
                  Resolution scale
                </label>
                <select
                  id="pdf-jpg-resolution"
                  disabled={disabled}
                  value={scale}
                  onChange={(e) => setScale(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)] focus:outline-none"
                >
                  <option value={1}>Standard (1.0x · ~72 DPI)</option>
                  <option value={1.5}>Balanced (1.5x · ~108 DPI)</option>
                  <option value={2}>High (2.0x · ~144 DPI)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="pdf-jpg-quality"
                  className="block text-xs font-semibold text-[var(--ink-secondary)]"
                >
                  JPG quality ({Math.round(quality * 100)}%)
                </label>
                <select
                  id="pdf-jpg-quality"
                  disabled={disabled}
                  value={quality}
                  onChange={(e) => setQuality(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)] focus:outline-none"
                >
                  <option value={0.65}>Compact (65%)</option>
                  <option value={0.75}>Good (75%)</option>
                  <option value={0.85}>High (85%)</option>
                  <option value={0.92}>Maximum (92%)</option>
                </select>
              </div>
            </div>

            {currentFile && (
              <PdfThumbnailGrid
                file={currentFile}
                disabled={disabled}
                mode="select"
                selectedPages={selectionMode === "selected" ? selectedPages : new Set()}
                onTogglePage={selectionMode === "selected" ? handleTogglePage : undefined}
                onDocumentLoaded={setTotalPages}
              />
            )}
          </div>
        );
      }}
      onProcess={handleProcess}
      overviewParagraph="PDF to JPG renders selected or all PDF pages sequentially onto a single recycled HTML5 canvas using Mozilla PDF.js running inside a local Web Worker. Each page is exported as a standard baseline JPEG image with white background compositing."
      supportedFormats={{
        inputs: "One unencrypted PDF document (.pdf)",
        outputs: "Individual .jpg image(s) and a collision-free .zip archive for multi-page exports",
      }}
      limitations={[
        "Output resolution is clamped on mobile and very large architectural pages (up to 12 MP mobile / 16 MP desktop per canvas) to prevent WebKit/Safari tab crashes.",
        "When exporting more than 15 pages, all JPGs are delivered inside a single ZIP archive rather than rendering dozens of simultaneous download rows.",
        "Password-protected PDFs cannot be rendered without unlocking first.",
      ]}
      instructions={[
        "Upload a PDF document to inspect paginated page thumbnails.",
        "Choose All pages or Selected pages, then set resolution scale and JPG quality.",
        "Click Convert to JPG and download individual images or the full ZIP archive.",
      ]}
      faqs={FAQS}
      relatedTools={RELATED_TOOLS}
    />
  );
}
