import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { PngJpgToWebpClient } from "@/components/tools/PngJpgToWebpClient";
import { siteConfig } from "@/config/site";
import { buildSoftwareApplicationJsonLd } from "@/lib/seo/jsonLd";
import { createPageMetadata } from "@/lib/seo/metadata";

const DESCRIPTION = `Convert PNG, JPG, and JPEG images to compact WebP files locally on ${siteConfig.name}. Adjust quality, inspect output dimensions, and keep PNG transparency.`;

export const metadata = createPageMetadata({
  title: "PNG/JPG to WebP Converter — Convert Images to WebP Locally",
  description: DESCRIPTION,
  path: "/png-jpg-to-webp/",
});

export default function PngJpgToWebpPage() {
  return (
    <div className="space-y-4">
      <JsonLd
        data={buildSoftwareApplicationJsonLd({
          name: "PNG/JPG to WebP",
          description: DESCRIPTION,
          path: "/png-jpg-to-webp/",
          featureList: [
            "Convert PNG, JPG, and JPEG images into WebP locally",
            "Adjustable WebP quality slider with size comparison",
            "Preserves PNG alpha transparency in WebP outputs",
          ],
        })}
      />
      <Breadcrumbs
        items={[{ label: "Image Tools", href: "/image-tools/" }, { label: "PNG/JPG to WebP" }]}
        currentPath="/png-jpg-to-webp/"
      />
      <PngJpgToWebpClient />
    </div>
  );
}
