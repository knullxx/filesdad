import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { ImageMetadataClient } from "@/components/tools/ImageMetadataClient";
import { siteConfig } from "@/config/site";
import { buildSoftwareApplicationJsonLd } from "@/lib/seo/jsonLd";
import { createPageMetadata } from "@/lib/seo/metadata";

const DESCRIPTION = `Inspect image dimensions, format, camera EXIF, and GPS tags locally in your browser on ${siteConfig.name}, then export a clean image stripped of metadata.`;

export const metadata = createPageMetadata({
  title: "Image Metadata & EXIF Viewer / Stripper",
  description: DESCRIPTION,
  path: "/image-metadata/",
});

export default function ImageMetadataPage() {
  return (
    <div className="space-y-4">
      <JsonLd
        data={buildSoftwareApplicationJsonLd({
          name: "Image Metadata & EXIF",
          description: DESCRIPTION,
          path: "/image-metadata/",
          featureList: [
            "Inspect JPG, PNG, and WebP dimensions, format, and embedded EXIF/GPS tags",
            "Verify whether EXIF, GPS location, XMP, or text metadata blocks exist",
            "Export a metadata-stripped image locally via browser Canvas",
          ],
        })}
      />
      <Breadcrumbs
        items={[{ label: "Image Tools", href: "/image-tools/" }, { label: "Image Metadata & EXIF" }]}
        currentPath="/image-metadata/"
      />
      <ImageMetadataClient />
    </div>
  );
}
