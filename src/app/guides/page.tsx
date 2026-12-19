import Link from "next/link";
import { ArrowRight, BookOpen, Clock } from "lucide-react";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { GUIDES } from "@/config/guides";
import { siteConfig } from "@/config/site";
import { buildCollectionPageJsonLd } from "@/lib/seo/jsonLd";
import { createPageMetadata } from "@/lib/seo/metadata";

const HUB_DESCRIPTION = `Practical PDF and image formatting guides on ${siteConfig.name}. Learn how to hit 500 KB limits, choose US Letter vs A4, pick WebP/PNG/JPG, and protect privacy.`;

export const metadata = createPageMetadata({
  title: "PDF & Image Guides — Practical Tutorials",
  description: HUB_DESCRIPTION,
  path: "/guides/",
});

export default function GuidesHubPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-10">
      <JsonLd
        data={buildCollectionPageJsonLd({
          name: `Guides — ${siteConfig.name}`,
          description: HUB_DESCRIPTION,
          path: "/guides/",
          items: GUIDES.map((g) => ({ name: g.title, path: g.path })),
        })}
      />

      <div>
        <Breadcrumbs items={[{ label: "Guides" }]} currentPath="/guides/" />
        <h1 className="text-3xl font-bold tracking-[-0.025em] text-[var(--ink-primary)] sm:text-4xl">
          PDF &amp; Image Guides
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--ink-muted)] sm:text-base">
          Clear, practical tutorials covering file size limits, US Letter vs A4 sizing, image format
          trade-offs, and browser-local document privacy.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {GUIDES.map((guide) => (
          <Link
            key={guide.slug}
            href={guide.path}
            className="group flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 transition-all duration-150 hover:border-[var(--accent-border)] hover:bg-[var(--bg-hover)]"
          >
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
                <span className="rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2.5 py-0.5 font-semibold text-[var(--accent)]">
                  {guide.category}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  {guide.readingTime}
                </span>
              </div>

              <h2 className="mt-3 text-lg font-bold tracking-tight text-[var(--ink-primary)] group-hover:text-[var(--accent)]">
                {guide.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
                {guide.description}
              </p>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-xs font-semibold text-[var(--accent)]">
              <span className="inline-flex items-center gap-1.5">
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                Read guide
              </span>
              <ArrowRight
                className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </div>
          </Link>
        ))}
      </div>

      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-6">
        <h2 className="text-base font-semibold tracking-tight text-[var(--ink-primary)]">
          Ready to work on your files?
        </h2>
        <p className="mt-1.5 text-sm text-[var(--ink-muted)]">
          Jump straight into our local browser toolkits with zero account registration or server
          uploads.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link
            href="/pdf-tools/"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--btn-primary-bg)] px-4 py-2 text-xs font-semibold text-[var(--btn-primary-text)] transition-colors hover:bg-[var(--btn-primary-hover)]"
          >
            Browse PDF Tools
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <Link
            href="/image-tools/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-hover)]"
          >
            Browse Image Tools
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
