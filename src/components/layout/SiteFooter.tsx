import Link from "next/link";
import { Mail, ShieldCheck } from "lucide-react";
import { FilesDadMark } from "@/components/brand/FilesDadMark";
import { siteConfig } from "@/config/site";
import { getImageLaunchTools, getPdfLaunchTools } from "@/config/tools";

export function SiteFooter() {
  const year = new Date().getFullYear();
  const pdfTools = getPdfLaunchTools();
  const imageTools = getImageLaunchTools();

  return (
    <footer className="relative overflow-hidden border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)]">
      <div
        aria-hidden="true"
        className="h-0.5 w-full bg-gradient-to-r from-blue-500/60 via-indigo-500/70 to-violet-500/60"
      />
      <div className="dot-texture pointer-events-none absolute inset-0 opacity-35 [mask-image:linear-gradient(to_bottom,black,transparent)]" />

      <div className="relative mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-5">
          <div className="sm:col-span-2 lg:col-span-1">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 text-[var(--ink-primary)] transition-opacity hover:opacity-90"
            >
              <FilesDadMark className="h-8 w-8 shrink-0" />
              <span className="text-base font-bold tracking-tight">{siteConfig.name}</span>
            </Link>
            <p className="mt-3 text-sm leading-relaxed text-[var(--ink-muted)]">
              {siteConfig.tagline}
            </p>
            <p className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-2.5 py-1 text-xs font-medium text-[var(--status-success-ink)]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Files stay in your browser
            </p>
          </div>

          <div>
            <h2 className="text-xs font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
              PDF Tools
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              {pdfTools.map((tool) => (
                <li key={tool.id}>
                  <Link
                    href={tool.slug}
                    className="text-[var(--ink-muted)] transition-colors hover:text-[var(--accent)]"
                  >
                    {tool.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
              Image Tools
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              {imageTools.map((tool) => (
                <li key={tool.id}>
                  <Link
                    href={tool.slug}
                    className="text-[var(--ink-muted)] transition-colors hover:text-[var(--accent-blue)]"
                  >
                    {tool.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
              Platform
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link
                  href="/pdf-tools/"
                  className="text-[var(--ink-muted)] transition-colors hover:text-[var(--accent)]"
                >
                  PDF Tools Hub
                </Link>
              </li>
              <li>
                <Link
                  href="/image-tools/"
                  className="text-[var(--ink-muted)] transition-colors hover:text-[var(--accent-blue)]"
                >
                  Image Tools Hub
                </Link>
              </li>
              <li>
                <Link
                  href="/guides/"
                  className="text-[var(--ink-muted)] transition-colors hover:text-[var(--accent)]"
                >
                  Guides
                </Link>
              </li>
              <li>
                <Link
                  href="/about/"
                  className="text-[var(--ink-muted)] transition-colors hover:text-[var(--accent)]"
                >
                  About &amp; Roadmap
                </Link>
              </li>
              <li>
                <Link
                  href="/contact/"
                  className="text-[var(--ink-muted)] transition-colors hover:text-[var(--accent)]"
                >
                  Contact
                </Link>
              </li>
              <li>
                <a
                  href={`mailto:${siteConfig.contactEmail}`}
                  className="inline-flex items-center gap-1.5 font-medium text-[var(--accent)] transition-colors hover:text-[var(--accent-hover)] hover:underline"
                >
                  <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{siteConfig.contactEmail}</span>
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
              Privacy &amp; Legal
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link
                  href="/privacy-policy/"
                  className="text-[var(--ink-muted)] transition-colors hover:text-[var(--accent)]"
                >
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link
                  href="/terms-of-service/"
                  className="text-[var(--ink-muted)] transition-colors hover:text-[var(--accent)]"
                >
                  Terms of Service
                </Link>
              </li>
            </ul>
            <p className="mt-4 text-xs leading-relaxed text-[var(--ink-muted)]">
              Static edge delivery with client-side execution. Zero accounts and zero server file
              storage.
            </p>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-[var(--border-subtle)] pt-6 text-xs text-[var(--ink-muted)] sm:flex-row sm:items-center">
          <p>
            © {year} {siteConfig.name}. All rights reserved.
          </p>
          <p>Browser-native PDF &amp; Image utilities · Built for privacy</p>
        </div>
      </div>
    </footer>
  );
}
