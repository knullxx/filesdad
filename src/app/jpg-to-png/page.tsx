import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { JpgToPngClient } from "@/components/tools/JpgToPngClient";
import { siteConfig } from "@/config/site";
import { buildSoftwareApplicationJsonLd } from "@/lib/seo/jsonLd";
import { createPageMetadata } from "@/lib/seo/metadata";

const DESCRIPTION = `Convert JPG and JPEG photos to lossless PNG images locally in your browser on ${siteConfig.name}. Preserve pixel dimensions, batch ZIP export, zero uploads.`;

export const metadata = createPageMetadata({
  title: "JPG to PNG Converter — Lossless Online Tool",
  description: DESCRIPTION,
  path: "/jpg-to-png/",
});

export default function JpgToPngPage() {
  return (
    <div className="space-y-4">
      <JsonLd
        data={buildSoftwareApplicationJsonLd({
          name: "JPG to PNG",
          description: DESCRIPTION,
          path: "/jpg-to-png/",
          featureList: [
            "Convert JPG and JPEG files to lossless PNG in browser memory",
            "Support multiple images bundled into one ZIP download",
            "Preserve exact source pixel dimensions without server uploads",
          ],
        })}
      />
      <Breadcrumbs
        items={[{ label: "Image Tools", href: "/image-tools/" }, { label: "JPG to PNG" }]}
        currentPath="/jpg-to-png/"
      />
      <JpgToPngClient />
    </div>
  );
}
