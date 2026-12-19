"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Play, Search, Zap } from "lucide-react";
import { HeroBackdrop } from "@/components/home/HeroBackdrop";
import { HeroIllustrations } from "@/components/home/HeroIllustrations";
import { ToolGrid } from "@/components/home/ToolDirectoryClient";
import type { ToolDefinition } from "@/config/tools";

type DirectoryTab = "all" | "pdf" | "image";

export function HomepageDirectoryClient({
  pdfTools,
  imageTools,
}: {
  readonly pdfTools: readonly ToolDefinition[];
  readonly imageTools: readonly ToolDefinition[];
}) {
  const [query, setQuery] = useState("");
  const [activeTab, setActiveTab] = useState<DirectoryTab>("all");

  const showPdf = activeTab === "all" || activeTab === "pdf";
  const showImage = activeTab === "all" || activeTab === "image";
  const trimmedQuery = query.trim();

  // When searching, search across the selected scope cleanly
  const scopedTools =
    activeTab === "pdf"
      ? pdfTools
      : activeTab === "image"
        ? imageTools
        : [...pdfTools, ...imageTools];

  return (
    <div className="relative -mt-16 overflow-x-clip pt-16 pb-4 sm:pt-18 sm:pb-6">
      <HeroBackdrop />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
        {/* Hero Composition */}
        <section className="animate-enter grid items-center gap-6 pt-2 pb-5 lg:grid-cols-12 lg:gap-6 lg:pt-3 lg:pb-6">
          <div className="lg:col-span-6">
            <p className="inline-flex items-center gap-1.5 rounded-full border border-[#d6d0ff] bg-[#e9e6ff] px-3.5 py-1 text-xs font-semibold text-[#4338ca] dark:border-indigo-400/35 dark:bg-indigo-500/20 dark:text-indigo-200">
              <Zap className="h-3.5 w-3.5" aria-hidden="true" />
              Fast • Secure • Free
            </p>

            <h1 className="mt-4 text-[2.35rem] leading-[1.03] font-extrabold tracking-[-0.035em] sm:text-[3.35rem] lg:text-[3.65rem]">
              <span className="block text-[#0f101b] dark:text-white">Free Online</span>
              <span className="block bg-gradient-to-r from-[#5046e5] via-[#4a5cf2] to-[#3b82f6] bg-clip-text text-transparent dark:from-indigo-300 dark:via-blue-300 dark:to-violet-300">
                File Tools
              </span>
            </h1>

            <p className="mt-3.5 max-w-md text-[15px] leading-relaxed text-[#383c54] dark:text-slate-300 sm:text-base">
              Everything you need to work with files. PDF and Image utilities directly in your
              browser—no installation, no registration, and no server uploads.
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Link
                href="/pdf-tools/"
                className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#11121e] px-5.5 py-2 text-sm font-semibold text-white shadow-[0_10px_24px_-8px_rgba(17,18,30,0.5)] transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#1e2036] dark:bg-white dark:text-[#11121e] dark:hover:bg-indigo-50"
              >
                Explore PDF Tools
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/#how-it-works"
                className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-slate-200/90 bg-white/85 px-5 py-2 text-sm font-semibold text-[#141524] shadow-xs backdrop-blur-sm transition-all duration-150 hover:-translate-y-0.5 hover:bg-white dark:border-white/20 dark:bg-white/10 dark:text-white dark:hover:bg-white/15"
              >
                <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                How it works
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <HeroIllustrations />
          </div>
        </section>

        {/* Overlapping Suite Container with Category Switcher */}
        <section
          id="tools"
          className="suite-glass-panel animate-enter scroll-mt-20 space-y-6 rounded-[22px] p-5 sm:p-6"
        >
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div>
              <div className="flex items-center gap-2.5">
                <span
                  className="h-0.5 w-4 rounded-full bg-[#4f46e5] dark:bg-indigo-400"
                  aria-hidden="true"
                />
                <h2 className="text-lg font-bold tracking-tight text-[#121324] dark:text-white sm:text-xl">
                  PDF &amp; Image Tools Suite
                </h2>
              </div>
              <p className="mt-1 text-xs text-[#505570] dark:text-slate-300 sm:text-sm">
                Switch between PDF documents and local image editing suites, or search across all{" "}
                {pdfTools.length + imageTools.length} live tools.
              </p>
            </div>

            {/* Category Switcher Tabs */}
            <div
              role="tablist"
              aria-label="Filter tools by suite"
              className="inline-flex w-fit rounded-xl border border-slate-200/90 bg-white/80 p-1 dark:border-indigo-400/20 dark:bg-[#161724]"
            >
              {(
                [
                  { id: "all", label: `All Tools (${pdfTools.length + imageTools.length})` },
                  { id: "pdf", label: `PDF Tools (${pdfTools.length})` },
                  { id: "image", label: `Image Tools (${imageTools.length})` },
                ] as const
              ).map((tab) => {
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveTab(tab.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      selected
                        ? "bg-[#4f46e5] text-white shadow-xs"
                        : "text-[#4c516d] hover:text-[#121324] dark:text-slate-300 dark:hover:text-white"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="tool-search-input" className="sr-only">
              Search PDF tools
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#646985] dark:text-slate-400"
                aria-hidden="true"
              />
              <input
                id="tool-search-input"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search PDF or image tools (e.g. merge, compress, resize, crop, webp)..."
                className="w-full rounded-xl border border-slate-200/90 bg-white py-2.5 pr-4 pl-10.5 text-sm text-[#121324] shadow-2xs placeholder:text-[#6e738c] focus:border-[#4f46e5] focus:ring-2 focus:ring-indigo-200 focus:outline-none dark:border-indigo-400/25 dark:bg-[#161724] dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:ring-indigo-500/30"
              />
            </div>
          </div>

          {trimmedQuery.length > 0 ? (
            <ToolGrid tools={scopedTools} query={query} onClearSearch={() => setQuery("")} />
          ) : (
            <div className="space-y-8">
              {showPdf && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold tracking-wider text-[#4f46e5] uppercase dark:text-indigo-300">
                      PDF Tools
                    </h3>
                    <Link
                      href="/pdf-tools/"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#4f46e5] hover:underline dark:text-indigo-300"
                    >
                      View all tools
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                  <ToolGrid tools={pdfTools} query="" layout="six-col" />
                </div>
              )}

              {showImage && (
                <div className="space-y-3 border-t border-slate-200/70 pt-6 dark:border-indigo-400/15">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold tracking-wider text-[#2563eb] uppercase dark:text-blue-300">
                      Image Tools
                    </h3>
                    <Link
                      href="/image-tools/"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563eb] hover:underline dark:text-blue-300"
                    >
                      View all image tools
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                  <ToolGrid tools={imageTools} query="" layout="six-col" />
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
