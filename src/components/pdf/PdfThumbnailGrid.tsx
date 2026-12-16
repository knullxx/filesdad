"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, Check, ChevronLeft, ChevronRight, Loader2, RotateCw } from "lucide-react";
import { ObjectUrlRegistry } from "@/lib/files/objectUrlRegistry";
import { readBlobBytes } from "@/lib/files/readFileBytes";
import { DESKTOP_LIMITS, detectDeviceProfile, type DeviceProfile } from "@/lib/pdf/limits";
import {
  openPdfJsSession,
  renderThumbnailSlice,
  type LoadedPdfJsSession,
  type PageThumbnail,
} from "@/lib/pdf/pdfjsClient";

export interface PdfThumbnailGridProps {
  readonly file: File;
  readonly disabled?: boolean;
  readonly mode: "select" | "rotate";
  readonly selectedPages?: ReadonlySet<number>;
  readonly onTogglePage?: (pageNumber: number) => void;
  readonly pageRotations?: Readonly<Record<number, number>>;
  readonly onRotatePage?: (pageNumber: number) => void;
  readonly onDocumentLoaded?: (pageCount: number) => void;
  readonly onDocumentError?: (message: string) => void;
}

export function PdfThumbnailGrid({
  file,
  disabled = false,
  mode,
  selectedPages,
  onTogglePage,
  pageRotations,
  onRotatePage,
  onDocumentLoaded,
  onDocumentError,
}: PdfThumbnailGridProps) {
  const thumbRegistryRef = useRef<ObjectUrlRegistry | null>(null);
  if (!thumbRegistryRef.current) {
    thumbRegistryRef.current = new ObjectUrlRegistry();
  }
  const sessionRef = useRef<LoadedPdfJsSession | null>(null);

  const [profile, setProfile] = useState<DeviceProfile>(DESKTOP_LIMITS);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [sliceIndex, setSliceIndex] = useState<number>(0);
  const [thumbnails, setThumbnails] = useState<PageThumbnail[]>([]);
  const [loadingDoc, setLoadingDoc] = useState<boolean>(true);
  const [loadingSlice, setLoadingSlice] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setProfile(detectDeviceProfile());
  }, []);

  const batchSize = profile.maxThumbnailBatch;
  const totalSlices = useMemo(
    () => (totalPages > 0 ? Math.ceil(totalPages / batchSize) : 0),
    [totalPages, batchSize],
  );

  // Open PDF.js session when file changes
  useEffect(() => {
    let cancelled = false;
    const registry = thumbRegistryRef.current!;

    async function init() {
      setLoadingDoc(true);
      setError(null);
      setThumbnails([]);
      setTotalPages(0);
      setSliceIndex(0);
      registry.revokeAll();

      if (sessionRef.current) {
        await sessionRef.current.destroy();
        sessionRef.current = null;
      }

      try {
        const bytes = await readBlobBytes(file);
        if (cancelled) return;
        const session = await openPdfJsSession(bytes, file.name);
        if (cancelled) {
          await session.destroy();
          return;
        }
        sessionRef.current = session;
        setTotalPages(session.numPages);
        onDocumentLoaded?.(session.numPages);
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : "Unable to render PDF previews.";
        setError(msg);
        onDocumentError?.(msg);
      } finally {
        if (!cancelled) {
          setLoadingDoc(false);
        }
      }
    }

    void init();

    return () => {
      cancelled = true;
      registry.revokeAll();
      const existing = sessionRef.current;
      sessionRef.current = null;
      if (existing) {
        void existing.destroy();
      }
    };
  }, [file, onDocumentError, onDocumentLoaded]);

  // Render active paginated slice sequentially
  useEffect(() => {
    const session = sessionRef.current;
    if (!session || totalPages === 0) return;

    const controller = new AbortController();
    const registry = thumbRegistryRef.current!;
    const startPage = sliceIndex * batchSize + 1;
    const endPage = Math.min(totalPages, (sliceIndex + 1) * batchSize);
    const sliceUrls: string[] = [];

    setLoadingSlice(true);
    setThumbnails([]);

    void renderThumbnailSlice(session.doc, startPage, endPage, {
      maxWidthPx: 200,
      signal: controller.signal,
      registry,
      profile,
      onPageReady: (thumb) => {
        sliceUrls.push(thumb.url);
        if (!controller.signal.aborted) {
          setThumbnails((prev) => [...prev, thumb]);
        }
      },
    })
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (err instanceof Error && err.name === "AbortError") return;
        const msg = err instanceof Error ? err.message : "Failed to render page thumbnails.";
        setError(msg);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingSlice(false);
        }
      });

    return () => {
      controller.abort();
      const urlsToRevoke = [...sliceUrls];
      if (typeof window !== "undefined") {
        window.setTimeout(() => {
          for (const url of urlsToRevoke) {
            registry.revoke(url);
          }
        }, 50);
      } else {
        for (const url of urlsToRevoke) {
          registry.revoke(url);
        }
      }
    };
  }, [batchSize, profile, sliceIndex, totalPages]);

  if (loadingDoc) {
    return (
      <div className="flex items-center gap-2 py-4 text-xs text-[var(--ink-muted)]">
        <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" aria-hidden="true" />
        <span>Loading page previews locally...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="flex items-start gap-2 rounded-lg border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3 py-2 text-xs text-[var(--status-danger-ink)]"
      >
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{error}</span>
      </div>
    );
  }

  if (totalPages === 0) return null;

  const startPage = sliceIndex * batchSize + 1;
  const endPage = Math.min(totalPages, (sliceIndex + 1) * batchSize);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
        <span>
          Showing pages{" "}
          <strong className="font-mono text-[var(--ink-primary)] tabular-nums">
            {startPage}–{endPage}
          </strong>{" "}
          of{" "}
          <strong className="font-mono text-[var(--ink-primary)] tabular-nums">{totalPages}</strong>
          {loadingSlice ? " (rendering...)" : ""}
        </span>

        {totalSlices > 1 && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={disabled || sliceIndex === 0}
              onClick={() => setSliceIndex((idx) => Math.max(0, idx - 1))}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-hover)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Prev
            </button>
            <span className="font-mono text-xs text-[var(--ink-secondary)] tabular-nums">
              {sliceIndex + 1} / {totalSlices}
            </span>
            <button
              type="button"
              disabled={disabled || sliceIndex >= totalSlices - 1}
              onClick={() => setSliceIndex((idx) => Math.min(totalSlices - 1, idx + 1))}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-hover)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {thumbnails.map((thumb) => {
          const isSelected = selectedPages?.has(thumb.pageNumber) ?? false;
          const angle = pageRotations?.[thumb.pageNumber] ?? 0;

          if (mode === "select") {
            return (
              <button
                key={thumb.pageNumber}
                type="button"
                disabled={disabled}
                onClick={() => onTogglePage?.(thumb.pageNumber)}
                aria-pressed={isSelected}
                aria-label={`Select page ${thumb.pageNumber}`}
                className={`group flex flex-col items-center rounded-lg border p-2.5 text-left transition-colors ${
                  isSelected
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]"
                }`}
              >
                <div className="flex h-28 w-full items-center justify-center overflow-hidden rounded-md border border-[var(--border-subtle)] bg-white p-1">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={thumb.url}
                    alt={`Page ${thumb.pageNumber}`}
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
                <div className="mt-2.5 flex w-full items-center justify-between text-xs">
                  <span className="font-mono font-medium text-[var(--ink-primary)] tabular-nums">
                    P.{thumb.pageNumber}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      isSelected
                        ? "bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)]"
                        : "bg-[var(--bg-subtle)] text-[var(--ink-muted)]"
                    }`}
                  >
                    {isSelected ? (
                      <>
                        <Check className="h-2.5 w-2.5" aria-hidden="true" />
                        Selected
                      </>
                    ) : (
                      "Tap"
                    )}
                  </span>
                </div>
              </button>
            );
          }

          return (
            <div
              key={thumb.pageNumber}
              className="flex flex-col items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5"
            >
              <div className="flex h-28 w-full items-center justify-center overflow-hidden rounded-md border border-[var(--border-subtle)] bg-white p-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={thumb.url}
                  alt={`Page ${thumb.pageNumber}`}
                  style={{ transform: `rotate(${angle}deg)` }}
                  className="max-h-full max-w-full object-contain transition-transform duration-150 motion-reduce:transition-none"
                />
              </div>
              <div className="mt-2.5 flex w-full items-center justify-between gap-1 text-xs">
                <span className="font-mono font-medium text-[var(--ink-primary)] tabular-nums">
                  P.{thumb.pageNumber}
                  {angle > 0 ? ` (+${angle}°)` : ""}
                </span>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onRotatePage?.(thumb.pageNumber)}
                  aria-label={`Rotate page ${thumb.pageNumber} clockwise`}
                  className="inline-flex min-h-[28px] items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2 py-1 text-[11px] font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <RotateCw className="h-3 w-3" aria-hidden="true" />
                  90°
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
