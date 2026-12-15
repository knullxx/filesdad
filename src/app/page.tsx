import Link from "next/link";
import { ArrowRight, CheckCircle2, Cpu, Lock, Zap } from "lucide-react";
import { ToolDirectoryClient } from "@/components/home/ToolDirectoryClient";
import { JsonLd } from "@/components/seo/JsonLd";
import { siteConfig } from "@/config/site";
import { getPdfLaunchTools, getRoadmapItems } from "@/config/tools";
import { buildOrganizationJsonLd, buildWebSiteJsonLd } from "@/lib/seo/jsonLd";
import { createPageMetadata } from "@/lib/seo/metadata";

export const metadata = createPageMetadata({
  title: `${siteConfig.name} — Free Online PDF Tools (Local & Private)`,
  description: siteConfig.description,
  path: "/",
  absoluteTitle: true,
});

const HOMEPAGE_FAQS = [
  {
    question: "Are my PDF files uploaded to a server?",
    answer:
      "No. All PDF operations are engineered to run locally inside your browser using client-side APIs. Your documents remain on your device and are never transmitted to or stored on an application server.",
  },
  {
    question: "Do I need to create an account or pay for basic PDF tools?",
    answer:
      "No registration is required. Core PDF tools are free to use without daily task counters.",
  },
  {
    question: "Why does Compress PDF offer two different modes?",
    answer:
      "PDFs vary widely in structure. Structural optimization preserves selectable text by optimizing streams and supported embedded RGB/Grayscale images, while rasterization flattens pages into compact JPEGs when strict size reduction is required on scans.",
  },
  {
    question: "What happens if I open a huge PDF on a phone?",
    answer:
      "To prevent mobile browser crashes, the platform detects memory-constrained devices, applies sensible file-size and page-count guardrails, and renders pages sequentially on a single recycled canvas.",
  },
] as const;

export default function HomePage() {
  const pdfTools = getPdfLaunchTools();
  const roadmapItems = getRoadmapItems();

  return (
    <div className="space-y-14">
      <JsonLd data={buildWebSiteJsonLd()} />
      <JsonLd data={buildOrganizationJsonLd()} />
      {/* Hero */}
      <section className="rounded-xl border border-slate-200 bg-white px-6 py-10 sm:px-10 sm:py-14">
        <div className="max-w-3xl">
          <p className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800">
            PDF-First Launch · Local Browser Processing
          </p>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            Free Online File Tools
          </h1>
          <p className="mt-4 text-base leading-relaxed text-slate-600 sm:text-lg">
            {siteConfig.tagline} No installation, no registration, and no server uploads.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link
              href="/pdf-tools/"
              className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-800"
            >
              Explore PDF tools
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/about/"
              className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              How local processing works
            </Link>
          </div>
        </div>
      </section>

      {/* Searchable Tool Directory */}
      <section id="tools" className="space-y-5">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              v1.0 PDF Tools Suite
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              All six core PDF tools are live: Merge, Split, Compress, JPG to PDF, PDF to JPG, and
              Rotate PDF.
            </p>
          </div>
          <Link
            href="/pdf-tools/"
            className="text-sm font-medium text-blue-700 hover:text-blue-800"
          >
            View PDF hub →
          </Link>
        </div>

        <ToolDirectoryClient tools={pdfTools} />
      </section>

      {/* Privacy & Architecture */}
      <section className="grid gap-4 md:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <Lock className="h-5 w-5 text-blue-700" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-slate-900">Stays on Your Device</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            Files are validated by binary signature and processed inside browser memory. Nothing is
            uploaded to remote storage.
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <Cpu className="h-5 w-5 text-blue-700" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-slate-900">Mobile Memory Safeguards</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            Sequential page rendering, clamped canvas resolution, cancellation support, and strict
            ObjectURL cleanup prevent mobile tab crashes.
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <Zap className="h-5 w-5 text-blue-700" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-slate-900">Honest Output Metrics</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            Clear before-and-after byte sizes with realistic compression disclosures—no fake
            progress bars or inflated savings claims.
          </p>
        </div>
      </section>

      {/* How it works */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 sm:p-8">
        <h2 className="text-xl font-bold tracking-tight text-slate-900">How It Works</h2>
        <div className="mt-5 grid gap-6 sm:grid-cols-3">
          <div>
            <p className="font-mono text-xs font-semibold text-blue-700 uppercase">Step 01</p>
            <h3 className="mt-1 text-base font-semibold text-slate-900">Select & Validate</h3>
            <p className="mt-1.5 text-sm text-slate-600">
              Drop your PDF or images. The browser checks real binary file headers and device memory
              limits before processing starts.
            </p>
          </div>
          <div>
            <p className="font-mono text-xs font-semibold text-blue-700 uppercase">Step 02</p>
            <h3 className="mt-1 text-base font-semibold text-slate-900">Configure & Run Locally</h3>
            <p className="mt-1.5 text-sm text-slate-600">
              Choose page order, ranges, rotation, or compression mode. Cancel anytime while
              progress updates in real time.
            </p>
          </div>
          <div>
            <p className="font-mono text-xs font-semibold text-blue-700 uppercase">Step 03</p>
            <h3 className="mt-1 text-base font-semibold text-slate-900">Download & Release</h3>
            <p className="mt-1.5 text-sm text-slate-600">
              Save your output directly from browser memory. Temporary object URLs and canvas buffers
              are cleared on reset or navigation.
            </p>
          </div>
        </div>
      </section>

      {/* Post-Launch Roadmap Preview */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900">
              Planned Next Phases
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Built to expand cleanly after the PDF core launches and passes QA.
            </p>
          </div>
          <Link
            href="/about/#roadmap"
            className="text-sm font-medium text-blue-700 hover:text-blue-800"
          >
            View full roadmap →
          </Link>
        </div>

        <ul className="mt-5 grid gap-3 sm:grid-cols-3">
          {roadmapItems.map((item) => (
            <li
              key={item.id}
              className="rounded-md border border-slate-200 bg-slate-50/70 p-4 text-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900">{item.name}</span>
                <span className="rounded bg-slate-200 px-2 py-0.5 font-mono text-[11px] text-slate-700">
                  {item.releasePhase}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                {item.shortDescription}
              </p>
            </li>
          ))}
        </ul>
      </section>

      {/* FAQ */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 sm:p-8">
        <h2 className="text-xl font-bold tracking-tight text-slate-900">
          Frequently Asked Questions
        </h2>
        <dl className="mt-4 divide-y divide-slate-200">
          {HOMEPAGE_FAQS.map((faq) => (
            <div key={faq.question} className="py-4 first:pt-0 last:pb-0">
              <dt className="flex items-start gap-2 text-sm font-semibold text-slate-900">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-blue-700"
                  aria-hidden="true"
                />
                <span>{faq.question}</span>
              </dt>
              <dd className="mt-1.5 pl-6 text-sm leading-relaxed text-slate-600">{faq.answer}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
