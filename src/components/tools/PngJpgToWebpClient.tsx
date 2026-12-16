"use client";

import { useCallback, useState } from "react";
import {
  ToolWorkspace,
  type ProcessContext,
  type ProcessOutcome,
  type SelectedWorkspaceFile,
} from "@/components/tools/ToolWorkspace";
import { formatBytes } from "@/lib/files/formatBytes";
import { inspectImageFile } from "@/lib/image/canvasEngine";
import { calculateImageSavings } from "@/lib/image/math";
import { convertToWebpBatch, packageProcessedImages, type ImageInputItem } from "@/lib/image/operations";
import type { ImageInspectionResult } from "@/lib/image/types";

export function PngJpgToWebpClient() {
  const [quality, setQuality] = useState<number>(0.82);
  const [metadataById, setMetadataById] = useState<Record<string, ImageInspectionResult>>({});
  const [summary, setSummary] = useState<{
    readonly originalBytes: number;
    readonly outputBytes: number;
    readonly savedPercent: number;
    readonly didShrink: boolean;
    readonly firstDims: string;
    readonly count: number;
  } | null>(null);

  const validateExtra = useCallback(async (items: readonly SelectedWorkspaceFile[]) => {
    const updates: Record<string, ImageInspectionResult> = {};
    for (const item of items) {
      updates[item.id] = await inspectImageFile(item.file, item.file.name);
    }
    setMetadataById((prev) => ({ ...prev, ...updates }));
  }, []);

  const handleFilesChanged = useCallback((files: readonly SelectedWorkspaceFile[]) => {
    setSummary(null);
    if (files.length === 0) {
      setMetadataById({});
    }
  }, []);

  const handleProcess = useCallback(
    async ({ files, signal, onProgress, registerUrl }: ProcessContext): Promise<ProcessOutcome> => {
      const inputs: ImageInputItem[] = files.map((item) => ({
        file: item.file,
        name: item.file.name,
        kind: item.detectedKind === "png" ? "png" : "jpg",
      }));

      const results = await convertToWebpBatch(inputs, { quality, signal, onProgress });
      const originalBytes = results.reduce((sum, r) => sum + r.originalBytes, 0);
      const outputBytes = results.reduce((sum, r) => sum + r.outputBytes, 0);
      const { savedPercent, didShrink } = calculateImageSavings(originalBytes, outputBytes);
      const firstDims = results[0] ? `${results[0].width} × ${results[0].height} px` : "";

      setSummary({
        originalBytes,
        outputBytes,
        savedPercent,
        didShrink,
        firstDims,
        count: results.length,
      });

      const packaged = await packageProcessedImages(results, "filesdad-webp-images.zip");
      const downloadUrl = registerUrl(packaged.primaryBlob);

      const summaryLabel =
        results.length === 1
          ? `${firstDims} · WebP`
          : `${results.length} WebP images in ZIP`;

      return {
        artifacts: [
          {
            id: `webp-${Date.now()}`,
            filename: packaged.primaryFilename,
            blob: packaged.primaryBlob,
            downloadUrl,
            summaryLabel,
          },
        ],
        notice: results.some((r) => r.preservedTransparency)
          ? "Converted to WebP cleanly while preserving PNG transparency."
          : `Converted ${results.length} image${results.length === 1 ? "" : "s"} to WebP locally.`,
      };
    },
    [quality],
  );

  return (
    <ToolWorkspace
      title="PNG/JPG to WebP"
      description="Convert PNG, JPG, and JPEG images into compact WebP files locally with adjustable quality and preserved alpha transparency."
      acceptAttribute=".png,.jpg,.jpeg,image/png,image/jpeg"
      allowedKinds={["png", "jpg"]}
      multiple
      enableImagePreviews
      actionLabel="Convert to WebP"
      validateExtraOnUpload={validateExtra}
      onFilesChanged={handleFilesChanged}
      renderFileMeta={(item) => {
        const meta = metadataById[item.id];
        return meta ? (
          <span className="font-mono tabular-nums">
            {meta.width} × {meta.height} px{meta.hasTransparency ? " · Transparency preserved" : ""}
          </span>
        ) : null;
      }}
      renderSettings={({ disabled }) => (
        <div className="space-y-2">
          <label
            htmlFor="webp-quality"
            className="block text-xs font-semibold text-[var(--ink-secondary)]"
          >
            WebP quality ({Math.round(quality * 100)}%)
          </label>
          <input
            id="webp-quality"
            type="range"
            min={0.2}
            max={0.95}
            step={0.05}
            disabled={disabled}
            value={quality}
            onChange={(e) => setQuality(Number(e.target.value))}
            className="w-full accent-[var(--accent)]"
          />
          <div className="flex justify-between text-[11px] text-[var(--ink-muted)]">
            <span>Compact (20%)</span>
            <span>Balanced (82%)</span>
            <span>High (95%)</span>
          </div>
        </div>
      )}
      renderResultSummary={() =>
        summary ? (
          <div className="grid grid-cols-3 gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 font-mono text-xs tabular-nums">
            <div>
              <span className="block font-sans text-[11px] text-[var(--ink-muted)]">Original</span>
              <strong className="text-[var(--ink-primary)]">{formatBytes(summary.originalBytes)}</strong>
            </div>
            <div>
              <span className="block font-sans text-[11px] text-[var(--ink-muted)]">WebP Size</span>
              <strong className="text-[var(--ink-primary)]">{formatBytes(summary.outputBytes)}</strong>
            </div>
            <div>
              <span className="block font-sans text-[11px] text-[var(--ink-muted)]">
                {summary.count === 1 ? "Dimensions" : "Saved"}
              </span>
              <strong className="text-[var(--ink-primary)]">
                {summary.count === 1 ? summary.firstDims : `${summary.savedPercent}%`}
              </strong>
            </div>
          </div>
        ) : null
      }
      onProcess={handleProcess}
      overviewParagraph="PNG/JPG to WebP uses your browser's native WebP canvas encoder to create fast, lightweight images for the web while retaining PNG transparency and reporting output file size and exact dimensions."
      supportedFormats={{
        inputs: "PNG, JPG, and JPEG images",
        outputs: "WebP image (.webp) or ZIP batch archive (.zip)",
      }}
      limitations={[
        "Requires a browser with native WebP canvas encoding support (modern Chrome, Edge, Firefox, Safari 16+).",
      ]}
      instructions={[
        "Drop PNG or JPG/JPEG files onto the workspace.",
        "Adjust the WebP quality slider to balance clarity and file weight.",
        "Click Convert to WebP and download your .webp file or .zip archive.",
      ]}
      faqs={[
        {
          question: "Does converting PNG to WebP keep transparent backgrounds?",
          answer:
            "Yes. Transparent pixels in PNG uploads are preserved cleanly inside WebP outputs without filling a solid color.",
        },
        {
          question: "What happens if I convert multiple images?",
          answer:
            "Each image converts sequentially in browser memory and all WebP outputs download together inside a single ZIP file.",
        },
        {
          question: "Why convert JPG and PNG files to WebP for websites?",
          answer:
            "Modern browsers across desktop and mobile load WebP faster with smaller payloads than uncompressed PNGs or comparable JPEGs, helping store owners and bloggers improve page speed and Core Web Vitals.",
        },
      ]}
      relatedTools={[
        { name: "Compress Image", href: "/compress-image/", description: "Fine-tune JPEG, PNG, or WebP sizes." },
        { name: "Resize Image", href: "/resize-image/", description: "Resize dimensions alongside WebP." },
        { name: "JPG to PNG", href: "/jpg-to-png/", description: "Convert JPG photos to lossless PNG." },
      ]}
    />
  );
}
