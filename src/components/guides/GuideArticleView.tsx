import Link from "next/link";
import { ArrowRight, BookOpen, Clock, ShieldCheck } from "lucide-react";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { getRelatedGuides, type GuideDefinition } from "@/config/guides";
import { buildArticleJsonLd } from "@/lib/seo/jsonLd";

export function GuideArticleView({ guide }: { readonly guide: GuideDefinition }) {
  const relatedGuides = getRelatedGuides(guide);

  return (
    <article className="mx-auto max-w-4xl space-y-10">
      <JsonLd
        data={buildArticleJsonLd({
          headline: guide.title,
          description: guide.description,
          path: guide.path,
          datePublished: guide.datePublished,
          dateModified: guide.dateModified,
        })}
      />

      <header className="space-y-4 border-b border-[var(--border-subtle)] pb-8">
        <Breadcrumbs
          items={[{ label: "Guides", href: "/guides/" }, { label: guide.title }]}
          currentPath={guide.path}
        />

        <div className="flex flex-wrap items-center gap-2.5 text-xs text-[var(--ink-muted)]">
          <span className="rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2.5 py-0.5 font-semibold text-[var(--accent)]">
            {guide.category}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            {guide.readingTime}
          </span>
          <span>Updated {guide.dateModified}</span>
        </div>

        <h1 className="text-3xl font-bold tracking-[-0.025em] text-[var(--ink-primary)] sm:text-4xl">
          {guide.title}
        </h1>

        <p className="text-base leading-relaxed text-[var(--ink-muted)]">{guide.description}</p>
      </header>

      {/* Key Takeaways */}
      <section className="rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] p-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-sm font-semibold tracking-tight text-[var(--ink-primary)]">
          <BookOpen className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
          Key Takeaways
        </h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-[var(--ink-secondary)]">
          {guide.keyTakeaways.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>

      {/* Main Article Sections */}
      <div className="space-y-8">
        {guide.sections.map((section) => (
          <section key={section.heading} className="space-y-3">
            <h2 className="text-xl font-bold tracking-tight text-[var(--ink-primary)]">
              {section.heading}
            </h2>
            {section.paragraphs.map((paragraph) => (
              <p
                key={paragraph}
                className="text-[15px] leading-relaxed text-[var(--ink-secondary)]"
              >
                {paragraph}
              </p>
            ))}
            {section.bullets && section.bullets.length > 0 && (
              <ul className="list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-[var(--ink-secondary)]">
                {section.bullets.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
              </ul>
            )}
            {section.toolLink && (
              <div className="pt-1">
                <Link
                  href={section.toolLink.href}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--accent-border)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--accent)] transition-colors hover:bg-[var(--accent-soft)]"
                >
                  {section.toolLink.label}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            )}
          </section>
        ))}
      </div>

      {/* Browser Privacy Callout */}
      <aside className="flex items-start gap-3 rounded-xl border border-[var(--status-success-border)] bg-[var(--status-success-bg)] p-4 text-xs leading-relaxed text-[var(--status-success-ink)]">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <p>
          Every FilesDad PDF and Image tool linked in this guide executes directly inside your
          browser tab—no account signup and zero file uploads to remote servers.
        </p>
      </aside>

      {/* Related Tools */}
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
        <h2 className="text-base font-semibold tracking-tight text-[var(--ink-primary)]">
          Relevant FilesDad Tools
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {guide.relatedToolLinks.map((tool) => (
            <Link
              key={tool.href}
              href={tool.href}
              className="group flex flex-col justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]"
            >
              <div>
                <p className="text-sm font-semibold text-[var(--ink-primary)]">{tool.name}</p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">
                  {tool.description}
                </p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)]">
                Open tool
                <ArrowRight
                  className="h-3 w-3 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Related Guides */}
      {relatedGuides.length > 0 && (
        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold tracking-tight text-[var(--ink-primary)]">
              Related Guides
            </h2>
            <Link
              href="/guides/"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline"
            >
              All guides
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {relatedGuides.map((rel) => (
              <Link
                key={rel.slug}
                href={rel.path}
                className="group flex flex-col justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]"
              >
                <div>
                  <span className="text-[11px] font-semibold tracking-wider text-[var(--accent)] uppercase">
                    {rel.category}
                  </span>
                  <p className="mt-1 text-sm font-semibold text-[var(--ink-primary)]">{rel.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">
                    {rel.description}
                  </p>
                </div>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)]">
                  Read guide
                  <ArrowRight
                    className="h-3 w-3 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
