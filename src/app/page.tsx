import Link from "next/link";
import { ChevronDown, Lock, ShieldCheck, UserCheck, Zap } from "lucide-react";
import { BentoShowcase } from "@/components/home/BentoShowcase";
import { HomepageDirectoryClient } from "@/components/home/HomepageDirectoryClient";
import { RevealOnScroll } from "@/components/motion/RevealOnScroll";
import { JsonLd } from "@/components/seo/JsonLd";
import { siteConfig } from "@/config/site";
import { getImageLaunchTools, getPdfLaunchTools, getRoadmapItems } from "@/config/tools";
import { buildOrganizationJsonLd, buildWebSiteJsonLd } from "@/lib/seo/jsonLd";
import { createPageMetadata } from "@/lib/seo/metadata";

export const metadata = createPageMetadata({
  title: `${siteConfig.name} — Free Online PDF & Image Tools (Local & Private)`,
  description: siteConfig.description,
  path: "/",
  absoluteTitle: true,
});

const TRUST_PILLARS = [
  {
    icon: Zap,
    title: "Free for essential tasks",
    description: "No daily 2-task locks, hidden watermarks, or forced upgrades on core PDF workflows.",
    tone: "text-blue-600 dark:text-blue-400",
  },
  {
    icon: Lock,
    title: "Browser-based execution",
    description: "Operations run locally inside your browser tab rather than on remote queues.",
    tone: "text-indigo-600 dark:text-indigo-400",
  },
  {
    icon: ShieldCheck,
    title: "No unnecessary uploads",
    description: "Documents stay on your device from selection to download with zero file retention.",
    tone: "text-violet-600 dark:text-violet-400",
  },
  {
    icon: UserCheck,
    title: "No account required",
    description: "Open any tool directly and get your finished document without signing up.",
    tone: "text-emerald-600 dark:text-emerald-400",
  },
] as const;

const HOMEPAGE_FAQS = [
  {
    question: "Are my PDF and image files uploaded to a server?",
    answer:
      "No. All PDF and image operations are engineered to run locally inside your browser using client-side APIs. Your files remain on your device and are never transmitted to or stored on an application server.",
  },
  {
    question: "Do I need to create an account or pay for basic PDF tools?",
    answer:
      "No registration is required. Core PDF and image tools are free to use without daily task counters.",
  },
  {
    question: "Why does Compress PDF offer two different modes?",
    answer:
      "PDFs vary widely in structure. Mode A (Structural) preserves selectable text by optimizing streams and supported embedded RGB/Grayscale JPEG images, while Mode B (Raster) flattens pages into compact JPEGs when strict size reduction is needed on scans.",
  },
  {
    question: "What happens if I open a large PDF on a phone?",
    answer:
      "To prevent mobile browser crashes, the platform detects memory-constrained devices, applies sensible file-size and page-count guardrails, and renders pages sequentially on a single recycled canvas.",
  },
] as const;

export default function HomePage() {
  const pdfTools = getPdfLaunchTools();
  const imageTools = getImageLaunchTools();
  const roadmapItems = getRoadmapItems();

  return (
    <div className="pb-12">
      <JsonLd data={buildWebSiteJsonLd()} />
      <JsonLd data={buildOrganizationJsonLd()} />

      <HomepageDirectoryClient pdfTools={pdfTools} imageTools={imageTools} />

      <div className="mx-auto max-w-7xl space-y-14 px-4 pt-8 sm:px-6 sm:space-y-16 sm:pt-12">
        {/* Contrasting Guarantees Band */}
        <RevealOnScroll>
          <section
            aria-label="Product guarantees"
            className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]"
          >
            <div className="grid divide-y divide-[var(--border-subtle)] sm:grid-cols-2 sm:divide-x lg:grid-cols-4 lg:divide-y-0">
              {TRUST_PILLARS.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="p-5 sm:p-6">
                    <Icon className={`h-4.5 w-4.5 ${item.tone}`} aria-hidden="true" />
                    <h2 className="mt-3 text-sm font-semibold text-[var(--ink-primary)]">
                      {item.title}
                    </h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-muted)]">
                      {item.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>
        </RevealOnScroll>

        {/* Bento Architecture, Privacy & Custom Format Visuals */}
        <BentoShowcase />

        {/* Planned Roadmap Strip */}
        <RevealOnScroll>
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-6 sm:p-8">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-lg font-semibold tracking-[-0.02em] text-[var(--ink-primary)]">
                  Planned Next Phases
                </h2>
                <p className="mt-1 text-sm text-[var(--ink-muted)]">
                  Modular architecture prepared for upcoming client-side PDF inspection, media,
                  and developer utilities.
                </p>
              </div>
              <Link
                href="/about/#roadmap"
                className="text-sm font-semibold text-[var(--accent)] hover:text-[var(--accent-hover)] hover:underline"
              >
                View full roadmap →
              </Link>
            </div>

            <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {roadmapItems.map((item) => (
                <li
                  key={item.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-sm transition-colors hover:border-[var(--accent-border)]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--ink-primary)]">{item.name}</span>
                    <span className="rounded border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--accent)]">
                      {item.releasePhase}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-muted)]">
                    {item.shortDescription}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        </RevealOnScroll>

        {/* Editorial Asymmetric FAQ */}
        <RevealOnScroll>
          <section className="grid gap-8 border-t border-[var(--border-subtle)] pt-10 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <h2 className="text-xl font-bold tracking-[-0.02em] text-[var(--ink-primary)]">
                Frequently Asked Questions
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
                Clear answers on browser privacy, memory limits, and file compression behavior.
              </p>
              <p className="mt-4 text-xs text-[var(--ink-muted)]">
                Browse practical tutorials in{" "}
                <Link
                  href="/guides/"
                  className="font-semibold text-[var(--accent)] hover:underline"
                >
                  FilesDad Guides
                </Link>{" "}
                or{" "}
                <Link
                  href="/contact/"
                  className="font-semibold text-[var(--accent)] hover:underline"
                >
                  contact support
                </Link>
                .
              </p>
            </div>

            <div className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 lg:col-span-8">
              {HOMEPAGE_FAQS.map((faq, index) => (
                <details key={faq.question} open={index === 0} className="group py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-[var(--ink-primary)] [&::-webkit-details-marker]:hidden">
                    <span>{faq.question}</span>
                    <ChevronDown
                      className="h-4 w-4 shrink-0 text-[var(--ink-muted)] transition-transform duration-150 group-open:rotate-180 group-open:text-[var(--accent)]"
                      aria-hidden="true"
                    />
                  </summary>
                  <p className="mt-2.5 pr-6 text-sm leading-relaxed text-[var(--ink-muted)]">
                    {faq.answer}
                  </p>
                </details>
              ))}
            </div>
          </section>
        </RevealOnScroll>
      </div>
    </div>
  );
}
