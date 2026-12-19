import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { CompressImageToKbClient } from "@/components/tools/CompressImageToKbClient";
import { siteConfig } from "@/config/site";
import { buildSoftwareApplicationJsonLd } from "@/lib/seo/jsonLd";
import { createPageMetadata } from "@/lib/seo/metadata";

const DESCRIPTION = `Compress JPG or WebP photos toward exact target file sizes like 20 KB, 50 KB, 100 KB, or 500 KB locally in your browser on ${siteConfig.name} with previews.`;

export const metadata = createPageMetadata({
  title: "Compress Image to 20KB, 50KB, 100KB Online",
  description: DESCRIPTION,
  path: "/compress-image-to-kb/",
});

export default function CompressImageToKbPage() {
  return (
    <div className="space-y-4">
      <JsonLd
        data={buildSoftwareApplicationJsonLd({
          name: "Compress Image to KB",
          description: DESCRIPTION,
          path: "/compress-image-to-kb/",
          featureList: [
            "Target 20 KB, 50 KB, 100 KB, 500 KB, or custom KB file limits",
            "Iterative quality binary search with optional dimension scaling",
            "Before/after size comparison and visual preview without server uploads",
          ],
        })}
      />
      <Breadcrumbs
        items={[{ label: "Image Tools", href: "/image-tools/" }, { label: "Compress Image to KB" }]}
        currentPath="/compress-image-to-kb/"
      />
      <CompressImageToKbClient />
    </div>
  );
}
