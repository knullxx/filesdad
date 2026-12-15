import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { SplitPdfClient } from "@/components/tools/SplitPdfClient";
import { siteConfig } from "@/config/site";
import { buildSoftwareApplicationJsonLd } from "@/lib/seo/jsonLd";
import { createPageMetadata } from "@/lib/seo/metadata";

const DESCRIPTION = `Extract specific pages or divide a PDF into separate documents by page ranges directly in your browser on ${siteConfig.name}. Zero server uploads.`;

export const metadata = createPageMetadata({
  title: "Split PDF Online — Extract Pages or Divide Ranges",
  description: DESCRIPTION,
  path: "/split-pdf/",
});

export default function SplitPdfPage() {
  return (
    <div className="space-y-4">
      <JsonLd
        data={buildSoftwareApplicationJsonLd({
          name: "Split PDF",
          description: DESCRIPTION,
          path: "/split-pdf/",
          featureList: [
            "Extract selected pages into one PDF",
            "Split by comma-separated page ranges",
            "Paginated page thumbnails and batch ZIP export",
          ],
        })}
      />
      <Breadcrumbs
        items={[{ label: "PDF Tools", href: "/pdf-tools/" }, { label: "Split PDF" }]}
        currentPath="/split-pdf/"
      />
      <SplitPdfClient />
    </div>
  );
}
