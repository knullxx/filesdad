"use client";

import { useCallback, useState } from "react";
import { AlertTriangle, CheckCircle2, Info, ShieldCheck } from "lucide-react";
import {
  ToolWorkspace,
  type ProcessContext,
  type ProcessOutcome,
  type SelectedWorkspaceFile,
} from "@/components/tools/ToolWorkspace";
import { formatBytes } from "@/lib/files/formatBytes";
import { readBlobBytes } from "@/lib/files/readFileBytes";
import { buildOutputFilename } from "@/lib/files/sanitizeFilename";
import { inspectImageFile, renderImageOnCanvas } from "@/lib/image/canvasEngine";
import { parseImageMetadataFromBytes, type ParsedImageMetadata } from "@/lib/image/exif";
import { extensionForMime, mimeForKind } from "@/lib/image/math";
import type { ImageFormatKind, ImageInspectionResult, ResizeFormatChoice } from "@/lib/image/types";

interface InspectedImageInfo {
  readonly file: File;
  readonly inspection: ImageInspectionResult;
  readonly parsed: ParsedImageMetadata;
}

export function ImageMetadataClient() {
  const [inspected, setInspected] = useState<InspectedImageInfo | null>(null);
  const [formatChoice, setFormatChoice] = useState<ResizeFormatChoice>("match");
  const [jpegQuality, setJpegQuality] = useState<number>(0.92);
  const [verifiedClean, setVerifiedClean] = useState<boolean | null>(null);

  const validateExtra = useCallback(async (items: readonly SelectedWorkspaceFile[]) => {
    const item = items[0];
    if (!item) return;
    const kind = item.detectedKind as ImageFormatKind;
    const [inspection, bytes] = await Promise.all([
      inspectImageFile(item.file, item.file.name),
      readBlobBytes(item.file),
    ]);
    const parsed = parseImageMetadataFromBytes(bytes, kind);
    setInspected({ file: item.file, inspection, parsed });
    setVerifiedClean(null);
  }, []);

  const handleFilesChanged = useCallback((files: readonly SelectedWorkspaceFile[]) => {
    setVerifiedClean(null);
    if (files.length === 0) {
      setInspected(null);
    }
  }, []);

  const handleProcess = useCallback(
    async ({ files, signal, onProgress, registerUrl }: ProcessContext): Promise<ProcessOutcome> => {
      const target = files[0]!;
      const kind = target.detectedKind as ImageFormatKind;
      onProgress(20, "Decoding image pixels onto clean canvas...");

      const outputMime =
        formatChoice === "match"
          ? mimeForKind(kind)
          : formatChoice === "png"
            ? "image/png"
            : formatChoice === "webp"
              ? "image/webp"
              : "image/jpeg";

      const rendered = await renderImageOnCanvas({
        file: target.file,
        filename: target.file.name,
        outputMime,
        quality: outputMime === "image/png" ? undefined : jpegQuality,
        signal,
      });

      onProgress(75, "Verifying stripped output bytes...");
      const outBytes = new Uint8Array(await rendered.blob.arrayBuffer());
      const outKind = extensionForMime(outputMime) as ImageFormatKind;
      const postCheck = parseImageMetadataFromBytes(outBytes, outKind);
      setVerifiedClean(!postCheck.hasExif && !postCheck.hasGps && !postCheck.hasXmpOrIptc);

      onProgress(100, "Done");
      const filename = buildOutputFilename(target.file.name, "clean-no-exif", extensionForMime(outputMime));
      const downloadUrl = registerUrl(rendered.blob);

      return {
        artifacts: [
          {
            id: `clean-exif-${Date.now()}`,
            filename,
            blob: rendered.blob,
            downloadUrl,
            summaryLabel: `${rendered.width} × ${rendered.height} px · EXIF stripped`,
          },
        ],
        notice: rendered.flattenedTransparency
          ? "Exported metadata-free JPG cleanly (transparent regions filled with white)."
          : "Exported a fresh metadata-free image cleanly from browser canvas.",
      };
    },
    [formatChoice, jpegQuality],
  );

  return (
    <ToolWorkspace
      title="Image Metadata & EXIF"
      description="Inspect image dimensions, format, embedded EXIF camera tags, and GPS coordinates locally, then export a clean metadata-free copy."
      acceptAttribute=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
      allowedKinds={["jpg", "png", "webp"]}
      multiple={false}
      enableImagePreviews
      actionLabel="Remove EXIF & Export Clean Image"
      resultHeading="Metadata-free image ready"
      validateExtraOnUpload={validateExtra}
      onFilesChanged={handleFilesChanged}
      onProcess={handleProcess}
      renderFileMeta={() =>
        inspected ? (
          <span className="font-mono tabular-nums">
            {inspected.inspection.width} × {inspected.inspection.height} px ·{" "}
            {inspected.parsed.format.toUpperCase()}
            {inspected.inspection.hasTransparency ? " · Alpha" : ""}
          </span>
        ) : null
      }
      renderSettings={({ disabled }) =>
        inspected ? (
          <div className="space-y-4">
            {/* Inspected Metadata Summary */}
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                  Detected File &amp; Metadata Summary
                </h3>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    inspected.parsed.hasGps
                      ? "border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning-ink)]"
                      : inspected.parsed.tags.length > 0
                        ? "border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]"
                        : "border border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success-ink)]"
                  }`}
                >
                  {inspected.parsed.hasGps
                    ? "GPS + EXIF detected"
                    : inspected.parsed.tags.length > 0
                      ? `${inspected.parsed.tags.length} metadata tag(s) found`
                      : "No EXIF / GPS blocks detected"}
                </span>
              </div>

              <div className="mt-3 grid gap-2.5 font-mono text-xs sm:grid-cols-4">
                <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-2.5">
                  <span className="block font-sans text-[11px] text-[var(--ink-muted)]">Dimensions</span>
                  <strong className="text-[var(--ink-primary)]">
                    {inspected.inspection.width} × {inspected.inspection.height} px
                  </strong>
                </div>
                <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-2.5">
                  <span className="block font-sans text-[11px] text-[var(--ink-muted)]">Format</span>
                  <strong className="text-[var(--ink-primary)]">
                    {inspected.parsed.format.toUpperCase()}
                  </strong>
                </div>
                <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-2.5">
                  <span className="block font-sans text-[11px] text-[var(--ink-muted)]">File Size</span>
                  <strong className="text-[var(--ink-primary)]">
                    {formatBytes(inspected.file.size)}
                  </strong>
                </div>
                <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-2.5">
                  <span className="block font-sans text-[11px] text-[var(--ink-muted)]">EXIF / ICC</span>
                  <strong className="text-[var(--ink-primary)]">
                    {inspected.parsed.hasExif ? "EXIF Yes" : "EXIF None"}
                    {inspected.parsed.hasIccProfile ? " · ICC" : ""}
                  </strong>
                </div>
              </div>

              {inspected.parsed.tags.length > 0 ? (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--ink-muted)] uppercase">
                        <th className="py-1.5 pr-3">Group</th>
                        <th className="py-1.5 pr-3">Tag</th>
                        <th className="py-1.5">Value</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)] text-[var(--ink-secondary)]">
                      {inspected.parsed.tags.map((entry, idx) => (
                        <tr key={`${entry.tag}-${idx}`}>
                          <td className="py-1.5 pr-3 text-[11px] text-[var(--ink-muted)]">
                            {entry.group}
                          </td>
                          <td className="py-1.5 pr-3 font-medium text-[var(--ink-primary)]">
                            {entry.tag}
                          </td>
                          <td className="py-1.5 font-mono">{entry.value}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="mt-3 flex items-start gap-2 text-xs text-[var(--ink-muted)]">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                  <span>
                    {inspected.parsed.summaryNote} You can still re-export a clean canvas copy
                    below to strip any non-standard container bytes.
                  </span>
                </p>
              )}
            </div>

            {/* Export Options */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="exif-output-format"
                  className="block text-xs font-semibold text-[var(--ink-secondary)]"
                >
                  Cleaned export format
                </label>
                <select
                  id="exif-output-format"
                  disabled={disabled}
                  value={formatChoice}
                  onChange={(e) => setFormatChoice(e.target.value as ResizeFormatChoice)}
                  className="mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
                >
                  <option value="match">Keep original format</option>
                  <option value="jpg">JPG (recommended for photos)</option>
                  <option value="png">PNG (lossless, keeps transparency)</option>
                  <option value="webp">WebP (compact, keeps transparency)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="exif-output-quality"
                  className="block text-xs font-semibold text-[var(--ink-secondary)]"
                >
                  Re-encode quality ({Math.round(jpegQuality * 100)}%, JPG/WebP only)
                </label>
                <input
                  id="exif-output-quality"
                  type="range"
                  min={0.7}
                  max={0.98}
                  step={0.02}
                  disabled={disabled}
                  value={jpegQuality}
                  onChange={(e) => setJpegQuality(Number(e.target.value))}
                  className="mt-2.5 w-full accent-[var(--accent)]"
                />
              </div>
            </div>

            {inspected.inspection.hasTransparency && formatChoice === "jpg" && (
              <div
                role="note"
                className="flex items-start gap-2 rounded-md border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-3 py-2 text-xs text-[var(--status-warning-ink)]"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Transparent pixels detected. Exporting as JPG fills transparency with solid white.
                  Keep original PNG or choose WebP to preserve alpha.
                </span>
              </div>
            )}

            <p className="text-[11px] leading-relaxed text-[var(--ink-muted)]">
              Note: Metadata availability depends on what the source camera or app wrote, and
              browser Canvas re-encoding removes EXIF/GPS/XMP tags while also normalizing color
              handling according to your browser&apos;s decoder.
            </p>
          </div>
        ) : null
      }
      renderResultSummary={({ outcome }) => {
        const artifact = outcome.artifacts[0];
        if (!artifact) return null;
        return (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs">
            <div className="flex items-center gap-2 text-[var(--status-success-ink)]">
              {verifiedClean ? (
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>
                {verifiedClean
                  ? "Verified locally: 0 EXIF, GPS, or XMP blocks remain in exported file."
                  : "Clean image exported."}
              </span>
            </div>
            <span className="font-mono text-[var(--ink-muted)] tabular-nums">
              {inspected ? `${formatBytes(inspected.file.size)} → ` : ""}
              {formatBytes(artifact.blob.size)}
            </span>
          </div>
        );
      }}
      overviewParagraph="Image Metadata & EXIF inspects raw JPG, PNG, and WebP containers directly inside your browser to surface camera make/model, lens data, capture dates, PNG text chunks, and GPS coordinates. Re-encoding through a fresh browser Canvas strips embedded EXIF, GPS, and XMP headers before you share photos online."
      supportedFormats={{
        inputs: "JPG / JPEG, PNG, and WebP images",
        outputs: "Metadata-stripped JPG, PNG, or WebP image",
      }}
      limitations={[
        "Metadata availability depends on the source file—messaging apps (like WhatsApp or iMessage) often strip EXIF before you download a photo.",
        "Stripping EXIF via browser Canvas decodes and re-encodes pixel data, which may alter file size or apply your browser's EXIF-orientation normalization.",
        "Proprietary camera MakerNote sub-blocks and RAW formats (CR2, NEF, HEIC) are not supported.",
      ]}
      instructions={[
        "Upload a JPG, PNG, or WebP image to inspect its dimensions and embedded metadata tags.",
        "Review detected camera, date, text, or GPS location entries locally.",
        "Choose your output format and click Remove EXIF & Export Clean Image to download a stripped file.",
      ]}
      faqs={[
        {
          question: "Does FilesDad actually remove GPS coordinates from iPhone or Android photos?",
          answer:
            "Yes. When you export a cleaned copy, your image is drawn onto a fresh browser Canvas and encoded into a brand-new file container without copying APP1 EXIF, GPS IFD, IPTC, XMP, or PNG text chunks.",
        },
        {
          question: "Why did my image show 'No EXIF / GPS blocks detected'?",
          answer:
            "Many screenshots, graphics exports, and photos downloaded from social or messaging platforms already had their EXIF tags stripped before reaching your device.",
        },
        {
          question: "Are my private photos uploaded to read metadata?",
          answer:
            "No. Raw segment parsing and Canvas re-encoding happen strictly in browser memory with zero network uploads.",
        },
      ]}
      relatedTools={[
        { name: "Compress Image to KB", href: "/compress-image-to-kb/", description: "Hit exact KB limits after stripping metadata." },
        { name: "Passport Photo Resizer", href: "/passport-photo-resizer/", description: "Crop and size ID photos with country presets." },
        { name: "Resize Image", href: "/resize-image/", description: "Change exact pixel dimensions cleanly." },
      ]}
    />
  );
}
