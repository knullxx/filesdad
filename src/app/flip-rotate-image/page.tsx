import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { FlipRotateImageClient } from "@/components/tools/FlipRotateImageClient";
import { siteConfig } from "@/config/site";
import { buildSoftwareApplicationJsonLd } from "@/lib/seo/jsonLd";
import { createPageMetadata } from "@/lib/seo/metadata";

const DESCRIPTION = `Rotate images 90° left or right and flip horizontally or vertically in your browser on ${siteConfig.name} with live preview and zero uploads.`;

export const metadata = createPageMetadata({
  title: "Flip & Rotate Image Online — Turn or Mirror Images Locally",
  description: DESCRIPTION,
  path: "/flip-rotate-image/",
});

export default function FlipRotateImagePage() {
  return (
    <div className="space-y-4">
      <JsonLd
        data={buildSoftwareApplicationJsonLd({
          name: "Flip & Rotate",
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
        items={[{ label: "Image Tools", href: "/image-tools/" }, { label: "Flip & Rotate" }]}
        currentPath="/flip-rotate-image/"
      />
      <FlipRotateImageClient />
    </div>
  );
}
