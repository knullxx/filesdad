"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { ImageCropperCanvas } from "@/components/image/ImageCropperCanvas";
import {
  ToolWorkspace,
  type ProcessContext,
  type ProcessOutcome,
  type SelectedWorkspaceFile,
} from "@/components/tools/ToolWorkspace";
import { inspectImageFile } from "@/lib/image/canvasEngine";
import { computeCenteredAspectCrop, mimeForKind } from "@/lib/image/math";
import { cropSingleImage } from "@/lib/image/operations";
import type { CropAspectPreset, CropRect, ImageFormatKind, ResizeFormatChoice } from "@/lib/image/types";

const ASPECT_OPTIONS: readonly { readonly id: CropAspectPreset; readonly label: string }[] = [
  { id: "free", label: "Free" },
  { id: "1:1", label: "1:1" },
  { id: "4:3", label: "4:3" },
  { id: "16:9", label: "16:9" },
];

export function CropImageClient() {
  const previewUrlRef = useRef<string | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [sourceDims, setSourceDims] = useState<{ width: number; height: number; hasAlpha: boolean } | null>(
    null,
  );
  const [aspectPreset, setAspectPreset] = useState<CropAspectPreset>("free");
  const [cropRect, setCropRect] = useState<CropRect>({ x: 0, y: 0, width: 100, height: 100 });
  const [formatChoice, setFormatChoice] = useState<ResizeFormatChoice>("match");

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
        setCropRect(computeCenteredAspectCrop(meta.width, meta.height, aspectPreset));
      });
    },
    [aspectPreset, revokePreview],
  );

  const handleAspectSelect = (nextAspect: CropAspectPreset) => {
    setAspectPreset(nextAspect);
    if (sourceDims) {
      setCropRect(computeCenteredAspectCrop(sourceDims.width, sourceDims.height, nextAspect));
    }
  };

  const handleProcess = useCallback(
    async ({ files, signal, onProgress, registerUrl }: ProcessContext): Promise<ProcessOutcome> => {
      const target = files[0]!;
      const kind = target.detectedKind as ImageFormatKind;
      const resolvedDims =
        sourceDims ??
        (await (async () => {
          const m = await inspectImageFile(target.file, target.file.name);
          return { width: m.width, height: m.height, hasAlpha: m.hasTransparency };
        })());

      const outputMime =
        formatChoice === "match"
          ? mimeForKind(kind)
          : formatChoice === "png"
            ? "image/png"
            : formatChoice === "webp"
              ? "image/webp"
              : "image/jpeg";

      const result = await cropSingleImage(
        { file: target.file, name: target.file.name, kind },
        {
          cropRect,
          sourceWidth: resolvedDims.width,
          sourceHeight: resolvedDims.height,
          outputMime,
          signal,
          onProgress,
        },
      );

      const downloadUrl = registerUrl(result.blob);
      const dimsLabel = `${result.width} × ${result.height} px`;

      return {
        artifacts: [
          {
            id: `crop-${Date.now()}`,
            filename: result.filename,
            blob: result.blob,
            downloadUrl,
            summaryLabel: dimsLabel,
          },
        ],
        notice: result.flattenedTransparency
          ? "Cropped cleanly (transparent background filled with white for JPG)."
          : `Cropped image cleanly to ${dimsLabel}.`,
      };
    },
    [cropRect, formatChoice, sourceDims],
  );

  return (
    <ToolWorkspace
      title="Crop Image"
      description="Select custom or aspect-locked crop regions interactively with touch support and download without leaving your browser."
      acceptAttribute=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
      allowedKinds={["jpg", "png", "webp"]}
      multiple={false}
      enableImagePreviews={false}
      actionLabel="Crop Image"
      onFilesChanged={handleFilesChanged}
      renderFileMeta={() =>
        sourceDims ? (
          <span className="font-mono tabular-nums">
            Source: {sourceDims.width} × {sourceDims.height} px · Selection: {cropRect.width} ×{" "}
            {cropRect.height} px
          </span>
        ) : null
      }
      renderSettings={({ disabled }) => (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Aspect ratio presets">
              {ASPECT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={disabled}
                  aria-pressed={aspectPreset === opt.id}
                  onClick={() => handleAspectSelect(opt.id)}
                  className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    aspectPreset === opt.id
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="crop-output-format" className="text-xs font-semibold text-[var(--ink-muted)]">
                Format:
              </label>
              <select
                id="crop-output-format"
                disabled={disabled}
                value={formatChoice}
                onChange={(e) => setFormatChoice(e.target.value as ResizeFormatChoice)}
                className="rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
              >
                <option value="match">Match original</option>
                <option value="png">PNG (keeps alpha)</option>
                <option value="webp">WebP (keeps alpha)</option>
                <option value="jpg">JPG (white bg)</option>
              </select>
            </div>
          </div>

          {sourceDims?.hasAlpha && formatChoice === "jpg" && (
            <div
              role="note"
              className="flex items-start gap-2 rounded-md border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-3 py-2 text-xs text-[var(--status-warning-ink)]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Transparent background will fill white when saving as JPG.</span>
            </div>
          )}

          {sourceUrl && sourceDims && (
            <ImageCropperCanvas
              imageUrl={sourceUrl}
              naturalWidth={sourceDims.width}
              naturalHeight={sourceDims.height}
              aspectPreset={aspectPreset}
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
              alt="Cropped result preview"
              className="h-16 w-16 rounded border border-[var(--border-subtle)] bg-white object-contain"
            />
            <div className="text-xs text-[var(--ink-secondary)]">
              <p className="font-semibold text-[var(--ink-primary)]">Cropped Preview Ready</p>
              <p className="font-mono text-[var(--ink-muted)]">{artifact.summaryLabel}</p>
            </div>
          </div>
        );
      }}
      onProcess={handleProcess}
      overviewParagraph="Crop Image provides an interactive drag-and-resize frame with rule-of-thirds guides, touch pointer capture for phones, exact pixel coordinate boxes, and quick Free, 1:1, 4:3, and 16:9 aspect presets."
      supportedFormats={{
        inputs: "One JPG, PNG, or WebP image",
        outputs: "Cropped image in original format, PNG, WebP, or JPG",
      }}
      limitations={[
        "Processes one image at a time so crop geometry aligns precisely to your selected frame.",
      ]}
      instructions={[
        "Upload a JPG, PNG, or WebP image.",
        "Pick an aspect preset (Free, 1:1, 4:3, 16:9) and drag the selection frame or enter exact pixel coordinates.",
        "Click Crop Image to preview and download your cropped result.",
      ]}
      faqs={[
        {
          question: "Does cropping work on mobile touchscreens?",
          answer:
            "Yes. Dragging inside the selection box or using the corner handle uses pointer events with touch scrolling locked inside the crop stage.",
        },
        {
          question: "Does cropping remove PNG transparency?",
          answer:
            "No—as long as the output format stays on Match original, PNG, or WebP, alpha transparency is preserved.",
        },
        {
          question: "When should I pick 1:1, 4:3, 16:9, or Free crop?",
          answer:
            "Choose 1:1 for square profile icons and product grids, 4:3 for classic print and tablet screens, 16:9 for YouTube thumbnails and slides, and Free crop when trimming arbitrary document margins.",
        },
      ]}
      relatedTools={[
        { name: "Resize Image", href: "/resize-image/", description: "Scale your cropped image to target pixels." },
        { name: "Flip & Rotate", href: "/flip-rotate-image/", description: "Rotate or mirror before or after cropping." },
        { name: "Compress Image", href: "/compress-image/", description: "Shrink final image size." },
      ]}
    />
  );
}
