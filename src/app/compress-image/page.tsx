import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { CompressImageClient } from "@/components/tools/CompressImageClient";
import { siteConfig } from "@/config/site";
import { buildSoftwareApplicationJsonLd } from "@/lib/seo/jsonLd";
import { createPageMetadata } from "@/lib/seo/metadata";

const DESCRIPTION = `Compress JPG, PNG, and WebP images directly inside your browser on ${siteConfig.name}. Adjust quality, inspect byte savings, and preserve PNG transparency.`;

export const metadata = createPageMetadata({
  title: "Compress Image Online — Reduce JPG, PNG & WebP Size Locally",
  description: DESCRIPTION,
  path: "/compress-image/",
});

export default function CompressImagePage() {
  return (
    <div className="space-y-4">
      <JsonLd
        data={buildSoftwareApplicationJsonLd({
          name: "Compress Image",
          description: DESCRIPTION,
          path: "/compress-image/",
          featureList: [
            "Compress JPEG, WebP, and lossless PNG images locally",
            "Quality slider with optional WebP or JPG conversion",
            "Displays original bytes, result bytes, and percentage saved",
          ],
        })}
      />
      <Breadcrumbs
        items={[{ label: "Image Tools", href: "/image-tools/" }, { label: "Compress Image" }]}
        currentPath="/compress-image/"
      />
      <CompressImageClient />
    </div>
  );
}
