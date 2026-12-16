import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { ResizeImageClient } from "@/components/tools/ResizeImageClient";
import { siteConfig } from "@/config/site";
import { buildSoftwareApplicationJsonLd } from "@/lib/seo/jsonLd";
import { createPageMetadata } from "@/lib/seo/metadata";

const DESCRIPTION = `Resize JPG, PNG, and WebP images to custom pixel widths and heights or presets like 1080×1080 directly in your browser on ${siteConfig.name}.`;

export const metadata = createPageMetadata({
  title: "Resize Image Online — Change Pixel Dimensions Locally",
  description: DESCRIPTION,
  path: "/resize-image/",
});

export default function ResizeImagePage() {
  return (
    <div className="space-y-4">
      <JsonLd
        data={buildSoftwareApplicationJsonLd({
          name: "Resize Image",
          description: DESCRIPTION,
          path: "/resize-image/",
          featureList: [
            "Custom pixel width and height plus resolution presets",
            "Maintain aspect ratio toggle",
            "Selectable PNG, JPG, or WebP output preserving transparency",
          ],
        })}
      />
      <Breadcrumbs
        items={[{ label: "Image Tools", href: "/image-tools/" }, { label: "Resize Image" }]}
        currentPath="/resize-image/"
      />
      <ResizeImageClient />
    </div>
  );
}
