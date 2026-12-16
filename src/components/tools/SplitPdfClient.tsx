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
import { formatPageSelection } from "@/lib/pdf/ranges";
import { splitPdf, type SplitMode } from "@/lib/pdf/splitPdf";

const FAQS = [
  {
    question: "How do I extract only specific pages from a PDF?",
    answer:
      "Choose 'Extract selected pages into one PDF', then either click pages in the thumbnail grid or enter ranges such as 1-3, 5.",
  },
  {
    question: "Can I split a PDF into multiple separate PDF files at once?",
    answer:
      "Yes. Choose 'Split by ranges into separate PDFs' (for example 1-2, 3-5) or 'Split every page'. When multiple files are produced, you can download each individually or grab a single ZIP archive.",
  },
  {
    question: "Are large PDFs safe to preview on mobile?",
    answer:
      "Yes. Thumbnails are rendered in paginated batches rather than loading every page into canvas memory at once.",
  },
] as const;

const RELATED_TOOLS = [
  {
    name: "Merge PDF",
    href: "/merge-pdf/",
    description: "Recombine split documents or add extra PDFs together.",
  },
  {
    name: "Rotate PDF",
    href: "/rotate-pdf/",
    description: "Fix orientation on individual pages in your document.",
  },
  {
    name: "JPG to PDF",
    href: "/jpg-to-pdf/",
    description: "Convert images into PDF pages.",
  },
] as const;

