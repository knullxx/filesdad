import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { CropImageClient } from "@/components/tools/CropImageClient";
import { siteConfig } from "@/config/site";
import { buildSoftwareApplicationJsonLd } from "@/lib/seo/jsonLd";
import { createPageMetadata } from "@/lib/seo/metadata";

const DESCRIPTION = `Crop JPG, PNG, and WebP images interactively in your browser on ${siteConfig.name} using Free, 1:1, 4:3, and 16:9 aspect presets.`;

export const metadata = createPageMetadata({
  title: "Crop Image Online — Interactive Image Cropper in Browser",
  description: DESCRIPTION,
  path: "/crop-image/",
});

export default function CropImagePage() {
  return (
    <div className="space-y-4">
      <JsonLd
        data={buildSoftwareApplicationJsonLd({
          name: "Crop Image",
          description: DESCRIPTION,
          path: "/crop-image/",
          featureList: [
            "Interactive drag and resize crop frame with mobile touch support",
            "Aspect ratio presets: Free, 1:1, 4:3, and 16:9",
            "Live preview and transparency-preserving PNG/WebP output",
          ],
        })}
      />
      <Breadcrumbs
        items={[{ label: "Image Tools", href: "/image-tools/" }, { label: "Crop Image" }]}
        currentPath="/crop-image/"
      />
      <CropImageClient />
    </div>
  );
}
