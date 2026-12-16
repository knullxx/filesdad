"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FlipHorizontal2, FlipVertical2, RotateCcw, RotateCw } from "lucide-react";
import {
  ToolWorkspace,
  type ProcessContext,
  type ProcessOutcome,
  type SelectedWorkspaceFile,
} from "@/components/tools/ToolWorkspace";
import { inspectImageFile } from "@/lib/image/canvasEngine";
import { computeRotatedDimensions, normalizeRightAngleRotation } from "@/lib/image/math";
import { flipRotateImageBatch, packageProcessedImages, type ImageInputItem } from "@/lib/image/operations";
import type { ImageFormatKind, ImageInspectionResult, RightAngleRotation } from "@/lib/image/types";

export function FlipRotateImageClient() {
  const previewUrlRef = useRef<string | null>(null);
  const [firstPreviewUrl, setFirstPreviewUrl] = useState<string | null>(null);
  const [firstDims, setFirstDims] = useState<{ width: number; height: number } | null>(null);
  const [metadataById, setMetadataById] = useState<Record<string, ImageInspectionResult>>({});

  const [rotation, setRotation] = useState<RightAngleRotation>(0);
  const [flipHorizontal, setFlipHorizontal] = useState<boolean>(false);
  const [flipVertical, setFlipVertical] = useState<boolean>(false);

  const revokePreview = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setFirstPreviewUrl(null);
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  const validateExtra = useCallback(async (items: readonly SelectedWorkspaceFile[]) => {
    const updates: Record<string, ImageInspectionResult> = {};
    for (const item of items) {
      updates[item.id] = await inspectImageFile(item.file, item.file.name);
    }
    setMetadataById((prev) => ({ ...prev, ...updates }));
  }, []);

  const handleFilesChanged = useCallback(
    (files: readonly SelectedWorkspaceFile[]) => {
      revokePreview();
      if (files.length === 0) {
        setMetadataById({});
        setFirstDims(null);
        setRotation(0);
        setFlipHorizontal(false);
        setFlipVertical(false);
        return;
      }

      const first = files[0]!;
      const url = URL.createObjectURL(first.file);
      previewUrlRef.current = url;
      setFirstPreviewUrl(url);

      void inspectImageFile(first.file, first.file.name).then((meta) => {
        setFirstDims({ width: meta.width, height: meta.height });
      });
    },
    [revokePreview],
  );

  const handleProcess = useCallback(
    async ({ files, signal, onProgress, registerUrl }: ProcessContext): Promise<ProcessOutcome> => {
      const inputs: ImageInputItem[] = files.map((item) => ({
        file: item.file,
        name: item.file.name,
        kind: item.detectedKind as ImageFormatKind,
      }));

      const results = await flipRotateImageBatch(inputs, {
        transform: { rotation, flipHorizontal, flipVertical },
        signal,
        onProgress,
      });

      const packaged = await packageProcessedImages(results, "filesdad-transformed-images.zip");
      const downloadUrl = registerUrl(packaged.primaryBlob);

      const summaryLabel =
        results.length === 1
          ? `${results[0]!.width} × ${results[0]!.height} px`
          : `${results.length} images transformed`;

      return {
        artifacts: [
          {
            id: `flip-rotate-${Date.now()}`,
            filename: packaged.primaryFilename,
            blob: packaged.primaryBlob,
            downloadUrl,
            summaryLabel,
          },
        ],
        notice: `Transformed ${results.length} image${results.length === 1 ? "" : "s"} locally without uploading.`,
      };
    },
    [flipHorizontal, flipVertical, rotation],
  );

  const projectedDims = firstDims ? computeRotatedDimensions(firstDims.width, firstDims.height, rotation) : null;

  return (
    <ToolWorkspace
      title="Flip & Rotate Image"
      description="Rotate JPG, PNG, and WebP images left or right and flip horizontally or vertically with an instant live preview."
      acceptAttribute=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
      allowedKinds={["jpg", "png", "webp"]}
      multiple
      enableImagePreviews
      actionLabel="Save Transformed Image"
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
      renderSettings={({ disabled }) => (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={disabled}
              onClick={() => setRotation((r) => normalizeRightAngleRotation(r - 90))}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-hover)] disabled:opacity-40"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Rotate Left (-90°)
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => setRotation((r) => normalizeRightAngleRotation(r + 90))}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-hover)] disabled:opacity-40"
            >
              <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
              Rotate Right (+90°)
            </button>
            <button
              type="button"
              disabled={disabled}
              aria-pressed={flipHorizontal}
              onClick={() => setFlipHorizontal((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition-colors ${
                flipHorizontal
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
              }`}
            >
              <FlipHorizontal2 className="h-3.5 w-3.5" aria-hidden="true" />
              Flip Horizontal
            </button>
            <button
              type="button"
              disabled={disabled}
              aria-pressed={flipVertical}
              onClick={() => setFlipVertical((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition-colors ${
                flipVertical
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
              }`}
            >
              <FlipVertical2 className="h-3.5 w-3.5" aria-hidden="true" />
              Flip Vertical
            </button>
            <button
              type="button"
              disabled={disabled || (rotation === 0 && !flipHorizontal && !flipVertical)}
              onClick={() => {
                setRotation(0);
                setFlipHorizontal(false);
                setFlipVertical(false);
              }}
              className="rounded-md px-2.5 py-2 text-xs font-medium text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] disabled:opacity-40"
            >
              Reset Transform
            </button>
          </div>

          {firstPreviewUrl && (
            <div className="flex flex-col items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
              <div className="flex h-44 w-full items-center justify-center overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={firstPreviewUrl}
                  alt="Live orientation preview"
                  style={{
                    transform: `rotate(${rotation}deg) scaleX(${flipHorizontal ? -1 : 1}) scaleY(${flipVertical ? -1 : 1})`,
                  }}
                  className="max-h-40 max-w-full object-contain transition-transform duration-150 motion-reduce:transition-none"
                />
              </div>
              <p className="font-mono text-[11px] text-[var(--ink-muted)] tabular-nums">
                Preview: {rotation}° · Flip H: {flipHorizontal ? "Yes" : "No"} · Flip V:{" "}
                {flipVertical ? "Yes" : "No"}
                {projectedDims ? ` · Output: ${projectedDims.width} × ${projectedDims.height} px` : ""}
              </p>
            </div>
          )}
        </div>
      )}
      onProcess={handleProcess}
      overviewParagraph="Flip & Rotate Image turns sideways smartphone photos 90° or 180° and mirrors selfies or scanned graphics horizontally or vertically on a browser canvas with instant preview before saving."
      supportedFormats={{
        inputs: "One or more JPG, PNG, or WebP images",
        outputs: "Rotated/flipped image(s) preserving PNG and WebP transparency",
      }}
      limitations={[
        "Rotating or flipping JPG images re-encodes them at high quality (92%) because browser Canvas operates on decoded pixels rather than lossless DCT block swapping.",
      ]}
      instructions={[
        "Upload one or more JPG, PNG, or WebP images.",
        "Use Rotate Left (-90°), Rotate Right (+90°), Flip Horizontal, or Flip Vertical while watching the live preview.",
        "Click Save Transformed Image to process locally and download.",
      ]}
      faqs={[
        {
          question: "Are rotated dimensions swapped automatically?",
          answer:
            "Yes. Rotating a portrait photo by 90° or 270° swaps its width and height cleanly without cropping or letterboxing.",
        },
        {
          question: "Will transparent PNGs stay transparent?",
          answer:
            "Yes. PNG and WebP files preserve alpha transparency through rotation and mirroring.",
        },
        {
          question: "Can I fix sideways iPhone photos or reversed webcam selfies?",
          answer:
            "Yes. Upload one or several JPG, PNG, or WebP photos, turn them 90° left or right or mirror horizontally, verify alignment in the live preview, and save cleanly.",
        },
      ]}
      relatedTools={[
        { name: "Crop Image", href: "/crop-image/", description: "Trim edges after fixing orientation." },
        { name: "Resize Image", href: "/resize-image/", description: "Scale transformed images to exact pixels." },
        { name: "Rotate PDF", href: "/rotate-pdf/", description: "Rotate pages inside PDF documents." },
      ]}
    />
  );
}
