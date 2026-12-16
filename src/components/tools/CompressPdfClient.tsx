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
import { readBlobBytes } from "@/lib/files/readFileBytes";
import { buildOutputFilename } from "@/lib/files/sanitizeFilename";
import { validatePdfUploadFiles } from "@/lib/pdf/errors";
import {
  compressPdfRaster,
  compressPdfStructural,
  type CompressMode,
  type RasterCompressionResult,
  type StructuralCompressionResult,
} from "@/lib/pdf/compressPdf";

type CompressionSummary = StructuralCompressionResult | RasterCompressionResult;

const FAQS = [
  {
    question: "Why does Compress PDF offer two separate modes?",
    answer:
      "PDFs mix vector text, fonts, and embedded images. Mode A (Structural) keeps text selectable and only optimizes supported PDF object streams and RGB/Grayscale JPEG images. Mode B (Raster) renders each page as a JPEG image for maximum shrinkage on scans, at the cost of removing selectable text.",
  },
  {
    question: "Can Mode A compress every PDF?",
    answer:
      "No. Text-only PDFs, already-compressed files, or PDFs using CMYK, ICCBased, Flate PNG, alpha SMask, or fax encodings cannot be meaningfully shrunk without rasterizing. When Mode A cannot reduce size meaningfully, the tool tells you honestly rather than silently switching to lossy mode.",
  },
  {
    question: "Why can't I guarantee an exact target KB size?",
    answer:
      "Output PDF size depends heavily on page count, embedded fonts, vector complexity, and scan density. Setting a fixed KB target for arbitrary PDFs is unreliable without unpredictable downscaling, so we show transparent before-and-after measurements instead.",
  },
] as const;

const RELATED_TOOLS = [
  {
    name: "PDF to JPG",
    href: "/pdf-to-jpg/",
    description: "Export individual PDF pages as JPG images.",
  },
  {
    name: "Split PDF",
    href: "/split-pdf/",
    description: "Remove unneeded pages to reduce document size losslessly.",
  },
  {
    name: "Merge PDF",
    href: "/merge-pdf/",
    description: "Combine multiple PDF documents in order.",
  },
] as const;

const RASTER_PRESETS = [
  { id: "compact", label: "72 DPI (1.0x) — Compact", scale: 1.0, dpiLabel: "72 DPI" },
  { id: "balanced", label: "108 DPI (1.5x) — Balanced", scale: 1.5, dpiLabel: "108 DPI" },
  { id: "clear", label: "144 DPI (2.0x) — Clearer", scale: 2.0, dpiLabel: "144 DPI" },
] as const;

