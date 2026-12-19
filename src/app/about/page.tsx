import Link from "next/link";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { siteConfig } from "@/config/site";
import { getRoadmapItems } from "@/config/tools";
import { buildOrganizationJsonLd } from "@/lib/seo/jsonLd";
import { createPageMetadata } from "@/lib/seo/metadata";

export const metadata = createPageMetadata({
  title: "About & Product Roadmap",
  description: `Learn how ${siteConfig.name} processes PDF and image files locally in your browser with zero server uploads, and explore our product roadmap.`,
  path: "/about/",
});

export default function AboutPage() {
  const roadmapItems = getRoadmapItems();

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <JsonLd data={buildOrganizationJsonLd()} />
      <div>
        <Breadcrumbs items={[{ label: "About & Roadmap" }]} currentPath="/about/" />
        <h1 className="text-3xl font-bold tracking-[-0.025em] text-[var(--ink-primary)]">
          About {siteConfig.name}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[var(--ink-muted)]">
          {siteConfig.name} is built as a fast, reliable, and privacy-respecting online file utility
          platform. Rather than uploading sensitive documents to third-party servers, our tools
          execute directly inside your browser whenever technically possible.
        </p>
      </div>

      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
        <h2 className="text-lg font-semibold tracking-tight text-[var(--ink-primary)]">
          Engineering Principles
        </h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-[var(--ink-muted)]">
          <li>
            <strong className="text-[var(--ink-primary)]">No unnecessary server uploads:</strong> All
            PDF and Image operations run locally on your device.
          </li>
          <li>
            <strong className="text-[var(--ink-primary)]">Honest capabilities:</strong> We clearly
            distinguish lossless structural edits from lossy rasterization and never promise
            impossible compression targets.
          </li>
          <li>
            <strong className="text-[var(--ink-primary)]">Mobile stability:</strong> Sequential
            canvas processing and strict memory guardrails protect phones and tablets from browser
            tab crashes.
          </li>
          <li>
            <strong className="text-[var(--ink-primary)]">Zero registration:</strong> No accounts, no
            daily 2-task locks, and no deceptive download buttons.
          </li>
        </ul>
      </section>

      <section id="roadmap" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
        <h2 className="text-lg font-semibold tracking-tight text-[var(--ink-primary)]">
          Product Roadmap
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
          Both our PDF suite and Image suite run locally in the browser alongside practical{" "}
          <Link href="/guides/" className="font-medium text-[var(--accent)] hover:underline">
            formatting guides
          </Link>
          , with additional media and developer utilities planned next.
        </p>

        <div className="mt-4 space-y-3">
          <div className="rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] p-4">
            <p className="text-xs font-semibold tracking-wider text-[var(--accent)] uppercase">
              Live · PDF &amp; Image Suites (16 Tools)
            </p>
            <p className="mt-1 text-sm text-[var(--ink-secondary)]">
              Merge, Split, Compress, JPG to PDF, PDF to JPG, Rotate PDF, PDF Information · JPG to
              PNG, Compress Image, Compress Image to KB, Resize Image, Crop Image, PNG/JPG to WebP,
              Flip &amp; Rotate, Image Metadata &amp; EXIF, and Passport Photo Resizer.
            </p>
          </div>

          {roadmapItems.map((item) => (
            <div
              key={item.id}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-[var(--ink-primary)]">{item.name}</p>
                <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-xs text-[var(--ink-muted)]">
                  {item.releasePhase}
                </span>
              </div>
              <p className="mt-1 text-sm text-[var(--ink-muted)]">{item.shortDescription}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
