"use client";

import { useCallback, useState } from "react";
import {
  ToolWorkspace,
  type ProcessContext,
  type ProcessOutcome,
  type SelectedWorkspaceFile,
} from "@/components/tools/ToolWorkspace";
import { readBlobBytes } from "@/lib/files/readFileBytes";
import { buildOutputFilename } from "@/lib/files/sanitizeFilename";
import { inspectPdfPageCount, mergePdfs } from "@/lib/pdf/mergePdf";

const FAQS = [
  {
    question: "How do I change the order of merged PDFs?",
    answer:
      "After adding your PDFs, use the Move Up and Move Down buttons next to each file to arrange them in the exact order they should appear in the output.",
  },
  {
    question: "Are my PDFs uploaded to a server when merging?",
    answer:
      "No. All PDF parsing and merging runs locally in your browser memory via pdf-lib. Your original files are never overwritten or transmitted.",
  },
  {
    question: "Why was my encrypted PDF rejected?",
    answer:
      "Password-protected or encrypted PDFs cannot be combined locally without decrypting them first. Remove the password lock before merging.",
  },
] as const;

const RELATED_TOOLS = [
  {
    name: "Split PDF",
    href: "/split-pdf/",
    description: "Extract selected pages or split a PDF into smaller documents.",
  },
  {
    name: "Rotate PDF",
    href: "/rotate-pdf/",
    description: "Fix sideways or upside-down pages before or after merging.",
  },
  {
    name: "JPG to PDF",
    href: "/jpg-to-pdf/",
    description: "Convert JPG or PNG scans into a PDF document.",
  },
] as const;

export function MergePdfClient() {
  const [pageCounts, setPageCounts] = useState<Record<string, number>>({});
  const [mergedTotalPages, setMergedTotalPages] = useState<number>(0);

  const validateExtraOnUpload = useCallback(
    async (incoming: readonly SelectedWorkspaceFile[]) => {
      const counts: Record<string, number> = {};
      for (const item of incoming) {
        const bytes = await readBlobBytes(item.file);
        const count = await inspectPdfPageCount(bytes, item.file.name);
        counts[item.id] = count;
      }
      setPageCounts((prev) => ({ ...prev, ...counts }));
    },
    [],
  );

  const handleFilesChanged = useCallback((nextFiles: readonly SelectedWorkspaceFile[]) => {
    const activeIds = new Set(nextFiles.map((f) => f.id));
    setPageCounts((prev) => {
      const next: Record<string, number> = {};
      for (const [id, count] of Object.entries(prev)) {
        if (activeIds.has(id)) next[id] = count;
      }
      return next;
    });
  }, []);

  const handleProcess = useCallback(
    async ({ files, signal, onProgress, registerUrl }: ProcessContext): Promise<ProcessOutcome> => {
      if (files.length < 2) {
        throw new Error("Add at least two PDF files to merge.");
      }

      const inputs = [];
      for (let i = 0; i < files.length; i += 1) {
        const entry = files[i]!;
        const bytes = await readBlobBytes(entry.file);
        inputs.push({ name: entry.file.name, bytes });
      }

      const result = await mergePdfs(inputs, { signal, onProgress });
      setMergedTotalPages(result.totalPages);

      const blob = new Blob([new Uint8Array(result.bytes)], { type: "application/pdf" });
      const downloadUrl = registerUrl(blob);
      const outputName = buildOutputFilename(files[0]!.file.name, "merged", "pdf");

      return {
        artifacts: [
          {
            id: "merged-pdf",
            filename: outputName,
            blob,
            downloadUrl,
            summaryLabel: `${result.totalPages} ${result.totalPages === 1 ? "page" : "pages"}`,
          },
        ],
        notice: `Combined ${files.length} files into ${result.totalPages} total pages.`,
      };
    },
    [],
  );

  return (
    <ToolWorkspace
      title="Merge PDF"
      description="Combine multiple PDF files into one ordered document directly in your browser."
      acceptAttribute=".pdf,application/pdf"
      allowedKinds={["pdf"]}
      multiple
      enableReorder
      actionLabel="Merge PDFs"
      validateExtraOnUpload={validateExtraOnUpload}
      onFilesChanged={handleFilesChanged}
      renderFileMeta={(item) => {
        const count = pageCounts[item.id];
        return count !== undefined ? `${count} ${count === 1 ? "page" : "pages"}` : "Validating...";
      }}
      renderResultSummary={() => (
        <p className="text-xs text-emerald-900">
          Output verified: <span className="font-mono font-semibold">{mergedTotalPages}</span>{" "}
          pages preserved in order.
        </p>
      )}
      onProcess={handleProcess}
      overviewParagraph="Merge PDF copies pages directly between PDF document trees in your browser without re-rendering fonts or vector artwork. Text remains selectable, and each uploaded file is validated against real %PDF- binary headers before assembly."
      supportedFormats={{
        inputs: "Two or more unencrypted PDF files (.pdf, up to device memory batch cap)",
        outputs: "Single combined .pdf preserving original page dimensions and selectable text",
      }}
      limitations={[
        "Password-protected or encrypted PDFs must be unlocked before merging.",
        "Combined batch size is capped at 150 MB on desktop and 75 MB on mobile devices to prevent browser out-of-memory errors.",
        "Digital signatures embedded in source PDFs become invalidated when pages are copied into a new document.",
      ]}
      instructions={[
        "Add two or more PDF files by dragging them into the dropzone or clicking Browse files.",
        "Use the Up and Down controls beside each file to set the final page sequence.",
        "Click Merge PDFs, wait for local assembly to complete, and download your merged PDF.",
      ]}
      faqs={FAQS}
      relatedTools={RELATED_TOOLS}
    />
  );
}
