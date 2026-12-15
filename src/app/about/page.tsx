import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { siteConfig } from "@/config/site";
import { getRoadmapItems } from "@/config/tools";
import { buildOrganizationJsonLd } from "@/lib/seo/jsonLd";
import { createPageMetadata } from "@/lib/seo/metadata";

export const metadata = createPageMetadata({
  title: "About & Product Roadmap",
  description: `Learn how ${siteConfig.name} processes PDF files locally in your browser and explore our upcoming v1.1 image and media roadmap.`,
  path: "/about/",
});

export default function AboutPage() {
  const roadmapItems = getRoadmapItems();

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <JsonLd data={buildOrganizationJsonLd()} />
      <div>
        <Breadcrumbs items={[{ label: "About & Roadmap" }]} currentPath="/about/" />
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          About {siteConfig.name}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-slate-600">
          {siteConfig.name} is built as a fast, reliable, and privacy-respecting online file utility
          platform. Rather than uploading sensitive documents to third-party servers, our tools
          execute directly inside your browser whenever technically possible.
        </p>
      </div>

      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="text-xl font-semibold text-slate-900">Engineering Principles</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-600">
          <li>
            <strong>No unnecessary server uploads:</strong> All v1.0 PDF operations run locally on
            your device.
          </li>
          <li>
            <strong>Honest capabilities:</strong> We clearly distinguish lossless structural edits
            from lossy rasterization and never promise impossible compression targets.
          </li>
          <li>
            <strong>Mobile stability:</strong> Sequential canvas processing and strict memory
            guardrails protect phones and tablets from browser tab crashes.
          </li>
          <li>
            <strong>Zero registration:</strong> No accounts, no daily 2-task locks, and no deceptive
            download buttons.
          </li>
        </ul>
      </section>

      <section id="roadmap" className="rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="text-xl font-semibold text-slate-900">Product Roadmap</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Our launch focuses exclusively on core PDF workflows before expanding into image, media,
          and developer utilities.
        </p>

        <div className="mt-4 space-y-3">
          <div className="rounded-md border border-blue-200 bg-blue-50/60 p-4">
            <p className="text-xs font-semibold tracking-wider text-blue-800 uppercase">
              v1.0 · PDF-First Launch
            </p>
            <p className="mt-1 text-sm text-slate-700">
              Merge PDF, Split PDF, Compress PDF, JPG to PDF, PDF to JPG, and Rotate PDF (plus PDF
              Information if verified on schedule).
            </p>
          </div>

          {roadmapItems.map((item) => (
            <div key={item.id} className="rounded-md border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-slate-900">{item.name}</p>
                <span className="rounded bg-slate-200 px-2 py-0.5 font-mono text-xs text-slate-700">
                  {item.releasePhase}
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-600">{item.shortDescription}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
