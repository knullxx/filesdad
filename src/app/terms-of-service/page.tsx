import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { siteConfig } from "@/config/site";
import { createPageMetadata } from "@/lib/seo/metadata";

export const metadata = createPageMetadata({
  title: "Terms of Service",
  description: `Read the Terms of Service for using free, browser-local PDF and image utilities on ${siteConfig.name}, including user backups and service scope.`,
  path: "/terms-of-service/",
});

export default function TermsOfServicePage() {
  return (
    <article className="mx-auto max-w-3xl space-y-6 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8">
      <Breadcrumbs items={[{ label: "Terms of Service" }]} currentPath="/terms-of-service/" />
      <h1 className="text-3xl font-bold tracking-[-0.025em] text-[var(--ink-primary)]">
        Terms of Service
      </h1>
      <p className="text-xs text-[var(--ink-muted)]">Last updated: December 15, 2026</p>

      <section className="space-y-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
        <h2 className="text-base font-semibold text-[var(--ink-primary)]">1. Service Description</h2>
        <p>
          {siteConfig.name} provides free, browser-executed PDF and image utilities on an &ldquo;as
          is&rdquo; and &ldquo;as available&rdquo; basis. Because processing relies on your local
          browser and device memory, performance and supported file sizes depend on your hardware.
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
        <h2 className="text-base font-semibold text-[var(--ink-primary)]">
          2. User Responsibility & Backups
        </h2>
        <p>
          You are solely responsible for the files you process and for keeping backups of original
          documents. Always verify output files—especially compressed or rasterized PDFs—before
          submitting them to official portals or discarding originals.
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
        <h2 className="text-base font-semibold text-[var(--ink-primary)]">3. Acceptable Use</h2>
        <p>
          You agree not to use this website for unlawful purposes, automated scraping that degrades
          availability, or attempts to bypass browser security controls.
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
        <h2 className="text-base font-semibold text-[var(--ink-primary)]">
          4. Limitation of Liability
        </h2>
        <p>
          To the maximum extent permitted by law, {siteConfig.name} and its operators shall not be
          liable for any indirect, incidental, or consequential damages, data loss, or missed
          deadlines arising from your use of these tools.
        </p>
      </section>
    </article>
  );
}
