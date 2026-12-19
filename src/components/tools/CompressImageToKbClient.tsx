"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import {
  ToolWorkspace,
  type ProcessContext,
  type ProcessOutcome,
  type SelectedWorkspaceFile,
} from "@/components/tools/ToolWorkspace";
import { formatBytes } from "@/lib/files/formatBytes";
import { inspectImageFile } from "@/lib/image/canvasEngine";
import { compressImageToTargetBytes, type TargetSizeOutcome } from "@/lib/image/targetSize";
import type { ImageFormatKind, ImageInspectionResult } from "@/lib/image/types";

const TARGET_PRESETS_KB = [20, 50, 100, 500] as const;

export function CompressImageToKbClient() {
  const sourcePreviewRef = useRef<string | null>(null);
  const [sourcePreviewUrl, setSourcePreviewUrl] = useState<string | null>(null);
  const [inspection, setInspection] = useState<ImageInspectionResult | null>(null);
  const [targetKb, setTargetKb] = useState<number>(100);
  const [outputFormat, setOutputFormat] = useState<"jpg" | "webp">("jpg");
  const [allowDownscale, setAllowDownscale] = useState<boolean>(true);
  const [maxWidthInput, setMaxWidthInput] = useState<string>("");
  const [resultInfo, setResultInfo] = useState<TargetSizeOutcome | null>(null);

  const revokeSourcePreview = useCallback(() => {
    if (sourcePreviewRef.current) {
      URL.revokeObjectURL(sourcePreviewRef.current);
      sourcePreviewRef.current = null;
    }
    setSourcePreviewUrl(null);
  }, []);

  useEffect(() => {
    return () => {
      if (sourcePreviewRef.current) {
        URL.revokeObjectURL(sourcePreviewRef.current);
      }
    };
  }, []);

  const validateExtra = useCallback(async (items: readonly SelectedWorkspaceFile[]) => {
    const first = items[0];
    if (!first) return;
    const meta = await inspectImageFile(first.file, first.file.name);
    setInspection(meta);
  }, []);

  const handleFilesChanged = useCallback(
    (files: readonly SelectedWorkspaceFile[]) => {
      revokeSourcePreview();
      setResultInfo(null);
      if (files.length === 0) {
        setInspection(null);
        return;
      }
      const preview = URL.createObjectURL(files[0]!.file);
      sourcePreviewRef.current = preview;
      setSourcePreviewUrl(preview);
    },
    [revokeSourcePreview],
  );

  const handleProcess = useCallback(
    async ({ files, signal, onProgress, registerUrl }: ProcessContext): Promise<ProcessOutcome> => {
      const target = files[0]!;
      const kind = target.detectedKind as ImageFormatKind;
      const meta = inspection ?? (await inspectImageFile(target.file, target.file.name));
      const safeTargetKb = Math.max(5, Math.min(10240, Math.round(targetKb)));
      const parsedMaxW = Number(maxWidthInput);
      const maxWidth =
        Number.isFinite(parsedMaxW) && parsedMaxW >= 64 ? Math.round(parsedMaxW) : undefined;

      const outcome = await compressImageToTargetBytes({
        file: target.file,
        filename: target.file.name,
        sourceKind: kind,
        sourceWidth: meta.width,
        sourceHeight: meta.height,
        targetBytes: safeTargetKb * 1024,
        outputMime: outputFormat === "webp" ? "image/webp" : "image/jpeg",
        allowDownscale,
        maxWidth,
        signal,
        onProgress,
      });

      setResultInfo(outcome);
      const downloadUrl = registerUrl(outcome.blob);
      const sizeKb = (outcome.outputBytes / 1024).toFixed(1);

      return {
        artifacts: [
          {
            id: `target-kb-${Date.now()}`,
            filename: outcome.filename,
            blob: outcome.blob,
            downloadUrl,
            summaryLabel: `${outcome.width} × ${outcome.height} px · ${sizeKb} KB`,
          },
        ],
        notice: outcome.summaryNote,
      };
    },
    [allowDownscale, inspection, maxWidthInput, outputFormat, targetKb],
  );

  return (
    <ToolWorkspace
      title="Compress Image to KB"
      description="Iteratively compress JPG, PNG, or WebP photos toward exact target file sizes like 20 KB, 50 KB, 100 KB, or 500 KB locally in your browser."
      acceptAttribute=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
      allowedKinds={["jpg", "png", "webp"]}
      multiple={false}
      enableImagePreviews
      actionLabel="Compress to Target KB"
      validateExtraOnUpload={validateExtra}
      onFilesChanged={handleFilesChanged}
      onProcess={handleProcess}
      renderFileMeta={() =>
        inspection ? (
          <span className="font-mono tabular-nums">
            {inspection.width} × {inspection.height} px
            {inspection.hasTransparency ? " · Alpha transparent" : ""}
          </span>
        ) : null
      }
      renderSettings={({ disabled }) => (
        <div className="space-y-4">
          <div>
            <span className="block text-xs font-semibold text-[var(--ink-secondary)]">
              Quick target presets (1 KB = 1,024 bytes)
            </span>
            <div className="mt-2 flex flex-wrap gap-2">
              {TARGET_PRESETS_KB.map((kb) => (
                <button
                  key={kb}
                  type="button"
                  disabled={disabled}
                  onClick={() => setTargetKb(kb)}
                  className={`rounded-md border px-3 py-1.5 font-mono text-xs font-semibold transition-colors ${
                    targetKb === kb
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
                  }`}
                >
                  {kb} KB
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="target-kb-input"
                className="block text-xs font-semibold text-[var(--ink-secondary)]"
              >
                Custom target size (KB)
              </label>
              <input
                id="target-kb-input"
                type="number"
                min={5}
                max={10240}
                disabled={disabled}
                value={targetKb}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (Number.isFinite(val)) setTargetKb(Math.max(1, Math.round(val)));
                }}
                className="mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="target-kb-format"
                className="block text-xs font-semibold text-[var(--ink-secondary)]"
              >
                Output format
              </label>
              <select
                id="target-kb-format"
                disabled={disabled}
                value={outputFormat}
                onChange={(e) => setOutputFormat(e.target.value as "jpg" | "webp")}
                className="mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
              >
                <option value="jpg">JPG (best form compatibility)</option>
                <option value="webp">WebP (smaller + keeps transparency)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="target-kb-max-width"
                className="block text-xs font-semibold text-[var(--ink-secondary)]"
              >
                Max width px (optional)
              </label>
              <input
                id="target-kb-max-width"
                type="number"
                min={64}
                max={8000}
                placeholder="Original width"
                disabled={disabled}
                value={maxWidthInput}
                onChange={(e) => setMaxWidthInput(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
          </div>

          <label className="flex items-start gap-2.5 text-xs text-[var(--ink-secondary)]">
            <input
              type="checkbox"
              disabled={disabled}
              checked={allowDownscale}
              onChange={(e) => setAllowDownscale(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--accent)]"
            />
            <span>
              Allow progressive dimension scaling if lowest quality at original size still exceeds{" "}
              <strong className="font-mono">{targetKb} KB</strong> (prevents failing on huge 4K
              camera photos).
            </span>
          </label>

          {inspection?.hasTransparency && outputFormat === "jpg" && (
            <div
              role="note"
              className="flex items-start gap-2 rounded-md border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-3 py-2 text-xs text-[var(--status-warning-ink)]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Transparent regions detected. JPG fills transparency with white; switch output format
                to WebP to preserve transparent edges.
              </span>
            </div>
          )}
        </div>
      )}
      renderResultSummary={({ outcome }) => {
        const artifact = outcome.artifacts[0];
        if (!resultInfo || !artifact) return null;
        return (
          <div className="space-y-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  resultInfo.achievedTarget
                    ? "border border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success-ink)]"
                    : "border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning-ink)]"
                }`}
              >
                {resultInfo.achievedTarget ? (
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {resultInfo.achievedTarget
                  ? `Under ${Math.round(resultInfo.targetBytes / 1024)} KB Target`
                  : `Target Not Reached (${(resultInfo.outputBytes / 1024).toFixed(1)} KB closest)`}
              </span>
              <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                Quality: {Math.round(resultInfo.finalQuality * 100)}% · {resultInfo.attempts} pass(es)
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 font-mono text-xs tabular-nums">
              <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-2.5">
                <span className="block font-sans text-[11px] text-[var(--ink-muted)]">Original</span>
                <strong className="text-[var(--ink-primary)]">
                  {formatBytes(resultInfo.originalBytes)}
                </strong>
                <span className="block text-[11px] text-[var(--ink-muted)]">
                  {resultInfo.originalWidth} × {resultInfo.originalHeight}
                </span>
              </div>
              <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-2.5">
                <span className="block font-sans text-[11px] text-[var(--ink-muted)]">Target</span>
                <strong className="text-[var(--ink-primary)]">
                  {formatBytes(resultInfo.targetBytes)}
                </strong>
                <span className="block text-[11px] text-[var(--ink-muted)]">Ceiling</span>
              </div>
              <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-2.5">
                <span className="block font-sans text-[11px] text-[var(--ink-muted)]">Result</span>
                <strong className="text-[var(--ink-primary)]">
                  {formatBytes(resultInfo.outputBytes)}
                </strong>
                <span className="block text-[11px] text-[var(--ink-muted)]">
                  {resultInfo.width} × {resultInfo.height}
                </span>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {sourcePreviewUrl && (
                <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-2.5">
                  <p className="mb-1.5 text-[11px] font-medium text-[var(--ink-muted)]">
                    Before ({formatBytes(resultInfo.originalBytes)})
                  </p>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={sourcePreviewUrl}
                    alt="Original image preview"
                    className="h-32 w-full rounded bg-white object-contain"
                  />
                </div>
              )}
              <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-2.5">
                <p className="mb-1.5 text-[11px] font-medium text-[var(--ink-muted)]">
                  After ({formatBytes(resultInfo.outputBytes)})
                </p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={artifact.downloadUrl}
                  alt="Compressed result preview"
                  className="h-32 w-full rounded bg-white object-contain"
                />
              </div>
            </div>
          </div>
        );
      }}
      overviewParagraph="Compress Image to KB binary-searches lossy JPG or WebP quality—and optionally steps down oversized camera dimensions—until your image fits below a concrete KB cap such as 20 KB, 50 KB, 100 KB, or 500 KB. If an exact ceiling cannot be met without unreadable artifacts, FilesDad honestly displays the closest achievable file size."
      supportedFormats={{
        inputs: "JPG / JPEG, PNG, and WebP images",
        outputs: "Compressed JPG or WebP matched against your KB ceiling",
      }}
      limitations={[
        "Browser Canvas PNG is strictly lossless and ignores quality levels, so exact KB targeting outputs JPG or WebP.",
        "Very high-resolution images with strict 20 KB caps require dimension downscaling or may hit a structural minimum floor.",
        "Operating systems report decimal KB (1,000 bytes) vs binary KiB (1,024 bytes) differently; leave a small buffer when portals enforce hard caps.",
      ]}
      instructions={[
        "Upload a JPG, PNG, or WebP photo.",
        "Pick a preset (20 KB, 50 KB, 100 KB, 500 KB) or enter a custom KB size and output format.",
        "Click Compress to Target KB, inspect the before/after visual preview and exact byte size, then download.",
      ]}
      faqs={[
        {
          question: "How do I compress a passport photo or signature under 50 KB or 100 KB?",
          answer:
            "Select the 50 KB or 100 KB preset, keep JPG selected for government or exam portals, and leave progressive scaling enabled if your phone photo starts at 3–5 MB.",
        },
        {
          question: "What happens if the image cannot reach my exact KB limit?",
          answer:
            "FilesDad never fakes file sizes. If minimum acceptable quality and scaling still exceed your limit, the result clearly marks 'Target Not Reached' and shows the smallest achievable file so you can decide whether to adjust dimensions or pick a higher cap.",
        },
        {
          question: "Why isn't PNG available as a target-KB output format?",
          answer:
            "Standard browser Canvas encodes PNG losslessly without a quality slider. Converting transparent PNGs to WebP keeps alpha transparency intact while allowing precise KB compression.",
        },
      ]}
      relatedTools={[
        { name: "Passport Photo Resizer", href: "/passport-photo-resizer/", description: "Crop ID photos before compressing to portal limits." },
        { name: "Compress Image", href: "/compress-image/", description: "Batch-compress multiple images with a manual quality slider." },
        { name: "Image Metadata & EXIF", href: "/image-metadata/", description: "Inspect and remove camera/GPS metadata locally." },
      ]}
    />
  );
}