export function SplitPdfClient() {
  const [mode, setMode] = useState<SplitMode>("extract-single");
  const [rangeInput, setRangeInput] = useState<string>("");
  const [selectedPages, setSelectedPages] = useState<Set<number>>(new Set());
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
      const formatted = formatPageSelection(Array.from(next));
      setRangeInput(formatted);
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
      const result = await splitPdf(bytes, {
        filename: entry.file.name,
        mode,
        rangeInput,
        selectedPages: Array.from(selectedPages),
        signal,
        onProgress,
      });

      const artifacts: WorkspaceOutputArtifact[] = result.outputs.map((part, idx) => {
        const blob = new Blob([new Uint8Array(part.bytes)], { type: "application/pdf" });
        const filename = buildOutputFilename(entry.file.name, part.suffix, "pdf");
        return {
          id: `split-${idx}-${part.suffix}`,
          filename,
          blob,
          downloadUrl: registerUrl(blob),
          summaryLabel: `${part.pageNumbers.length} ${part.pageNumbers.length === 1 ? "page" : "pages"}`,
        };
      });

      if (artifacts.length > 1) {
        const zipBlob = await buildZipBlob(
          result.outputs.map((part, idx) => ({
            filename: artifacts[idx]!.filename,
            bytes: part.bytes,
          })),
        );
        artifacts.unshift({
          id: "split-zip-bundle",
          filename: buildOutputFilename(entry.file.name, "split-all", "zip"),
          blob: zipBlob,
          downloadUrl: registerUrl(zipBlob),
          summaryLabel: `ZIP bundle (${result.outputs.length} PDFs)`,
        });
      }

      return {
        artifacts,
        notice: `Created ${result.outputs.length} PDF ${result.outputs.length === 1 ? "file" : "files"} from ${result.totalPages} source pages.`,
      };
    },
    [mode, rangeInput, selectedPages],
  );

  return (
    <ToolWorkspace
      title="Split PDF"
      description="Extract specific pages or split a PDF into multiple documents directly in your browser."
      acceptAttribute=".pdf,application/pdf"
      allowedKinds={["pdf"]}
      multiple={false}
      actionLabel="Split PDF"
      onFilesChanged={handleFilesChanged}
      renderFileMeta={() =>
        totalPages > 0 ? `${totalPages} ${totalPages === 1 ? "page" : "pages"}` : undefined
      }
      renderSettings={({ files, disabled }) => {
        const currentFile = files[0]?.file;
        return (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <label
                className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3.5 text-sm transition-colors ${
                  mode === "extract-single"
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]"
                }`}
              >
                <input
                  type="radio"
                  name="split-mode"
                  checked={mode === "extract-single"}
                  disabled={disabled}
                  onChange={() => setMode("extract-single")}
                  className="mt-1 accent-[var(--accent)]"
                />
                <span>
                  <span className="block font-medium text-[var(--ink-primary)]">
                    Extract to one PDF
                  </span>
                  <span className="text-xs text-[var(--ink-muted)]">
                    Combine chosen pages into 1 file
                  </span>
                </span>
              </label>

              <label
                className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3.5 text-sm transition-colors ${
                  mode === "split-ranges"
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]"
                }`}
              >
                <input
                  type="radio"
                  name="split-mode"
                  checked={mode === "split-ranges"}
                  disabled={disabled}
                  onChange={() => setMode("split-ranges")}
                  className="mt-1 accent-[var(--accent)]"
                />
                <span>
                  <span className="block font-medium text-[var(--ink-primary)]">
                    Split by ranges
                  </span>
                  <span className="text-xs text-[var(--ink-muted)]">
                    1 PDF per comma-separated range
                  </span>
                </span>
              </label>

              <label
                className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3.5 text-sm transition-colors ${
                  mode === "split-all"
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]"
                }`}
              >
                <input
                  type="radio"
                  name="split-mode"
                  checked={mode === "split-all"}
                  disabled={disabled}
                  onChange={() => setMode("split-all")}
                  className="mt-1 accent-[var(--accent)]"
                />
                <span>
                  <span className="block font-medium text-[var(--ink-primary)]">
                    Split every page
                  </span>
                  <span className="text-xs text-[var(--ink-muted)]">1 PDF per page + ZIP</span>
                </span>
              </label>
            </div>

            {mode !== "split-all" && (
              <div>
                <label
                  htmlFor="split-range-input"
                  className="block text-xs font-semibold text-[var(--ink-secondary)]"
                >
                  {mode === "extract-single"
                    ? "Pages to extract (e.g. 1-3, 5)"
                    : "Page groups to split (e.g. 1-2, 3-5)"}
                </label>
                <input
                  id="split-range-input"
                  type="text"
                  disabled={disabled}
                  value={rangeInput}
                  onChange={(e) => setRangeInput(e.target.value)}
                  placeholder={mode === "extract-single" ? "1-3, 5" : "1-2, 3-5"}
                  className="mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)] focus:outline-none"
                />
              </div>
            )}

            {currentFile && mode === "extract-single" && (
              <PdfThumbnailGrid
                file={currentFile}
                disabled={disabled}
                mode="select"
                selectedPages={selectedPages}
                onTogglePage={handleTogglePage}
                onDocumentLoaded={setTotalPages}
              />
            )}

            {currentFile && mode !== "extract-single" && (
              <PdfThumbnailGrid
                file={currentFile}
                disabled={disabled}
                mode="select"
                selectedPages={new Set()}
                onDocumentLoaded={setTotalPages}
              />
            )}
          </div>
        );
      }}
      onProcess={handleProcess}
      overviewParagraph="Split PDF extracts selected pages or divides a document into multiple independent PDFs by copying only the requested page objects inside your browser. Vector text, fonts, and embedded resolution remain untouched."
      supportedFormats={{
        inputs: "One unencrypted PDF document (.pdf)",
        outputs: "One extracted .pdf, multiple range .pdf files, or a bundled .zip archive",
      }}
      limitations={[
        "Encrypted PDFs are rejected upfront and cannot be split without removing the password first.",
        "Splitting a 100-page file into 100 individual PDFs allocates memory for each output part; use range groups for very large documents on phones.",
        "Thumbnails load in paginated slices (12 pages on mobile, 20 on desktop) to protect browser canvas memory.",
      ]}
      instructions={[
        "Upload a PDF file to view paginated page thumbnails.",
        "Select whether to extract pages into one PDF, split by custom ranges, or split every page.",
        "Tap thumbnails or enter ranges like 1-3, 5, then click Split PDF to download.",
      ]}
      faqs={FAQS}
      relatedTools={RELATED_TOOLS}
    />
  );
}
