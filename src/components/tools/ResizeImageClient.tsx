"use client";

import { useCallback, useState } from "react";
import { AlertTriangle } from "lucide-react";
import {
  ToolWorkspace,
  type ProcessContext,
  type ProcessOutcome,
  type SelectedWorkspaceFile,
} from "@/components/tools/ToolWorkspace";
import { inspectImageFile } from "@/lib/image/canvasEngine";
import { computeLockedDimensions } from "@/lib/image/math";
import { packageProcessedImages, resizeImageBatch, type ImageInputItem } from "@/lib/image/operations";
import type { ImageFormatKind, ImageInspectionResult, ResizeFormatChoice } from "@/lib/image/types";

const DIMENSION_PRESETS = [
  { id: "custom", label: "Custom dimensions", width: 0, height: 0 },
  { id: "1080x1080", label: "1080 × 1080 (Square)", width: 1080, height: 1080 },
  { id: "1920x1080", label: "1920 × 1080 (Full HD)", width: 1920, height: 1080 },
  { id: "1280x720", label: "1280 × 720 (HD)", width: 1280, height: 720 },
  { id: "1200x630", label: "1200 × 630 (Social Card)", width: 1200, height: 630 },
  { id: "800x800", label: "800 × 800 (Product)", width: 800, height: 800 },
] as const;

