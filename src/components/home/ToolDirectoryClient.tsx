"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Crop,
  FileImage,
  FileOutput,
  FileSearch,
  FileText,
  FlipHorizontal2,
  Gauge,
  IdCard,
  Image as ImageIcon,
  Info,
  Link2,
  Maximize2,
  Minimize2,
  RotateCw,
  Scissors,
  Search,
  Sparkles,
  Target,
} from "lucide-react";
import type { ToolDefinition } from "@/config/tools";

export function renderToolIcon(
  iconName: ToolDefinition["iconName"],
  className = "h-5 w-5",
) {
  switch (iconName) {
    case "combine":
      return <Link2 className={className} aria-hidden="true" />;
    case "scissors":
      return <Scissors className={className} aria-hidden="true" />;
    case "minimize":
      return <Minimize2 className={className} aria-hidden="true" />;
    case "image-plus":
      return <ImageIcon className={className} aria-hidden="true" />;
    case "images":
      return <FileImage className={className} aria-hidden="true" />;
    case "rotate-cw":
      return <RotateCw className={className} aria-hidden="true" />;
    case "image-to-png":
      return <FileOutput className={className} aria-hidden="true" />;
    case "compress-image":
      return <Gauge className={className} aria-hidden="true" />;
    case "resize-image":
      return <Maximize2 className={className} aria-hidden="true" />;
    case "crop-image":
      return <Crop className={className} aria-hidden="true" />;
    case "image-to-webp":
      return <Sparkles className={className} aria-hidden="true" />;
    case "flip-rotate":
      return <FlipHorizontal2 className={className} aria-hidden="true" />;
    case "file-search":
      return <FileSearch className={className} aria-hidden="true" />;
    case "target":
      return <Target className={className} aria-hidden="true" />;
    case "id-card":
      return <IdCard className={className} aria-hidden="true" />;
    case "info":
      return <Info className={className} aria-hidden="true" />;
    default:
      return <FileText className={className} aria-hidden="true" />;
  }
}

const COMPACT_CARD_DESCRIPTIONS: Record<string, string> = {
  "merge-pdf": "Combine multiple PDFs into one file.",
  "split-pdf": "Split your PDF into separate files.",
  "compress-pdf": "Reduce PDF file size cleanly.",
  "jpg-to-pdf": "Convert JPG images to PDF.",
  "pdf-to-jpg": "Convert PDF pages to images.",
  "rotate-pdf": "Rotate your PDF file.",
  "pdf-info": "Inspect PDF pages, dimensions, & metadata.",
  "jpg-to-png": "Convert JPG images to lossless PNG.",
  "compress-image": "Reduce JPEG, PNG, or WebP size.",
  "resize-image": "Scale photos to exact dimensions.",
  "crop-image": "Crop images with aspect presets.",
  "png-jpg-to-webp": "Convert PNG or JPG to WebP.",
  "flip-rotate-image": "Flip or rotate images in browser.",
  "image-metadata": "View EXIF data & export clean images.",
  "compress-image-to-kb": "Compress photos to exact KB targets.",
  "passport-photo-resizer": "Crop & size passport/ID photos locally.",
};

const STAGGER_CLASSES = [
  "stagger-1",
  "stagger-2",
  "stagger-3",
  "stagger-4",
  "stagger-5",
  "stagger-6",
] as const;

export function ToolGrid({
  tools,
  query,
  layout = "grid",
  onClearSearch,
}: {
  readonly tools: readonly ToolDefinition[];
  readonly query: string;
  readonly layout?: "six-col" | "grid";
  readonly onClearSearch?: () => void;
}) {
  const filteredTools = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return tools;
    return tools.filter(
      (tool) =>
        tool.name.toLowerCase().includes(normalized) ||
        tool.shortDescription.toLowerCase().includes(normalized) ||
        tool.keywords.some((kw) => kw.toLowerCase().includes(normalized)),
    );
  }, [query, tools]);

  if (filteredTools.length === 0) {
    return (
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-8 text-center">
        <p className="text-sm font-medium text-[var(--ink-primary)]">
          No tools matched &ldquo;{query}&rdquo;
        </p>
        <p className="mt-1 text-xs text-[var(--ink-muted)]">
          Try searching for merge, split, compress, resize, crop, rotate, or webp.
        </p>
        {onClearSearch && (
          <button
            type="button"
            onClick={onClearSearch}
            className="mt-4 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-hover)]"
          >
            Show all tools
          </button>
        )}
      </div>
    );
  }

  const gridClass =
    layout === "six-col" && query.trim().length === 0
      ? "grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
      : "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3";

  return (
    <div className={gridClass}>
      {filteredTools.map((tool, idx) => {
        const stagger = STAGGER_CLASSES[idx % STAGGER_CLASSES.length] ?? "";
        const isImage = tool.category === "image";
        const compactDesc =
          layout === "six-col"
            ? (COMPACT_CARD_DESCRIPTIONS[tool.id] ?? tool.shortDescription)
            : tool.shortDescription;

        return (
          <Link
            key={tool.id}
            href={tool.slug}
            className={`animate-enter ${stagger} group relative flex flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-3.5 shadow-[0_4px_18px_-6px_rgba(30,27,75,0.08)] transition-all duration-200 hover:-translate-y-1 hover:border-indigo-300 hover:shadow-[0_14px_28px_-10px_rgba(79,70,229,0.22)] dark:border-indigo-400/15 dark:bg-[#1e202c] dark:hover:border-indigo-400/45`}
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 group-hover:-rotate-3 ${
                    isImage
                      ? "bg-[#e8f0ff] text-[#2563eb] dark:bg-blue-500/20 dark:text-blue-300"
                      : "bg-[#ededff] text-[#4f46e5] dark:bg-indigo-500/20 dark:text-indigo-300"
                  }`}
                >
                  {renderToolIcon(tool.iconName, "h-4 w-4")}
                </div>
                <span className="rounded-full bg-[#dff5ea] px-2.5 py-0.5 text-[11px] font-semibold text-[#15803d] dark:bg-emerald-500/20 dark:text-emerald-300">
                  Available
                </span>
              </div>

              <h3 className="mt-3 text-[15px] font-bold tracking-tight text-[#121324] dark:text-slate-100">
                {tool.name}
              </h3>
              <p className="mt-1 text-xs leading-snug text-[#525672] dark:text-slate-400">
                {compactDesc}
              </p>
            </div>

            <div className="mt-3 flex justify-end">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#f2f3fa] text-[#262942] transition-colors duration-200 group-hover:bg-[#4f46e5] group-hover:text-white dark:bg-white/10 dark:text-slate-200 dark:group-hover:bg-indigo-500">
                <ArrowRight
                  className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </span>
            </div>
          </Link>
        );
      })}
    </div>
  );
}

export function ToolDirectoryClient({
  tools,
  searchPlaceholder = "Search tools (e.g. merge, split, compress, resize, crop, webp)...",
}: {
  readonly tools: readonly ToolDefinition[];
  readonly searchPlaceholder?: string;
}) {
  const [query, setQuery] = useState("");

  return (
    <div className="space-y-6">
      <div className="relative max-w-xl">
        <label htmlFor="tool-search-input" className="sr-only">
          Search tools
        </label>
        <Search
          className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]"
          aria-hidden="true"
        />
        <input
          id="tool-search-input"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={searchPlaceholder}
          className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] py-2.5 pr-4 pl-10 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)] focus:outline-none"
        />
      </div>

      <ToolGrid tools={tools} query={query} onClearSearch={() => setQuery("")} />
    </div>
  );
}
