import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { FlipRotateImageClient } from "@/components/tools/FlipRotateImageClient";
import { siteConfig } from "@/config/site";
import { buildSoftwareApplicationJsonLd } from "@/lib/seo/jsonLd";
import { createPageMetadata } from "@/lib/seo/metadata";

const DESCRIPTION = `Rotate JPG, PNG, and WebP images 90° left or right or mirror horizontally and vertically inside your browser on ${siteConfig.name} with zero uploads.`;

export const metadata = createPageMetadata({
  title: "Flip & Rotate Image Online — Mirror & Turn",
  description: DESCRIPTION,
  path: "/flip-rotate-image/",
});

export default function FlipRotateImagePage() {
  return (
    <div className="space-y-4">
      <JsonLd
        data={buildSoftwareApplicationJsonLd({
          name: "Flip & Rotate Image",
          description: DESCRIPTION,
          path: "/flip-rotate-image/",
          featureList: [
            "Rotate images left (-90°) or right (+90°) locally",
            "Flip horizontally and vertically with live preview",
            "Batch export preserving PNG and WebP transparency",
          ],
        })}
      />
      <Breadcrumbs
        items={[{ label: "Image Tools", href: "/image-tools/" }, { label: "Flip & Rotate Image" }]}
        currentPath="/flip-rotate-image/"
      />
      <FlipRotateImageClient />
    </div>
  );
}
