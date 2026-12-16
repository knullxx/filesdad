import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { siteConfig } from "@/config/site";
import { createPageMetadata } from "@/lib/seo/metadata";

export const metadata = createPageMetadata({
  title: "Privacy Policy",
  description: `Learn how ${siteConfig.name} keeps PDF and image files private in browser memory with zero server uploads, no file retention, and minimal telemetry.`,
  path: "/privacy-policy/",
});

export default function PrivacyPolicyPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-6 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8">
      <Breadcrumbs items={[{ label: "Privacy Policy" }]} currentPath="/privacy-policy/" />
      <h1 className="text-3xl font-bold tracking-[-0.025em] text-[var(--ink-primary)]">
        Privacy Policy
      </h1>
      <p className="text-xs text-[var(--ink-muted)]">Last updated: December 15, 2026</p>

      <section className="space-y-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
        <h2 className="text-base font-semibold text-[var(--ink-primary)]">
          1. Local Browser File Processing
        </h2>
        <p>
          {siteConfig.name} processes PDF and input image files directly within your web browser
          using client-side JavaScript and standard browser APIs. Your files are not uploaded to,
          processed on, or stored by our servers.
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
        <h2 className="text-base font-semibold text-[var(--ink-primary)]">
          2. No File Retention or Logging
        </h2>
        <p>
          We do not inspect, log, or retain file contents, filenames, or document metadata. Temporary
          browser object URLs created for downloads are revoked when you reset a tool, remove a
          file, or leave the page.
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
        <h2 className="text-base font-semibold text-[var(--ink-primary)]">
          3. Hosting & Future Advertising Disclosure
        </h2>
        <p>
          Static website assets are served via edge CDN infrastructure, which may generate standard
          HTTP access logs (such as IP address, user agent, and requested page URL) for security and
          reliability. If advertising (such as Google AdSense) is introduced in the future, this
          policy and any required cookie consent notices will be updated prior to activation.
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
        <h2 className="text-base font-semibold text-[var(--ink-primary)]">4. Contact</h2>
        <p>
          Questions regarding privacy can be directed to{" "}
          <a
            href={`mailto:${siteConfig.contactEmail}`}
            className="font-medium text-[var(--accent)] hover:underline"
          >
            {siteConfig.contactEmail}
          </a>
          .
        </p>
      </section>
    </article>
  );
}
