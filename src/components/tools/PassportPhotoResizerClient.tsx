"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Info } from "lucide-react";
import { ImageCropperCanvas } from "@/components/image/ImageCropperCanvas";
import {
  ToolWorkspace,
  type ProcessContext,
  type ProcessOutcome,
  type SelectedWorkspaceFile,
} from "@/components/tools/ToolWorkspace";
import { buildOutputFilename } from "@/lib/files/sanitizeFilename";
import { inspectImageFile, renderImageOnCanvas } from "@/lib/image/canvasEngine";
import { extensionForMime } from "@/lib/image/math";
import {
  computeCenteredRatioCrop,
  computePixelsFromMillimeters,
  getPassportPresetById,
  PASSPORT_PRESETS,
} from "@/lib/image/passportPresets";
import type { CropRect, ImageOutputMime } from "@/lib/image/types";

export function PassportPhotoResizerClient() {
  const previewUrlRef = useRef<string | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [sourceDims, setSourceDims] = useState<{
    width: number;
    height: number;
    hasAlpha: boolean;
  } | null>(null);

  const [presetId, setPresetId] = useState<string>("us-2x2");
  const [dpi, setDpi] = useState<number>(300);
  const [targetWidth, setTargetWidth] = useState<number>(600);
  const [targetHeight, setTargetHeight] = useState<number>(600);
  const [lockCustomAspect, setLockCustomAspect] = useState<boolean>(true);
  const [cropRect, setCropRect] = useState<CropRect>({ x: 0, y: 0, width: 100, height: 100 });
  const [outputMime, setOutputMime] = useState<ImageOutputMime>("image/jpeg");
  const [quality, setQuality] = useState<number>(0.92);

  const selectedPreset = useMemo(() => getPassportPresetById(presetId), [presetId]);
  const isCustom = presetId === "custom";
  const effectiveAspectRatio = isCustom && !lockCustomAspect ? null : targetWidth / Math.max(1, targetHeight);

  const revokePreview = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setSourceUrl(null);
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  const syncCropForTarget = useCallback(
    (imgW: number, imgH: number, outW: number, outH: number) => {
      setCropRect(computeCenteredRatioCrop(imgW, imgH, outW, outH));
    },
    [],
  );

  const handleFilesChanged = useCallback(
    (files: readonly SelectedWorkspaceFile[]) => {
      revokePreview();
      if (files.length === 0) {
        setSourceDims(null);
        return;
      }
      const file = files[0]!.file;
      const url = URL.createObjectURL(file);
      previewUrlRef.current = url;
      setSourceUrl(url);

      void inspectImageFile(file, file.name).then((meta) => {
        setSourceDims({ width: meta.width, height: meta.height, hasAlpha: meta.hasTransparency });
        syncCropForTarget(meta.width, meta.height, targetWidth, targetHeight);
      });
    },
    [revokePreview, syncCropForTarget, targetHeight, targetWidth],
  );

  const handlePresetChange = (nextId: string) => {
    setPresetId(nextId);
    const preset = getPassportPresetById(nextId);
    if (nextId !== "custom") {
      setDpi(preset.defaultDpi);
      const px = computePixelsFromMillimeters(
        preset.printWidthMm,
        preset.printHeightMm,
        preset.defaultDpi,
      );
      setTargetWidth(px.width);
      setTargetHeight(px.height);
      if (sourceDims) {
        syncCropForTarget(sourceDims.width, sourceDims.height, px.width, px.height);
      }
    }
  };

  const handleDpiChange = (nextDpi: number) => {
    setDpi(nextDpi);
    if (!isCustom) {
      const px = computePixelsFromMillimeters(
        selectedPreset.printWidthMm,
        selectedPreset.printHeightMm,
        nextDpi,
      );
      setTargetWidth(px.width);
      setTargetHeight(px.height);
      if (sourceDims) {
        syncCropForTarget(sourceDims.width, sourceDims.height, px.width, px.height);
      }
    }
  };

  const handleCustomWidthChange = (nextW: number) => {
    const safeW = Math.max(50, Math.min(6000, Math.round(nextW)));
    setPresetId("custom");
    setTargetWidth(safeW);
    if (sourceDims && lockCustomAspect) {
      syncCropForTarget(sourceDims.width, sourceDims.height, safeW, targetHeight);
    }
  };

  const handleCustomHeightChange = (nextH: number) => {
    const safeH = Math.max(50, Math.min(6000, Math.round(nextH)));
    setPresetId("custom");
    setTargetHeight(safeH);
    if (sourceDims && lockCustomAspect) {
      syncCropForTarget(sourceDims.width, sourceDims.height, targetWidth, safeH);
    }
  };

  const handleProcess = useCallback(
    async ({ files, signal, onProgress, registerUrl }: ProcessContext): Promise<ProcessOutcome> => {
      const target = files[0]!;
      onProgress(25, "Cropping and scaling ID photo locally...");

      const rendered = await renderImageOnCanvas({
        file: target.file,
        filename: target.file.name,
        outputMime,
        quality: outputMime === "image/png" ? undefined : quality,
        sourceRect: cropRect,
        targetWidth,
        targetHeight,
        signal,
      });

      onProgress(100, "Done");
      const filename = buildOutputFilename(
        target.file.name,
        `${presetId}-${rendered.width}x${rendered.height}`,
        extensionForMime(outputMime),
      );
      const downloadUrl = registerUrl(rendered.blob);

      return {
        artifacts: [
          {
            id: `passport-${Date.now()}`,
            filename,
            blob: rendered.blob,
            downloadUrl,
            summaryLabel: `${rendered.width} × ${rendered.height} px`,
          },
        ],
        notice: `Exported ${rendered.width} × ${rendered.height} px photo cleanly in browser memory.`,
      };
    },
    [cropRect, outputMime, presetId, quality, targetHeight, targetWidth],
  );

  return (
    <ToolWorkspace
      title="Passport Photo Resizer"
      description="Crop and resize passport or ID photos using common US, UK, Canada, and Schengen print/pixel presets locally with zero uploads."
      acceptAttribute=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
      allowedKinds={["jpg", "png", "webp"]}
      multiple={false}
      enableImagePreviews={false}
      actionLabel="Crop & Export ID Photo"
      onFilesChanged={handleFilesChanged}
      onProcess={handleProcess}
      renderFileMeta={() =>
        sourceDims ? (
          <span className="font-mono tabular-nums">
            Source: {sourceDims.width} × {sourceDims.height} px → Output: {targetWidth} ×{" "}
            {targetHeight} px
          </span>
        ) : null
      }
      renderSettings={({ disabled }) => (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label
                htmlFor="passport-preset-select"
                className="block text-xs font-semibold text-[var(--ink-secondary)]"
              >
                Country / size preset
              </label>
              <select
                id="passport-preset-select"
                disabled={disabled}
                value={presetId}
                onChange={(e) => handlePresetChange(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
              >
                {PASSPORT_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="passport-dpi-select"
                className="block text-xs font-semibold text-[var(--ink-secondary)]"
              >
                Print density (DPI)
              </label>
              <select
                id="passport-dpi-select"
                disabled={disabled || isCustom}
                value={dpi}
                onChange={(e) => handleDpiChange(Number(e.target.value))}
                className="mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--ink-primary)] disabled:opacity-50 focus:border-[var(--accent)] focus:outline-none"
              >
                <option value={300}>300 DPI (Standard Print)</option>
                <option value={450}>450 DPI (UK Digital Min)</option>
                <option value={600}>600 DPI (High-Res Digital)</option>
              </select>
            </div>
          </div>

          {/* Physical vs Pixel Clarity Panel */}
          <div className="grid gap-2.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs sm:grid-cols-3">
            <div>
              <span className="block text-[11px] text-[var(--ink-muted)]">Physical Print Size</span>
              <strong className="text-[var(--ink-primary)]">{selectedPreset.printDisplay}</strong>
            </div>
            <div>
              <span className="block text-[11px] text-[var(--ink-muted)]">Target Pixel Size</span>
              <strong className="font-mono text-[var(--ink-primary)]">
                {targetWidth} × {targetHeight} px
              </strong>
            </div>
            <div>
              <span className="block text-[11px] text-[var(--ink-muted)]">Reference Note</span>
              <span className="text-[11px] text-[var(--ink-secondary)]">
                {selectedPreset.digitalReferenceNote}
              </span>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <div>
              <label
                htmlFor="passport-width-px"
                className="block text-xs font-semibold text-[var(--ink-secondary)]"
              >
                Output width (px)
              </label>
              <input
                id="passport-width-px"
                type="number"
                min={50}
                max={6000}
                disabled={disabled}
                value={targetWidth}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (Number.isFinite(val)) handleCustomWidthChange(val);
                }}
                className="mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="passport-height-px"
                className="block text-xs font-semibold text-[var(--ink-secondary)]"
              >
                Output height (px)
              </label>
              <input
                id="passport-height-px"
                type="number"
                min={50}
                max={6000}
                disabled={disabled}
                value={targetHeight}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (Number.isFinite(val)) handleCustomHeightChange(val);
                }}
                className="mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="passport-format-select"
                className="block text-xs font-semibold text-[var(--ink-secondary)]"
              >
                Format
              </label>
              <select
                id="passport-format-select"
                disabled={disabled}
                value={outputMime}
                onChange={(e) => setOutputMime(e.target.value as ImageOutputMime)}
                className="mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
              >
                <option value="image/jpeg">JPG (standard)</option>
                <option value="image/png">PNG (lossless)</option>
                <option value="image/webp">WebP</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="passport-quality-range"
                className="block text-xs font-semibold text-[var(--ink-secondary)]"
              >
                Quality ({Math.round(quality * 100)}%)
              </label>
              <input
                id="passport-quality-range"
                type="range"
                min={0.7}
                max={0.98}
                step={0.02}
                disabled={disabled || outputMime === "image/png"}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="mt-3 w-full accent-[var(--accent)] disabled:opacity-40"
              />
            </div>
          </div>

          {isCustom && (
            <label className="flex items-center gap-2 text-xs text-[var(--ink-secondary)]">
              <input
                type="checkbox"
                disabled={disabled}
                checked={lockCustomAspect}
                onChange={(e) => setLockCustomAspect(e.target.checked)}
                className="h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--accent)]"
              />
              <span>Lock crop frame to custom output aspect ratio</span>
            </label>
          )}

          <div
            role="note"
            className="flex items-start gap-2 rounded-md border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-2 text-xs text-[var(--ink-primary)]"
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
            <span>
              Dimension presets are convenience guides only and do{" "}
              <strong>not</strong> guarantee official government acceptance. Always check official
              rules for lighting, plain background, head proportions, expression, and KB limits.
            </span>
          </div>

          {sourceDims?.hasAlpha && outputMime === "image/jpeg" && (
            <div
              role="note"
              className="flex items-start gap-2 rounded-md border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-3 py-2 text-xs text-[var(--status-warning-ink)]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Transparent areas fill with solid white when exporting as JPG.</span>
            </div>
          )}

          {sourceUrl && sourceDims && (
            <ImageCropperCanvas
              imageUrl={sourceUrl}
              naturalWidth={sourceDims.width}
              naturalHeight={sourceDims.height}
              aspectPreset="free"
              customAspectRatio={effectiveAspectRatio}
              cropRect={cropRect}
              disabled={disabled}
              onChangeCrop={setCropRect}
            />
          )}
        </div>
      )}
      renderResultSummary={({ outcome }) => {
        const artifact = outcome.artifacts[0];
        if (!artifact) return null;
        return (
          <div className="flex items-center gap-4 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={artifact.downloadUrl}
              alt="Cropped ID photo preview"
              className="h-20 w-20 rounded border border-[var(--border-subtle)] bg-white object-contain"
            />
            <div className="text-xs text-[var(--ink-secondary)]">
              <p className="font-semibold text-[var(--ink-primary)]">ID Photo Export Ready</p>
              <p className="font-mono text-[var(--ink-muted)]">{artifact.summaryLabel}</p>
              <p className="mt-1 text-[11px] text-[var(--ink-muted)]">
                Need a strict file size like 50 KB or 240 KB? Open Compress Image to KB next.
              </p>
            </div>
          </div>
        );
      }}
      overviewParagraph="Passport Photo Resizer combines interactive crop framing with physical millimeter/inch-to-pixel calculations so you can resize portrait photos for US (2 × 2 in), UK (35 × 45 mm), Canada (50 × 70 mm), Schengen (35 × 45 mm), or custom ID sizes locally in your browser without server uploads or AI edits."
      supportedFormats={{
        inputs: "One JPG, PNG, or WebP portrait photo",
        outputs: "Cropped and resized JPG, PNG, or WebP image",
      }}
      limitations={[
        "Does not guarantee official acceptance by any passport agency or visa office—you are responsible for plain background, lighting, head sizing, and expression rules.",
        "Does not alter backgrounds or apply AI face retouching (many authorities strictly prohibit digital background replacement).",
        "Physical print sizing assumes printing at the selected DPI without printer 'Fit to Page' scaling.",
      ]}
      instructions={[
        "Upload your portrait photo from your phone or computer.",
        "Pick a country preset and DPI (or type custom pixel dimensions) and drag the crop box to center your framing.",
        "Click Crop & Export ID Photo to preview and download locally.",
      ]}
      faqs={[
        {
          question: "What is the difference between pixel dimensions, physical size, and DPI?",
          answer:
            "Physical size (such as 2 × 2 inches or 35 × 45 mm) describes printed paper size. DPI (dots per inch) multiplies physical inches into pixels—so 2 × 2 inches printed at 300 DPI equals 600 × 600 px. Digital upload portals check pixel dimensions and KB size rather than DPI tags.",
        },
        {
          question: "Does this tool guarantee my photo will pass US, UK, or Canadian passport checks?",
          answer:
            "No. Presets help frame the aspect ratio and pixels cleanly, but official acceptance also depends on shadows, plain background color, neutral expression, eye height, and recency rules.",
        },
        {
          question: "Why doesn't FilesDad remove or whiten photo backgrounds automatically?",
          answer:
            "Passport agencies in the US, UK, and Canada routinely reject digitally altered or AI-cutout backgrounds. Shooting against a natural plain wall keeps your photo authentic.",
        },
      ]}
      relatedTools={[
        { name: "Compress Image to KB", href: "/compress-image-to-kb/", description: "Shrink your cropped ID photo under 50 KB or 240 KB." },
        { name: "Image Metadata & EXIF", href: "/image-metadata/", description: "Strip EXIF camera/location tags before uploading." },
        { name: "Crop Image", href: "/crop-image/", description: "General-purpose cropping with Free, 1:1, 4:3, and 16:9." },
      ]}
    />
  );
}
