"use client";

import { useCallback, useMemo, useState } from "react";
import { AlertTriangle, ChevronLeft, ChevronRight, FileText, Lock, ShieldCheck } from "lucide-react";
import {
  ToolWorkspace,
  type ProcessContext,
  type ProcessOutcome,
  type SelectedWorkspaceFile,
} from "@/components/tools/ToolWorkspace";
import { formatBytes } from "@/lib/files/formatBytes";
import { readBlobBytes } from "@/lib/files/readFileBytes";
import { inspectPdfDocument, type PdfInfoResult } from "@/lib/pdf/pdfInfo";

const PAGES_PER_VIEW = 20;

function formatDateDisplay(iso: string | null, isEncrypted: boolean): string {
  if (!iso) {
    return isEncrypted ? "Cannot detect (encrypted)" : "Not specified";
  }
  try {
    return new Date(iso).toLocaleString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZoneName: "short",
    });
  } catch {
    return iso;
  }
}

export function PdfInfoClient() {
  const [info, setInfo] = useState<PdfInfoResult | null>(null);
  const [pageSlice, setPageSlice] = useState<number>(0);

  const handleFilesChanged = useCallback((files: readonly SelectedWorkspaceFile[]) => {
    if (files.length === 0) {
      setInfo(null);
      setPageSlice(0);
    }
  }, []);

  const handleProcess = useCallback(
    async ({ files, signal, onProgress }: ProcessContext): Promise<ProcessOutcome> => {
      const target = files[0]!;
      const bytes = await readBlobBytes(target.file);
      const inspected = await inspectPdfDocument(bytes, target.file.name, {
        fileSizeBytes: target.file.size,
        signal,
        onProgress,
      });

      setInfo(inspected);
      setPageSlice(0);

      const pageSummary =
        inspected.pageCount !== null ? `${inspected.pageCount} page(s)` : "page count locked";

      return {
        artifacts: [],
        notice: inspected.isEncrypted
          ? `Inspected "${inspected.filename}" (${pageSummary}). Encryption detected.`
          : `Inspected "${inspected.filename}" (${pageSummary}) locally in browser memory.`,
      };
    },
    [],
  );

  const totalSlices = useMemo(() => {
    if (!info || info.pages.length === 0) return 0;
    return Math.ceil(info.pages.length / PAGES_PER_VIEW);
  }, [info]);

  const visiblePages = useMemo(() => {
    if (!info) return [];
    const start = pageSlice * PAGES_PER_VIEW;
    return info.pages.slice(start, start + PAGES_PER_VIEW);
  }, [info, pageSlice]);

  const metadataRows = useMemo(() => {
    if (!info) return [];
    const fallback = info.isEncrypted ? "Cannot detect (encrypted)" : "Not specified";
    return [
      { label: "Title", value: info.metadata.title ?? fallback },
      { label: "Author", value: info.metadata.author ?? fallback },
      { label: "Subject", value: info.metadata.subject ?? fallback },
      { label: "Creator", value: info.metadata.creator ?? fallback },
      { label: "Producer", value: info.metadata.producer ?? fallback },
      { label: "Creation Date", value: formatDateDisplay(info.metadata.creationDate, info.isEncrypted) },
      {
        label: "Modification Date",
        value: formatDateDisplay(info.metadata.modificationDate, info.isEncrypted),
      },
    ];
  }, [info]);

  return (
    <ToolWorkspace
      title="PDF Information"
      description="Inspect PDF page count, individual page dimensions, PDF version, encryption status, and embedded metadata without uploading your file."
      acceptAttribute=".pdf,application/pdf"
      allowedKinds={["pdf"]}
      multiple={false}
      actionLabel="Inspect PDF"
      resultHeading="PDF inspection complete"
      resetLabel="Inspect another PDF"
      onFilesChanged={handleFilesChanged}
      onProcess={handleProcess}
      renderResultSummary={() =>
        info ? (
          <div className="space-y-4">
            {/* Key Facts Summary */}
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                <span className="block text-[11px] font-medium text-[var(--ink-muted)]">
                  File Name &amp; Size
                </span>
                <p className="mt-1 truncate text-xs font-semibold text-[var(--ink-primary)]" title={info.filename}>
                  {info.filename}
                </p>
                <p className="font-mono text-xs text-[var(--ink-muted)] tabular-nums">
                  {formatBytes(info.fileSizeBytes)}
                </p>
              </div>

              <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                <span className="block text-[11px] font-medium text-[var(--ink-muted)]">
                  Total Pages
                </span>
                <p className="mt-1 flex items-center gap-1.5 font-mono text-sm font-bold text-[var(--ink-primary)] tabular-nums">
                  <FileText className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                  {info.pageCount !== null ? info.pageCount : "Protected / Unknown"}
                </p>
              </div>

              <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                <span className="block text-[11px] font-medium text-[var(--ink-muted)]">
                  PDF Version
                </span>
                <p className="mt-1 font-mono text-sm font-bold text-[var(--ink-primary)]">
                  {info.pdfVersion ? `PDF ${info.pdfVersion}` : "Not detected"}
                </p>
              </div>

              <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                <span className="block text-[11px] font-medium text-[var(--ink-muted)]">
                  Security Status
                </span>
                <p className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-primary)]">
                  {info.isEncrypted ? (
                    <Lock className="h-4 w-4 shrink-0 text-[var(--status-warning-ink)]" aria-hidden="true" />
                  ) : (
                    <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--status-success-ink)]" aria-hidden="true" />
                  )}
                  <span>{info.encryptionNote}</span>
                </p>
              </div>
            </div>

            {info.warnings.length > 0 && (
              <div
                role="note"
                className="space-y-1 rounded-md border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-3.5 py-2.5 text-xs text-[var(--status-warning-ink)]"
              >
                {info.warnings.map((warn) => (
                  <p key={warn} className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{warn}</span>
                  </p>
                ))}
              </div>
            )}

            {/* Document Metadata */}
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <h3 className="text-xs font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                Document Metadata
              </h3>
              <dl className="mt-3 grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
                {metadataRows.map((row) => (
                  <div key={row.label} className="border-b border-[var(--border-subtle)] pb-2 last:border-b-0">
                    <dt className="text-[11px] font-medium text-[var(--ink-muted)]">{row.label}</dt>
                    <dd className="mt-0.5 break-words text-xs font-medium text-[var(--ink-primary)]">
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            {/* Individual Page Dimensions */}
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                  Page Dimensions ({info.pages.length})
                </h3>
                {totalSlices > 1 && (
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      disabled={pageSlice === 0}
                      onClick={() => setPageSlice((p) => Math.max(0, p - 1))}
                      className="inline-flex items-center gap-1 rounded border border-[var(--border-strong)] px-2 py-1 text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] disabled:opacity-40"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      Prev
                    </button>
                    <span className="font-mono text-[var(--ink-muted)] tabular-nums">
                      {pageSlice + 1} / {totalSlices}
                    </span>
                    <button
                      type="button"
                      disabled={pageSlice >= totalSlices - 1}
                      onClick={() => setPageSlice((p) => Math.min(totalSlices - 1, p + 1))}
                      className="inline-flex items-center gap-1 rounded border border-[var(--border-strong)] px-2 py-1 text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] disabled:opacity-40"
                    >
                      Next
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>

              {visiblePages.length === 0 ? (
                <p className="mt-3 text-xs text-[var(--ink-muted)]">
                  Page dimensions could not be extracted because the PDF structure is password-protected or unavailable.
                </p>
              ) : (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--ink-muted)] uppercase">
                        <th className="py-2 pr-3">Page</th>
                        <th className="py-2 pr-3">Points (pt)</th>
                        <th className="py-2 pr-3">Inches / mm</th>
                        <th className="py-2 pr-3">Paper Match</th>
                        <th className="py-2 pr-3">Orientation</th>
                        <th className="py-2">Rotation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)] font-mono tabular-nums text-[var(--ink-secondary)]">
                      {visiblePages.map((pg) => (
                        <tr key={pg.pageNumber}>
                          <td className="py-2 pr-3 font-semibold text-[var(--ink-primary)]">
                            #{pg.pageNumber}
                          </td>
                          <td className="py-2 pr-3">
                            {pg.widthPt} × {pg.heightPt} pt
                          </td>
                          <td className="py-2 pr-3">
                            {pg.widthIn} × {pg.heightIn} in ({pg.widthMm} × {pg.heightMm} mm)
                          </td>
                          <td className="py-2 pr-3 font-sans">
                            {pg.paperMatch ?? "Custom"}
                          </td>
                          <td className="py-2 pr-3 font-sans">{pg.orientation}</td>
                          <td className="py-2">{pg.rotation}°</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        ) : null
      }
      overviewParagraph="PDF Information inspects PDF headers, document catalog metadata, encryption dictionaries, and individual page boxes directly in your browser. It helps you check whether a document uses US Letter or A4 dimensions, verify producer software, or confirm encryption before sharing or compressing."
      supportedFormats={{
        inputs: "Standard PDF documents (.pdf)",
        outputs: "On-screen structural, metadata, and per-page dimension summary",
      }}
      limitations={[
        "Strongly encrypted PDFs that lock the cross-reference table or object streams prevent reading page counts and Info fields without a password.",
        "Some PDFs omit optional Info dictionary entries such as Title, Author, or Creation Date—those fields are shown as Not specified.",
        "Device memory guardrails still apply to very large PDFs to avoid crashing mobile browser tabs.",
      ]}
      instructions={[
        "Drop or select a PDF document from your computer or phone.",
        "Click Inspect PDF to analyze version, security status, metadata, and page boxes locally.",
        "Review individual page dimensions or click Inspect another PDF to check a new file.",
      ]}
      faqs={[
        {
          question: "Can PDF Information tell if a PDF is US Letter or A4?",
          answer:
            "Yes. Each page reports exact dimensions in PDF points (1/72 inch), inches, and millimeters, and automatically labels standard US Letter (8.5 × 11 in), US Legal, Tabloid, A4 (210 × 297 mm), A3, and A5 matches.",
        },
        {
          question: "What happens if I inspect an encrypted or password-protected PDF?",
          answer:
            "FilesDad detects the encryption dictionary locally and reports the security status honestly. If the PDF blocks unauthenticated reading, protected fields are marked as locked instead of failing silently.",
        },
        {
          question: "Are my PDFs uploaded when inspecting metadata?",
          answer:
            "No. Binary signature verification, version scanning, and metadata parsing all run inside your browser tab with zero server uploads.",
        },
      ]}
      relatedTools={[
        { name: "Compress PDF", href: "/compress-pdf/", description: "Shrink oversized PDFs locally after checking sizes." },
        { name: "Split PDF", href: "/split-pdf/", description: "Extract specific pages or range subsets." },
        { name: "Rotate PDF", href: "/rotate-pdf/", description: "Fix sideways or upside-down page rotations." },
      ]}
    />
  );
}
