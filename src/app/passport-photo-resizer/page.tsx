import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { PassportPhotoResizerClient } from "@/components/tools/PassportPhotoResizerClient";
import { siteConfig } from "@/config/site";
import { buildSoftwareApplicationJsonLd } from "@/lib/seo/jsonLd";
import { createPageMetadata } from "@/lib/seo/metadata";

const DESCRIPTION = `Crop and resize passport or ID photos using US 2x2, UK, Canada, and 35x45 mm presets locally in your browser on ${siteConfig.name} with pixel & DPI clarity.`;

export const metadata = createPageMetadata({
  title: "Passport & ID Photo Resizer Online",
  description: DESCRIPTION,
  path: "/passport-photo-resizer/",
});

export default function PassportPhotoResizerPage() {
  return (
    <div className="space-y-4">
      <JsonLd
        data={buildSoftwareApplicationJsonLd({
          name: "Passport Photo Resizer",
          description: DESCRIPTION,
          path: "/passport-photo-resizer/",
          featureList: [
            "Country size presets for US, UK, Canada, Schengen, and custom dimensions",
            "Explicit distinction between physical print size, DPI, and pixels",
            "Interactive aspect-locked cropping processed locally in browser",
          ],
        })}
      />
      <Breadcrumbs
        items={[{ label: "Image Tools", href: "/image-tools/" }, { label: "Passport Photo Resizer" }]}
        currentPath="/passport-photo-resizer/"
      />
      <PassportPhotoResizerClient />
    </div>
  );
}
