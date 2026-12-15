"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Clock,
  Combine,
  FileText,
  ImagePlus,
  Images,
  Info,
  Minimize2,
  RotateCw,
  Scissors,
  Search,
} from "lucide-react";
import type { ToolDefinition } from "@/config/tools";

function renderToolIcon(iconName: ToolDefinition["iconName"]) {
  const iconClass = "h-5 w-5 text-blue-700";
  switch (iconName) {
    case "combine":
      return <Combine className={iconClass} aria-hidden="true" />;
    case "scissors":
      return <Scissors className={iconClass} aria-hidden="true" />;
    case "minimize":
      return <Minimize2 className={iconClass} aria-hidden="true" />;
    case "image-plus":
      return <ImagePlus className={iconClass} aria-hidden="true" />;
    case "images":
      return <Images className={iconClass} aria-hidden="true" />;
    case "rotate-cw":
      return <RotateCw className={iconClass} aria-hidden="true" />;
    case "info":
      return <Info className={iconClass} aria-hidden="true" />;
    default:
      return <FileText className={iconClass} aria-hidden="true" />;
  }
}

export function ToolDirectoryClient({
  tools,
}: {
  readonly tools: readonly ToolDefinition[];
}) {
  const [query, setQuery] = useState("");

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

  return (
    <div className="space-y-6">
      <div className="relative max-w-xl">
        <label htmlFor="tool-search-input" className="sr-only">
          Search PDF tools
        </label>
        <Search
          className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
          aria-hidden="true"
        />
        <input
          id="tool-search-input"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search PDF tools (e.g. merge, split, compress, rotate, jpg)..."
          className="w-full rounded-md border border-slate-300 bg-white py-2.5 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 focus:outline-none"
        />
      </div>

      {filteredTools.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-600">
          No tools matched &ldquo;{query}&rdquo;. Try searching for merge, split, compress, rotate, or
          JPG.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredTools.map((tool) => {
            const isReady = tool.status === "ready";
            const cardBody = (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-md border border-blue-100 bg-blue-50">
                    {renderToolIcon(tool.iconName)}
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                      isReady
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                        : "border-slate-200 bg-slate-100 text-slate-700"
                    }`}
                  >
                    {!isReady && <Clock className="h-3 w-3" aria-hidden="true" />}
                    {isReady ? "Available" : `Scheduled · ${tool.releasePhase}`}
                  </span>
                </div>

                <h3 className="mt-4 text-base font-semibold text-slate-900">{tool.name}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  {tool.shortDescription}
                </p>

                <p className="mt-4 text-xs font-medium text-slate-500">
                  {isReady
                    ? "Open tool →"
                    : "In build queue — scheduled after foundation verification"}
                </p>
              </>
            );

            if (isReady) {
              return (
                <Link
                  key={tool.id}
                  href={tool.slug}
                  className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-5 transition-colors hover:border-blue-300 hover:bg-blue-50/20"
                >
                  {cardBody}
                </Link>
              );
            }

            return (
              <article
                key={tool.id}
                aria-label={`${tool.name} (${tool.releasePhase})`}
                className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-5"
              >
                {cardBody}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
