import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { CompressPdfClient } from "@/components/tools/CompressPdfClient";
import { siteConfig } from "@/config/site";
import { buildSoftwareApplicationJsonLd } from "@/lib/seo/jsonLd";
import { createPageMetadata } from "@/lib/seo/metadata";

const DESCRIPTION = `Reduce PDF file size directly in your browser on ${siteConfig.name}. Choose text-preserving structural optimization (Mode A) or sequential lossy rasterization (Mode B).`;

export const metadata = createPageMetadata({
  title: "Compress PDF Online — Keep Text or Shrink Scans",
  description: DESCRIPTION,
  path: "/compress-pdf/",
});

export default function CompressPdfPage() {
  return (
    <div className="space-y-4">
      <JsonLd
        data={buildSoftwareApplicationJsonLd({
          name: "Compress PDF",
          description: DESCRIPTION,
          path: "/compress-pdf/",
          featureList: [
            "Mode A structural and safe RGB/Grayscale JPEG stream optimization preserving text",
            "Mode B sequential page rasterization with DPI and quality presets",
            "Transparent before-and-after byte metrics",
          ],
        })}
      />
      <Breadcrumbs
        items={[{ label: "PDF Tools", href: "/pdf-tools/" }, { label: "Compress PDF" }]}
        currentPath="/compress-pdf/"
      />
      <CompressPdfClient />
    </div>
  );
}
