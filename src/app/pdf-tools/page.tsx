import Link from "next/link";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { ToolDirectoryClient } from "@/components/home/ToolDirectoryClient";
import { JsonLd } from "@/components/seo/JsonLd";
import { siteConfig } from "@/config/site";
import { getPdfLaunchTools } from "@/config/tools";
import { buildCollectionPageJsonLd } from "@/lib/seo/jsonLd";
import { createPageMetadata } from "@/lib/seo/metadata";

const HUB_DESCRIPTION = `Browse free browser-based PDF tools on ${siteConfig.name}. Merge, split, compress, rotate, and convert PDFs locally with zero server uploads or registration.`;

export const metadata = createPageMetadata({
  title: "PDF Tools — Merge, Split, Compress & Convert",
  description: HUB_DESCRIPTION,
  path: "/pdf-tools/",
});

const TOOL_COMPARISON = [
  {
    name: "Merge PDF",
    href: "/merge-pdf/",
    bestFor: "Combining invoices, reports, or scans into one ordered PDF",
    textPreserved: "Yes (lossless page copy)",
    output: "Single .pdf",
  },
  {
    name: "Split PDF",
    href: "/split-pdf/",
    bestFor: "Extracting selected pages or dividing a PDF into range groups",
    textPreserved: "Yes (lossless page copy)",
    output: ".pdf or .zip",
  },
  {
    name: "Compress PDF",
    href: "/compress-pdf/",
    bestFor: "Shrinking oversized PDFs with Structural (Mode A) or Raster (Mode B)",
    textPreserved: "Mode A: Yes · Mode B: No",
    output: "Single .pdf",
  },
  {
    name: "JPG to PDF",
    href: "/jpg-to-pdf/",
    bestFor: "Packaging JPG or PNG photos into A4, Letter, or Fit-sized pages",
    textPreserved: "Image-based PDF",
    output: "Single .pdf",
  },
  {
    name: "PDF to JPG",
    href: "/pdf-to-jpg/",
    bestFor: "Exporting PDF pages as JPG images for slides or web uploads",
    textPreserved: "Raster image output",
    output: ".jpg or .zip",
  },
  {
    name: "Rotate PDF",
    href: "/rotate-pdf/",
    bestFor: "Fixing sideways or upside-down pages individually or all at once",
    textPreserved: "Yes (lossless rotation)",
    output: "Single .pdf",
  },
  {
    name: "PDF Information",
    href: "/pdf-info/",
    bestFor: "Inspecting page count, paper size (Letter/A4), version, encryption, & metadata",
    textPreserved: "Read-only inspection",
    output: "On-screen report",
  },
] as const;

export default function PdfToolsPage() {
  const pdfTools = getPdfLaunchTools();

  return (
    <div className="space-y-10">
      <JsonLd
        data={buildCollectionPageJsonLd({
          name: `PDF Tools — ${siteConfig.name}`,
          description: HUB_DESCRIPTION,
          path: "/pdf-tools/",
          items: pdfTools.map((t) => ({ name: t.name, path: t.slug })),
        })}
      />
      <div>
        <Breadcrumbs items={[{ label: "PDF Tools" }]} currentPath="/pdf-tools/" />
        <h1 className="text-3xl font-bold tracking-[-0.025em] text-[var(--ink-primary)] sm:text-4xl">
          PDF Tools
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--ink-muted)] sm:text-base">
          Essential PDF utilities engineered to run entirely inside your web browser: Merge, Split,
          Compress, JPG to PDF, PDF to JPG, Rotate PDF, and PDF Information.
        </p>
      </div>

      <ToolDirectoryClient tools={pdfTools} />

      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
        <h2 className="text-base font-semibold tracking-tight text-[var(--ink-primary)]">
          Quick Tool Comparison
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-xs font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                <th className="py-2.5 pr-4">Tool</th>
                <th className="py-2.5 pr-4">Best For</th>
                <th className="py-2.5 pr-4">Text Preserved?</th>
                <th className="py-2.5">Output</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] text-[var(--ink-secondary)]">
              {TOOL_COMPARISON.map((row) => (
                <tr key={row.href}>
                  <td className="py-3 pr-4 font-semibold">
                    <Link href={row.href} className="text-[var(--accent)] hover:underline">
                      {row.name}
                    </Link>
                  </td>
                  <td className="py-3 pr-4">{row.bestFor}</td>
                  <td className="py-3 pr-4">{row.textPreserved}</td>
                  <td className="py-3 font-mono text-xs">{row.output}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
        <h2 className="text-base font-semibold tracking-tight text-[var(--ink-primary)]">
          Technical Transparency on Browser PDF Processing
        </h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-[var(--ink-muted)]">
          <li>
            <strong>Structural operations</strong> (merge, split, rotate, JPG-to-PDF) run cleanly
            in memory without uploading files.
          </li>
          <li>
            <strong>PDF compression</strong> separates experimental structural/embedded-image
            optimization (which preserves selectable text where possible) from lossy page
            rasterization (which flattens pages into images for scans).
          </li>
          <li>
            <strong>Encrypted PDFs</strong> cannot be unlocked without the user&apos;s password and
            are clearly rejected rather than silently failing.
          </li>
        </ul>
        <div className="mt-4 flex flex-wrap gap-4 text-xs font-medium">
          <Link href="/image-tools/" className="text-[var(--accent-blue)] hover:underline">
            Explore Image Tools →
          </Link>
          <Link href="/guides/" className="text-[var(--accent)] hover:underline">
            Read PDF Optimization Guides →
          </Link>
        </div>
      </section>
    </div>
  );
}
