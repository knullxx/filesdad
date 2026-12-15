import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { PdfToJpgClient } from "@/components/tools/PdfToJpgClient";
import { siteConfig } from "@/config/site";
import { buildSoftwareApplicationJsonLd } from "@/lib/seo/jsonLd";
import { createPageMetadata } from "@/lib/seo/metadata";

const DESCRIPTION = `Export all or selected PDF pages as JPG images directly in your browser on ${siteConfig.name}. Supports quality controls, ZIP export, and zero server uploads.`;

export const metadata = createPageMetadata({
  title: "PDF to JPG Converter — Export PDF Pages Locally",
  description: DESCRIPTION,
  path: "/pdf-to-jpg/",
});

export default function PdfToJpgPage() {
  return (
    <div className="space-y-4">
      <JsonLd
        data={buildSoftwareApplicationJsonLd({
          name: "PDF to JPG",
          description: DESCRIPTION,
          path: "/pdf-to-jpg/",
          featureList: [
            "Render all or selected PDF pages to JPG locally",
            "Configurable resolution scale and JPEG quality",
            "Bundle multi-page exports into a ZIP archive",
          ],
        })}
      />
      <Breadcrumbs
        items={[{ label: "PDF Tools", href: "/pdf-tools/" }, { label: "PDF to JPG" }]}
        currentPath="/pdf-to-jpg/"
      />
      <PdfToJpgClient />
    </div>
  );
}
