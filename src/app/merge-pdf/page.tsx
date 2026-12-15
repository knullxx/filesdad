import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { MergePdfClient } from "@/components/tools/MergePdfClient";
import { siteConfig } from "@/config/site";
import { buildSoftwareApplicationJsonLd } from "@/lib/seo/jsonLd";
import { createPageMetadata } from "@/lib/seo/metadata";

const DESCRIPTION = `Combine multiple PDF documents into a single ordered file directly in your browser on ${siteConfig.name}. Free, fast, and private with zero server uploads.`;

export const metadata = createPageMetadata({
  title: "Merge PDF Online — Combine PDF Files Locally",
  description: DESCRIPTION,
  path: "/merge-pdf/",
});

export default function MergePdfPage() {
  return (
    <div className="space-y-4">
      <JsonLd
        data={buildSoftwareApplicationJsonLd({
          name: "Merge PDF",
          description: DESCRIPTION,
          path: "/merge-pdf/",
          featureList: [
            "Combine multiple PDFs locally in browser memory",
            "Reorder files before merging",
            "Verify page counts and reject encrypted or malformed files",
          ],
        })}
      />
      <Breadcrumbs
        items={[{ label: "PDF Tools", href: "/pdf-tools/" }, { label: "Merge PDF" }]}
        currentPath="/merge-pdf/"
      />
      <MergePdfClient />
    </div>
  );
}
