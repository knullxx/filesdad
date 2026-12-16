import Link from "next/link";
import { ArrowUpRight, Bug, Mail, ShieldCheck } from "lucide-react";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { siteConfig } from "@/config/site";
import { buildOrganizationJsonLd } from "@/lib/seo/jsonLd";
import { createPageMetadata } from "@/lib/seo/metadata";

export const metadata = createPageMetadata({
  title: "Contact",
  description: `Contact ${siteConfig.name} directly at ${siteConfig.contactEmail} for bug reports, feature requests, or privacy questions.`,
  path: "/contact/",
});

export default function ContactPage() {
  const emailHref = `mailto:${siteConfig.contactEmail}`;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <JsonLd data={buildOrganizationJsonLd()} />

      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8">
        <Breadcrumbs items={[{ label: "Contact" }]} currentPath="/contact/" />
        <h1 className="text-3xl font-bold tracking-[-0.025em] text-[var(--ink-primary)]">
          Contact {siteConfig.name}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[var(--ink-muted)] sm:text-base">
          Need help with a tool, spotted a PDF rendering issue, or have a privacy question? Reach us
          directly by email—no contact forms, accounts, or ticketing trackers required.
        </p>

        <div className="mt-6 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                <Mail className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                <span>Official Support Email</span>
              </div>
              <p className="mt-2">
                <a
                  href={emailHref}
                  className="font-mono text-base font-semibold text-[var(--accent)] underline-offset-4 hover:underline sm:text-lg"
                >
                  {siteConfig.contactEmail}
                </a>
              </p>
            </div>

            <a
              href={emailHref}
              className="btn-brand-gradient inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-lg px-4.5 py-2.5 text-sm font-semibold"
            >
              Send email
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>

          <p className="mt-4 border-t border-[var(--border-subtle)] pt-4 text-xs leading-relaxed text-[var(--ink-muted)]">
            For your security, please do not attach sensitive PDFs, contracts, or personal identity
            documents unless specifically needed for troubleshooting a reproducible bug.
          </p>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
              <Bug className="h-4 w-4 text-[var(--ink-secondary)]" aria-hidden="true" />
              <span>Bug Reports &amp; Feedback</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[var(--ink-muted)]">
              Helpful details include which PDF tool you used, your browser and operating system,
              approximate file size or page count, and any on-screen error message.
            </p>
          </div>

          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
              <ShieldCheck
                className="h-4 w-4 text-[var(--status-success-ink)]"
                aria-hidden="true"
              />
              <span>Privacy &amp; File Handling</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[var(--ink-muted)]">
              All PDF operations run locally inside your browser with zero server uploads. Review
              our{" "}
              <Link
                href="/privacy-policy/"
                className="font-medium text-[var(--accent)] underline-offset-2 hover:underline"
              >
                Privacy Policy
              </Link>{" "}
              for technical details.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