export function CompressPdfClient() {
  const [mode, setMode] = useState<CompressMode>("structural");
  const [modeAConservativeEdge, setModeAConservativeEdge] = useState<number>(1600);
  const [modeAQuality, setModeAQuality] = useState<number>(0.72);
  const [rasterPresetId, setRasterPresetId] = useState<string>("balanced");
  const [rasterQuality, setRasterQuality] = useState<number>(0.65);
  const [rasterConfirmed, setRasterConfirmed] = useState<boolean>(false);
  const [lastSummary, setLastSummary] = useState<CompressionSummary | null>(null);

  const handleFilesChanged = useCallback((files: readonly SelectedWorkspaceFile[]) => {
    if (files.length === 0) {
      setLastSummary(null);
      setRasterConfirmed(false);
    }
  }, []);

  const handleModeSwitch = useCallback((nextMode: CompressMode) => {
    setMode(nextMode);
    setLastSummary(null);
    if (nextMode === "structural") {
      setRasterConfirmed(false);
    }
  }, []);

  const handleProcess = useCallback(
    async ({ files, signal, onProgress, registerUrl }: ProcessContext): Promise<ProcessOutcome> => {
      const entry = files[0];
      if (!entry) {
        throw new Error("Select a PDF file first.");
      }

      const bytes = await readBlobBytes(entry.file);

      if (mode === "structural") {
        const result = await compressPdfStructural(bytes, {
          filename: entry.file.name,
          imageQuality: modeAQuality,
          maxImageEdgePx: modeAConservativeEdge,
          signal,
          onProgress,
        });
        setLastSummary(result);

        const blob = new Blob([new Uint8Array(result.bytes)], { type: "application/pdf" });
        const downloadUrl = registerUrl(blob);

        return {
          artifacts: [
            {
              id: "compressed-mode-a",
              filename: buildOutputFilename(entry.file.name, "optimized", "pdf"),
              blob,
              downloadUrl,
              summaryLabel: result.meaningfulReduction
                ? `${result.reductionPercent}% smaller · Text preserved`
                : "No meaningful structural reduction",
            },
          ],
          notice: result.meaningfulReduction
            ? `Mode A reduced file size by ${result.reductionPercent}% (${formatBytes(result.originalBytes)} → ${formatBytes(result.outputBytes)}) while preserving selectable text.`
            : `No meaningful reduction achieved (${formatBytes(result.originalBytes)} → ${formatBytes(result.outputBytes)}). This PDF may contain mostly text, already compressed streams, or unsupported image encodings. You can switch to Mode B (Rasterize) if flattening pages is acceptable.`,
        };
      }

      if (!rasterConfirmed) {
        throw new Error(
          "Confirm the lossy rasterization warning before running Mode B compression.",
        );
      }

      const preset =
        RASTER_PRESETS.find((item) => item.id === rasterPresetId) ?? RASTER_PRESETS[1]!;

      const result = await compressPdfRaster(bytes, {
        filename: entry.file.name,
        renderScale: preset.scale,
        jpegQuality: rasterQuality,
        dpiLabel: preset.dpiLabel,
        signal,
        onProgress,
      });
      setLastSummary(result);

      const blob = new Blob([new Uint8Array(result.bytes)], { type: "application/pdf" });
      const downloadUrl = registerUrl(blob);

      return {
        artifacts: [
          {
            id: "compressed-mode-b",
            filename: buildOutputFilename(entry.file.name, "raster-compressed", "pdf"),
            blob,
            downloadUrl,
            summaryLabel: result.smallerThanOriginal
              ? `${result.reductionPercent}% smaller · Rasterized (${preset.dpiLabel})`
              : "Larger than original at selected settings",
          },
        ],
        notice: result.smallerThanOriginal
          ? `Mode B reduced file size by ${result.reductionPercent}% (${formatBytes(result.originalBytes)} → ${formatBytes(result.outputBytes)}). Pages are flattened into JPEG images.`
          : `Rasterizing at ${preset.dpiLabel} (${Math.round(rasterQuality * 100)}% quality) produced ${formatBytes(result.outputBytes)} vs. original ${formatBytes(result.originalBytes)}. Try lower DPI/quality or keep the original file.`,
      };
    },
    [mode, modeAConservativeEdge, modeAQuality, rasterConfirmed, rasterPresetId, rasterQuality],
  );

  return (
    <ToolWorkspace
      title="Compress PDF"
      description="Reduce PDF file size locally using structural optimization (preserves text) or sequential page rasterization (lossy)."
      acceptAttribute=".pdf,application/pdf"
      allowedKinds={["pdf"]}
      multiple={false}
      actionLabel={
        mode === "structural"
          ? "Run Structural Optimization (Mode A)"
          : "Compress via Rasterization (Mode B)"
      }
      actionDisabled={mode === "raster" && !rasterConfirmed}
      validateExtraOnUpload={validatePdfUploadFiles}
      onFilesChanged={handleFilesChanged}
      renderSettings={({ disabled }) => (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label
              className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3.5 text-sm transition-colors ${
                mode === "structural"
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]"
              }`}
            >
              <input
                type="radio"
                name="compress-mode"
                checked={mode === "structural"}
                disabled={disabled}
                onChange={() => handleModeSwitch("structural")}
                className="mt-1 accent-[var(--accent)]"
              />
              <span>
                <span className="flex flex-wrap items-center gap-1.5 font-semibold text-[var(--ink-primary)]">
                  Mode A: Structural (Experimental)
                </span>
                <span className="mt-0.5 block text-xs leading-relaxed text-[var(--ink-muted)]">
                  Preserves selectable text and structure. Safely optimizes PDF object streams and
                  standard RGB/Grayscale JPEG images only.
                </span>
              </span>
            </label>

            <label
              className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3.5 text-sm transition-colors ${
                mode === "raster"
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]"
              }`}
            >
              <input
                type="radio"
                name="compress-mode"
                checked={mode === "raster"}
                disabled={disabled}
                onChange={() => handleModeSwitch("raster")}
                className="mt-1 accent-[var(--accent)]"
              />
              <span>
                <span className="block font-semibold text-[var(--ink-primary)]">
                  Mode B: Rasterize Pages (Lossy)
                </span>
                <span className="mt-0.5 block text-xs leading-relaxed text-[var(--ink-muted)]">
                  Rebuilds pages as compressed JPEG images. Strong reduction for scans, but removes
                  selectable text and vector crispness.
                </span>
              </span>
            </label>
          </div>

          {mode === "structural" ? (
            <div className="space-y-3">
              <div className="flex items-start gap-2 rounded-md border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-2 text-xs text-[var(--ink-primary)]">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                <span>
                  Experimental browser optimization: text-only PDFs or documents with CMYK,
                  transparency masks, or Flate/CCITT/JBIG2 images may show little or no reduction.
                </span>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="mode-a-edge"
                    className="block text-xs font-semibold text-[var(--ink-secondary)]"
                  >
                    Max embedded JPEG dimension
                  </label>
                  <select
                    id="mode-a-edge"
                    disabled={disabled}
                    value={modeAConservativeEdge}
                    onChange={(e) => setModeAConservativeEdge(Number(e.target.value))}
                    className="mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)] focus:outline-none"
                  >
                    <option value={2400}>Keep up to 2400 px</option>
                    <option value={1600}>Downsample above 1600 px</option>
                    <option value={1200}>Downsample above 1200 px</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="mode-a-quality"
                    className="block text-xs font-semibold text-[var(--ink-secondary)]"
                  >
                    Embedded JPEG quality ({Math.round(modeAQuality * 100)}%)
                  </label>
                  <select
                    id="mode-a-quality"
                    disabled={disabled}
                    value={modeAQuality}
                    onChange={(e) => setModeAQuality(Number(e.target.value))}
                    className="mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)] focus:outline-none"
                  >
                    <option value={0.82}>High (82%)</option>
                    <option value={0.72}>Balanced (72%)</option>
                    <option value={0.6}>Compact (60%)</option>
                  </select>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div
                role="note"
                className="rounded-lg border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-3.5 text-xs leading-relaxed text-[var(--status-warning-ink)]"
              >
                <div className="flex items-start gap-2 font-semibold">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Mandatory Lossy Rasterization Warning</span>
                </div>
                <p className="mt-1.5">
                  Mode B renders every page into a JPEG image and rebuilds the PDF. Text will no
                  longer be selectable or searchable, and clickable links, interactive form fields,
                  metadata, accessibility tags, and vector sharpness will be lost. Target file size
                  cannot be guaranteed.
                </p>
                <label className="mt-3 flex cursor-pointer items-start gap-2 font-medium text-[var(--status-warning-ink)]">
                  <input
                    type="checkbox"
                    checked={rasterConfirmed}
                    disabled={disabled}
                    onChange={(e) => setRasterConfirmed(e.target.checked)}
                    className="mt-0.5 accent-[var(--accent)]"
                  />
                  <span>
                    I understand Mode B converts pages to flat images and removes selectable text.
                  </span>
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="mode-b-dpi"
                    className="block text-xs font-semibold text-[var(--ink-secondary)]"
                  >
                    Raster resolution
                  </label>
                  <select
                    id="mode-b-dpi"
                    disabled={disabled}
                    value={rasterPresetId}
                    onChange={(e) => setRasterPresetId(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)] focus:outline-none"
                  >
                    {RASTER_PRESETS.map((preset) => (
                      <option key={preset.id} value={preset.id}>
                        {preset.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="mode-b-quality"
                    className="block text-xs font-semibold text-[var(--ink-secondary)]"
                  >
                    Page JPEG quality ({Math.round(rasterQuality * 100)}%)
                  </label>
                  <select
                    id="mode-b-quality"
                    disabled={disabled}
                    value={rasterQuality}
                    onChange={(e) => setRasterQuality(Number(e.target.value))}
                    className="mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)] focus:outline-none"
                  >
                    <option value={0.45}>Strong (45%)</option>
                    <option value={0.65}>Balanced (65%)</option>
                    <option value={0.8}>High (80%)</option>
                  </select>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
      renderResultSummary={() => {
        if (!lastSummary) return null;
        return (
          <div className="space-y-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 text-xs text-[var(--ink-secondary)]">
            <div className="grid grid-cols-3 gap-2 font-mono tabular-nums">
              <div>
                <span className="block font-sans text-[11px] text-[var(--ink-muted)]">Original</span>
                <strong className="text-[var(--ink-primary)]">
                  {formatBytes(lastSummary.originalBytes)}
                </strong>
              </div>
              <div>
                <span className="block font-sans text-[11px] text-[var(--ink-muted)]">Result</span>
                <strong className="text-[var(--ink-primary)]">
                  {formatBytes(lastSummary.outputBytes)}
                </strong>
              </div>
              <div>
                <span className="block font-sans text-[11px] text-[var(--ink-muted)]">Savings</span>
                <strong className="text-[var(--ink-primary)]">
                  {lastSummary.reductionPercent}%
                </strong>
              </div>
            </div>

            {lastSummary.mode === "structural" && (
              <div className="border-t border-[var(--border-subtle)] pt-2 text-xs text-[var(--ink-muted)]">
                <p>
                  Images inspected: <span className="font-mono">{lastSummary.scannedImages}</span> ·
                  Recompressed: <span className="font-mono">{lastSummary.recompressedImages}</span>
                </p>
                {lastSummary.skippedImages.length > 0 && (
                  <ul className="mt-1 list-disc space-y-0.5 pl-4">
                    {lastSummary.skippedImages.map((skip) => (
                      <li key={skip.reason}>
                        Skipped {skip.count}: {skip.reason}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        );
      }}
      onProcess={handleProcess}
      overviewParagraph="Compress PDF provides two transparent browser-based strategies. Mode A applies PDF object-stream compression and safely re-encodes eligible RGB/Grayscale JPEG streams while keeping vector text selectable. Mode B renders pages sequentially as compressed JPEGs when flattening scanned documents is acceptable."
      supportedFormats={{
        inputs: "One unencrypted PDF document (.pdf)",
        outputs: "Single .pdf with real before-and-after byte measurements",
      }}
      limitations={[
        "Mode A skips FlateDecode/PNG streams, transparency /SMask images, CMYK/ICCBased/Indexed color spaces, and CCITT/JBIG2 fax streams to avoid visual corruption.",
        "Text-only PDFs or already-optimized PDFs may show little or zero size reduction in Mode A; the tool never silently switches to lossy rasterization.",
        "Mode B removes selectable text, hyperlinks, forms, metadata, and vector sharpness, and exact target KB sizes cannot be guaranteed.",
      ]}
      instructions={[
        "Upload a PDF file to inspect and optimize locally.",
        "Start with Mode A (Structural) to preserve selectable text and vector elements whenever possible.",
        "If Mode A achieves little reduction on scanned pages, switch to Mode B, review and confirm the lossy warning, and pick resolution and quality.",
      ]}
      faqs={FAQS}
      relatedTools={RELATED_TOOLS}
    />
  );
}
