"use client";

import { useCallback, useState } from "react";
import { AlertTriangle, Info } from "lucide-react";
import {
  ToolWorkspace,
  type ProcessContext,
  type ProcessOutcome,
  type SelectedWorkspaceFile,
} from "@/components/tools/ToolWorkspace";
import { formatBytes } from "@/lib/files/formatBytes";
import { inspectImageFile } from "@/lib/image/canvasEngine";
import { calculateImageSavings } from "@/lib/image/math";
import { compressImageBatch, packageProcessedImages, type ImageInputItem } from "@/lib/image/operations";
import type { CompressFormatChoice, ImageFormatKind, ImageInspectionResult } from "@/lib/image/types";

export function CompressImageClient() {
  const [quality, setQuality] = useState<number>(0.75);
  const [formatChoice, setFormatChoice] = useState<CompressFormatChoice>("match");
  const [metadataById, setMetadataById] = useState<Record<string, ImageInspectionResult>>({});
  const [summaryStats, setSummaryStats] = useState<{
    readonly originalBytes: number;
    readonly outputBytes: number;
    readonly savedPercent: number;
    readonly didShrink: boolean;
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
    setSummaryStats(null);
    if (files.length === 0) {
      setMetadataById({});
    }
  }, []);

  const handleProcess = useCallback(
    async ({ files, signal, onProgress, registerUrl }: ProcessContext): Promise<ProcessOutcome> => {
      const inputs: ImageInputItem[] = files.map((item) => ({
        file: item.file,
        name: item.file.name,
        kind: item.detectedKind as ImageFormatKind,
      }));

      const results = await compressImageBatch(inputs, {
        quality,
        formatChoice,
        signal,
        onProgress,
      });

      const originalBytes = results.reduce((sum, item) => sum + item.originalBytes, 0);
      const outputBytes = results.reduce((sum, item) => sum + item.outputBytes, 0);
      const { savedPercent, didShrink } = calculateImageSavings(originalBytes, outputBytes);

      setSummaryStats({
        originalBytes,
        outputBytes,
        savedPercent,
        didShrink,
        count: results.length,
      });

      const packaged = await packageProcessedImages(results, "filesdad-compressed-images.zip");
      const downloadUrl = registerUrl(packaged.primaryBlob);

      const summaryLabel =
        results.length === 1
          ? `${results[0]!.width} × ${results[0]!.height} px · ${didShrink ? `${savedPercent}% smaller` : "0% reduction"}`
          : `${results.length} files · ${didShrink ? `${savedPercent}% smaller` : "compressed bundle"}`;

      const flattenedAny = results.some((r) => r.flattenedTransparency);
      const notice = flattenedAny
        ? "Transparent regions were filled with solid white because JPG does not support transparency."
        : !didShrink
          ? "Output size was not smaller than the original (PNG lossless re-encoding or already-optimized image). Try converting PNG to WebP for stronger size reduction."
          : `Reduced total image size by ${savedPercent}% cleanly in browser memory.`;

      return {
        artifacts: [
          {
            id: `compress-img-${Date.now()}`,
            filename: packaged.primaryFilename,
            blob: packaged.primaryBlob,
            downloadUrl,
            summaryLabel,
          },
        ],
        notice,
      };
    },
    [formatChoice, quality],
  );

  return (
    <ToolWorkspace
      title="Compress Image"
      description="Reduce JPEG, PNG, and WebP file sizes locally with quality control and honest byte savings."
      acceptAttribute=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
      allowedKinds={["jpg", "png", "webp"]}
      multiple
      enableImagePreviews
      actionLabel="Compress Images"
      validateExtraOnUpload={validateExtra}
      onFilesChanged={handleFilesChanged}
      renderFileMeta={(item) => {
        const meta = metadataById[item.id];
        return meta ? (
          <span className="font-mono tabular-nums">
            {meta.width} × {meta.height} px{meta.hasTransparency ? " · Alpha transparent" : ""}
          </span>
        ) : null;
      }}
      renderSettings={({ files, disabled }) => {
        const hasPng = files.some((f) => f.detectedKind === "png");
        const hasAlpha = files.some((f) => metadataById[f.id]?.hasTransparency);
        return (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="compress-img-quality"
                  className="block text-xs font-semibold text-[var(--ink-secondary)]"
                >
                  Compression quality ({Math.round(quality * 100)}%)
                </label>
                <input
                  id="compress-img-quality"
                  type="range"
                  min={0.2}
                  max={0.95}
                  step={0.05}
                  disabled={disabled}
                  value={quality}
                  onChange={(e) => setQuality(Number(e.target.value))}
                  className="mt-2.5 w-full accent-[var(--accent)]"
                />
                <div className="mt-1 flex justify-between text-[11px] text-[var(--ink-muted)]">
                  <span>Smaller file (20%)</span>
                  <span>Balanced (75%)</span>
                  <span>Sharp (95%)</span>
                </div>
              </div>

              <div>
                <label
                  htmlFor="compress-img-format"
                  className="block text-xs font-semibold text-[var(--ink-secondary)]"
                >
                  Output format
                </label>
                <select
                  id="compress-img-format"
                  disabled={disabled}
                  value={formatChoice}
                  onChange={(e) => setFormatChoice(e.target.value as CompressFormatChoice)}
                  className="mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
                >
                  <option value="match">Keep original format</option>
                  <option value="webp">Convert to WebP (smaller size + keeps alpha)</option>
                  <option value="jpg">Convert to JPG (smaller photo, solid white bg)</option>
                </select>
              </div>
            </div>

            {hasPng && formatChoice === "match" && (
              <div className="flex items-start gap-2 rounded-md border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-2 text-xs text-[var(--ink-primary)]">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                <span>
                  Browser Canvas encodes PNG losslessly and ignores quality sliders. For meaningful
                  PNG size reduction, switch Output format to <strong>WebP</strong> (preserves
                  transparency) or <strong>JPG</strong> (for opaque photos).
                </span>
              </div>
            )}

            {hasAlpha && formatChoice === "jpg" && (
              <div
                role="note"
                className="flex items-start gap-2 rounded-md border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-3 py-2 text-xs text-[var(--status-warning-ink)]"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Transparent pixels detected. JPG does not support alpha transparency—choosing JPG
                  fills transparent areas with white. Switch to WebP to keep transparency.
                </span>
              </div>
            )}
          </div>
        );
      }}
      renderResultSummary={() =>
        summaryStats ? (
          <div className="grid grid-cols-3 gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 font-mono text-xs tabular-nums">
            <div>
              <span className="block font-sans text-[11px] text-[var(--ink-muted)]">Original</span>
              <strong className="text-[var(--ink-primary)]">
                {formatBytes(summaryStats.originalBytes)}
              </strong>
            </div>
            <div>
              <span className="block font-sans text-[11px] text-[var(--ink-muted)]">Result</span>
              <strong className="text-[var(--ink-primary)]">
                {formatBytes(summaryStats.outputBytes)}
              </strong>
            </div>
            <div>
              <span className="block font-sans text-[11px] text-[var(--ink-muted)]">Saved</span>
              <strong className="text-[var(--ink-primary)]">
                {summaryStats.didShrink ? `${summaryStats.savedPercent}%` : "0%"}
              </strong>
            </div>
          </div>
        ) : null
      }
      onProcess={handleProcess}
      overviewParagraph="Compress Image optimizes JPEG and WebP files cleanly using your browser canvas encoder while reporting real input vs output file sizes. Because lossless PNG canvas encoding ignores lossy quality levels, PNG users can optionally convert to WebP to preserve transparency with substantial savings."
      supportedFormats={{
        inputs: "JPG / JPEG, PNG, and WebP images",
        outputs: "Compressed original format, WebP, or JPG (single or ZIP)",
      }}
      limitations={[
        "Standard HTML Canvas PNG export is strictly lossless; converting PNG to WebP is recommended for smaller web-ready sizes.",
        "Already heavily compressed JPGs or WebPs may not shrink further at high quality percentages.",
      ]}
      instructions={[
        "Upload one or more JPG, PNG, or WebP images.",
        "Adjust the compression quality slider and choose whether to keep format or convert to WebP/JPG.",
        "Click Compress Images to inspect real savings and download.",
      ]}
      faqs={[
        {
          question: "Why didn't my PNG file shrink in Keep Original mode?",
          answer:
            "Per browser Canvas standards, PNG output is lossless and ignores the quality slider. Switch Output format to WebP to keep transparency with lossy compression, or JPG for opaque photos.",
        },
        {
          question: "Does FilesDad preserve PNG transparency?",
          answer:
            "Yes. PNG and WebP outputs preserve transparent backgrounds. Transparency is only flattened to white if you explicitly convert to JPG.",
        },
        {
          question: "How can I reduce a photo under 100 KB or 200 KB for web forms?",
          answer:
            "Lower the Quality slider between 55% and 75% on JPG or WebP files and check the live Result byte total. If a large camera photo is still above your form limit, pair compression with Resize Image to cap width around 1200 px.",
        },
      ]}
      relatedTools={[
        { name: "Resize Image", href: "/resize-image/", description: "Reduce pixel dimensions as well as bitrate." },
        { name: "PNG/JPG to WebP", href: "/png-jpg-to-webp/", description: "Convert PNG/JPG batches directly to WebP." },
        { name: "Compress PDF", href: "/compress-pdf/", description: "Optimize PDF documents locally." },
      ]}
    />
  );
}
