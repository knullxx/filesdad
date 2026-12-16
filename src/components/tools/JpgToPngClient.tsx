"use client";

import { useCallback, useState } from "react";
import {
  ToolWorkspace,
  type ProcessContext,
  type ProcessOutcome,
  type SelectedWorkspaceFile,
} from "@/components/tools/ToolWorkspace";
import { inspectImageFile } from "@/lib/image/canvasEngine";
import { convertJpgToPngBatch, packageProcessedImages, type ImageInputItem } from "@/lib/image/operations";
import type { ImageInspectionResult } from "@/lib/image/types";

export function JpgToPngClient() {
  const [metadataById, setMetadataById] = useState<Record<string, ImageInspectionResult>>({});
  const [summaryText, setSummaryText] = useState<string | null>(null);

  const validateExtra = useCallback(async (items: readonly SelectedWorkspaceFile[]) => {
    const updates: Record<string, ImageInspectionResult> = {};
    for (const item of items) {
      updates[item.id] = await inspectImageFile(item.file, item.file.name);
    }
    setMetadataById((prev) => ({ ...prev, ...updates }));
  }, []);

  const handleFilesChanged = useCallback((files: readonly SelectedWorkspaceFile[]) => {
    setSummaryText(null);
    if (files.length === 0) {
      setMetadataById({});
    }
  }, []);

  const handleProcess = useCallback(
    async ({ files, signal, onProgress, registerUrl }: ProcessContext): Promise<ProcessOutcome> => {
      const inputs: ImageInputItem[] = files.map((item) => ({
        file: item.file,
        name: item.file.name,
        kind: item.detectedKind === "png" || item.detectedKind === "webp" ? item.detectedKind : "jpg",
      }));

      const results = await convertJpgToPngBatch(inputs, { signal, onProgress });
      const packaged = await packageProcessedImages(results, "filesdad-jpg-to-png.zip");
      const downloadUrl = registerUrl(packaged.primaryBlob);

      const dimsLabel =
        results.length === 1
          ? `${results[0]!.width} × ${results[0]!.height} px`
          : `${results.length} PNG files in ZIP`;
      setSummaryText(`Converted ${results.length} JPG ${results.length === 1 ? "image" : "images"} to lossless PNG (${dimsLabel}).`);

      return {
        artifacts: [
          {
            id: `jpg-png-${Date.now()}`,
            filename: packaged.primaryFilename,
            blob: packaged.primaryBlob,
            downloadUrl,
            summaryLabel: dimsLabel,
          },
        ],
        notice: `Processed ${results.length} image${results.length === 1 ? "" : "s"} locally without uploading.`,
      };
    },
    [],
  );

  return (
    <ToolWorkspace
      title="JPG to PNG"
      description="Convert JPG and JPEG photos into lossless PNG images in your browser while preserving exact pixel dimensions."
      acceptAttribute=".jpg,.jpeg,image/jpeg"
      allowedKinds={["jpg"]}
      multiple
      enableImagePreviews
      actionLabel="Convert to PNG"
      validateExtraOnUpload={validateExtra}
      onFilesChanged={handleFilesChanged}
      renderFileMeta={(item) => {
        const meta = metadataById[item.id];
        return meta ? (
          <span className="font-mono tabular-nums">
            {meta.width} × {meta.height} px
          </span>
        ) : null;
      }}
      renderResultSummary={() =>
        summaryText ? (
          <p className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs text-[var(--ink-secondary)]">
            {summaryText}
          </p>
        ) : null
      }
      onProcess={handleProcess}
      overviewParagraph="JPG to PNG decodes your JPEG photographs locally using browser bitmap APIs and re-encodes them as lossless PNG files without altering width or height. Single files download directly as .png; multiple images bundle automatically into a single ZIP archive."
      supportedFormats={{
        inputs: "One or more JPG / JPEG images (.jpg, .jpeg)",
        outputs: "Lossless .png image (or .zip archive for multiple files)",
      }}
      limitations={[
        "PNG uses lossless compression, so converted PNG files are typically larger in bytes than compressed JPG inputs.",
        "Conversion preserves pixel dimensions cleanly without adding transparency where none existed.",
      ]}
      instructions={[
        "Drop one or more JPG/JPEG images or click Browse files.",
        "Confirm detected image dimensions in the file queue.",
        "Click Convert to PNG and download your lossless .png or .zip bundle.",
      ]}
      faqs={[
        {
          question: "Will converting JPG to PNG reduce file size?",
          answer:
            "Usually no. JPG uses lossy photographic compression whereas PNG stores pixels losslessly, so PNG outputs are typically larger while preventing further compression artifacts.",
        },
        {
          question: "Are multiple JPGs supported at once?",
          answer:
            "Yes. Upload a batch of JPG files and FilesDad converts them sequentially in memory before packaging everything cleanly into one ZIP download.",
        },
        {
          question: "When is PNG a better format than JPG?",
          answer:
            "Choose lossless PNG when you plan to edit, annotate, or repeatedly re-save an image without accumulating JPEG compression artifacts, or when design tools require a .png upload.",
        },
      ]}
      relatedTools={[
        { name: "Compress Image", href: "/compress-image/", description: "Shrink JPG, PNG, or WebP file sizes locally." },
        { name: "PNG/JPG to WebP", href: "/png-jpg-to-webp/", description: "Convert images to lightweight WebP." },
        { name: "JPG to PDF", href: "/jpg-to-pdf/", description: "Combine images into a single ordered PDF." },
      ]}
    />
  );
}