export function ResizeImageClient() {
  const [width, setWidth] = useState<number>(1080);
  const [height, setHeight] = useState<number>(1080);
  const [presetId, setPresetId] = useState<string>("custom");
  const [maintainAspectRatio, setMaintainAspectRatio] = useState<boolean>(true);
  const [formatChoice, setFormatChoice] = useState<ResizeFormatChoice>("match");
  const [quality, setQuality] = useState<number>(0.88);
  const [metadataById, setMetadataById] = useState<Record<string, ImageInspectionResult>>({});
  const [primaryOrigDims, setPrimaryOrigDims] = useState<{ width: number; height: number } | null>(
    null,
  );

  const validateExtra = useCallback(async (items: readonly SelectedWorkspaceFile[]) => {
    const updates: Record<string, ImageInspectionResult> = {};
    for (const item of items) {
      updates[item.id] = await inspectImageFile(item.file, item.file.name);
    }
    setMetadataById((prev) => ({ ...prev, ...updates }));
  }, []);

  const handleFilesChanged = useCallback(
    (files: readonly SelectedWorkspaceFile[]) => {
      if (files.length === 0) {
        setMetadataById({});
        setPrimaryOrigDims(null);
        return;
      }
      const firstId = files[0]!.id;
      void inspectImageFile(files[0]!.file, files[0]!.file.name).then((meta) => {
        setMetadataById((prev) => ({ ...prev, [firstId]: meta }));
        setPrimaryOrigDims((existing) => {
          if (!existing) {
            setWidth(meta.width);
            setHeight(meta.height);
          }
          return { width: meta.width, height: meta.height };
        });
      });
    },
    [],
  );

  const handleWidthChange = (nextW: number) => {
    setPresetId("custom");
    const clampedW = Math.max(1, Math.round(nextW));
    if (maintainAspectRatio && primaryOrigDims) {
      const locked = computeLockedDimensions(
        primaryOrigDims.width,
        primaryOrigDims.height,
        clampedW,
        "width",
      );
      setWidth(locked.width);
      setHeight(locked.height);
    } else {
      setWidth(clampedW);
    }
  };

  const handleHeightChange = (nextH: number) => {
    setPresetId("custom");
    const clampedH = Math.max(1, Math.round(nextH));
    if (maintainAspectRatio && primaryOrigDims) {
      const locked = computeLockedDimensions(
        primaryOrigDims.width,
        primaryOrigDims.height,
        clampedH,
        "height",
      );
      setWidth(locked.width);
      setHeight(locked.height);
    } else {
      setHeight(clampedH);
    }
  };

  const handlePresetChange = (nextPresetId: string) => {
    setPresetId(nextPresetId);
    const preset = DIMENSION_PRESETS.find((p) => p.id === nextPresetId);
    if (preset && preset.width > 0 && preset.height > 0) {
      setMaintainAspectRatio(false);
      setWidth(preset.width);
      setHeight(preset.height);
    }
  };

  const handleProcess = useCallback(
    async ({ files, signal, onProgress, registerUrl }: ProcessContext): Promise<ProcessOutcome> => {
      const inputs: ImageInputItem[] = files.map((item) => ({
        file: item.file,
        name: item.file.name,
        kind: item.detectedKind as ImageFormatKind,
      }));

      const results = await resizeImageBatch(inputs, {
        width,
        height,
        maintainAspectRatio,
        formatChoice,
        quality,
        getSourceDimensions: async (item) => inspectImageFile(item.file, item.name),
        signal,
        onProgress,
      });

      const packaged = await packageProcessedImages(results, "filesdad-resized-images.zip");
      const downloadUrl = registerUrl(packaged.primaryBlob);

      const summaryLabel =
        results.length === 1
          ? `${results[0]!.width} × ${results[0]!.height} px`
          : `${results.length} resized images in ZIP`;

      return {
        artifacts: [
          {
            id: `resize-img-${Date.now()}`,
            filename: packaged.primaryFilename,
            blob: packaged.primaryBlob,
            downloadUrl,
            summaryLabel,
          },
        ],
        notice: `Resized ${results.length} image${results.length === 1 ? "" : "s"} locally to ${summaryLabel}.`,
      };
    },
    [formatChoice, height, maintainAspectRatio, quality, width],
  );

  return (
    <ToolWorkspace
      title="Resize Image"
      description="Resize JPG, PNG, and WebP images to custom pixel dimensions or common presets with aspect ratio control."
      acceptAttribute=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
      allowedKinds={["jpg", "png", "webp"]}
      multiple
      enableImagePreviews
      actionLabel="Resize Images"
      validateExtraOnUpload={validateExtra}
      onFilesChanged={handleFilesChanged}
      renderFileMeta={(item) => {
        const meta = metadataById[item.id];
        return meta ? (
          <span className="font-mono tabular-nums">
            {meta.width} × {meta.height} px{meta.hasTransparency ? " · Alpha" : ""}
          </span>
        ) : null;
      }}
      renderSettings={({ files, disabled }) => {
        const hasAlpha = files.some((f) => metadataById[f.id]?.hasTransparency);
        return (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="resize-preset"
                  className="block text-xs font-semibold text-[var(--ink-secondary)]"
                >
                  Dimension preset
                </label>
                <select
                  id="resize-preset"
                  disabled={disabled}
                  value={presetId}
                  onChange={(e) => handlePresetChange(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
                >
                  {DIMENSION_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="resize-width"
                  className="block text-xs font-semibold text-[var(--ink-secondary)]"
                >
                  Width (px)
                </label>
                <input
                  id="resize-width"
                  type="number"
                  min={1}
                  max={10000}
                  disabled={disabled}
                  value={width}
                  onChange={(e) => handleWidthChange(Number(e.target.value) || 1)}
                  className="mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="resize-height"
                  className="block text-xs font-semibold text-[var(--ink-secondary)]"
                >
                  Height (px)
                </label>
                <input
                  id="resize-height"
                  type="number"
                  min={1}
                  max={10000}
                  disabled={disabled}
                  value={height}
                  onChange={(e) => handleHeightChange(Number(e.target.value) || 1)}
                  className="mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <label className="flex cursor-pointer items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--ink-primary)]">
                <input
                  type="checkbox"
                  checked={maintainAspectRatio}
                  disabled={disabled}
                  onChange={(e) => setMaintainAspectRatio(e.target.checked)}
                  className="accent-[var(--accent)]"
                />
                <span>Maintain aspect ratio</span>
              </label>

              <div>
                <label
                  htmlFor="resize-format"
                  className="block text-xs font-semibold text-[var(--ink-secondary)]"
                >
                  Output format
                </label>
                <select
                  id="resize-format"
                  disabled={disabled}
                  value={formatChoice}
                  onChange={(e) => setFormatChoice(e.target.value as ResizeFormatChoice)}
                  className="mt-1 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
                >
                  <option value="match">Match original format</option>
                  <option value="png">PNG (lossless + alpha)</option>
                  <option value="webp">WebP (compact + alpha)</option>
                  <option value="jpg">JPG (opaque white bg)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="resize-quality"
                  className="block text-xs font-semibold text-[var(--ink-secondary)]"
                >
                  JPG / WebP quality
                </label>
                <select
                  id="resize-quality"
                  disabled={disabled}
                  value={quality}
                  onChange={(e) => setQuality(Number(e.target.value))}
                  className="mt-1 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
                >
                  <option value={0.92}>High (92%)</option>
                  <option value={0.88}>Balanced (88%)</option>
                  <option value={0.75}>Compact (75%)</option>
                </select>
              </div>
            </div>

            {hasAlpha && formatChoice === "jpg" && (
              <div
                role="note"
                className="flex items-start gap-2 rounded-md border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-3 py-2 text-xs text-[var(--status-warning-ink)]"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Transparent background will be filled with white in JPG output. Pick Match
                  original, PNG, or WebP to retain transparency.
                </span>
              </div>
            )}
          </div>
        );
      }}
      onProcess={handleProcess}
      overviewParagraph="Resize Image scales photographs and graphics directly on a high-smoothing browser canvas. Lock aspect ratios cleanly for proportional scaling or pick exact presets like 1080×1080 and 1920×1080 while optionally converting output format."
      supportedFormats={{
        inputs: "JPG / JPEG, PNG, and WebP images",
        outputs: "Resized original format, PNG, JPG, or WebP",
      }}
      limitations={[
        "Enlarging a low-resolution photo dramatically adds interpolated pixels and cannot invent crisp new detail.",
        "Maximum canvas resolution per image is bounded by device memory limits to protect mobile browsers.",
      ]}
      instructions={[
        "Select one or more images from your device.",
        "Enter Width/Height in pixels or pick a preset, toggling Maintain aspect ratio as needed.",
        "Click Resize Images and download your finished files.",
      ]}
      faqs={[
        {
          question: "How does Maintain aspect ratio work with multiple images?",
          answer:
            "When Maintain aspect ratio is checked on a batch, each image scales cleanly to your target width while computing its own proportional height.",
        },
        {
          question: "Is PNG transparency kept after resizing?",
          answer:
            "Yes, as long as Output format stays on Match original, PNG, or WebP.",
        },
        {
          question: "Which common pixel sizes work best for web uploads and storefronts?",
          answer:
            "Use 1080 × 1080 for square product thumbnails and social feeds, 1920 × 1080 for widescreen presentations, or custom pixel widths with Maintain aspect ratio locked to avoid stretching faces or logos.",
        },
      ]}
      relatedTools={[
        { name: "Crop Image", href: "/crop-image/", description: "Trim borders or enforce 1:1 / 16:9 ratios." },
        { name: "Compress Image", href: "/compress-image/", description: "Further optimize output byte size." },
        { name: "Flip & Rotate", href: "/flip-rotate-image/", description: "Correct image orientation." },
      ]}
    />
  );
}
