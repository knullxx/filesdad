import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { RotatePdfClient } from "@/components/tools/RotatePdfClient";
import { siteConfig } from "@/config/site";
import { buildSoftwareApplicationJsonLd } from "@/lib/seo/jsonLd";
import { createPageMetadata } from "@/lib/seo/metadata";

const DESCRIPTION = `Rotate individual or all PDF pages by 90, 180, or 270 degrees directly in your browser on ${siteConfig.name}. Lossless rotation with zero uploads.`;

export const metadata = createPageMetadata({
  title: "Rotate PDF Pages Online — Free & Private",
  description: DESCRIPTION,
  path: "/rotate-pdf/",
});

export default function RotatePdfPage() {
  return (
    <div className="space-y-4">
      <JsonLd
        data={buildSoftwareApplicationJsonLd({
          name: "Rotate PDF",
          description: DESCRIPTION,
          path: "/rotate-pdf/",
          featureList: [
            "Rotate all pages or individual pages by 90, 180, or 270 degrees",
            "Paginated thumbnail previews",
            "Lossless PDF rotation metadata update",
          ],
        })}
      />
      <Breadcrumbs
        items={[{ label: "PDF Tools", href: "/pdf-tools/" }, { label: "Rotate PDF" }]}
        currentPath="/rotate-pdf/"
      />
      <RotatePdfClient />
    </div>
  );
}
