import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { PdfInfoClient } from "@/components/tools/PdfInfoClient";
import { siteConfig } from "@/config/site";
import { buildSoftwareApplicationJsonLd } from "@/lib/seo/jsonLd";
import { createPageMetadata } from "@/lib/seo/metadata";

const DESCRIPTION = `Inspect PDF page count, per-page dimensions (US Letter vs A4), PDF version, encryption status, and document metadata locally in your browser on ${siteConfig.name}.`;

export const metadata = createPageMetadata({
  title: "PDF Information & Metadata Viewer Online",
  description: DESCRIPTION,
  path: "/pdf-info/",
});

export default function PdfInfoPage() {
  return (
    <div className="space-y-4">
      <JsonLd
        data={buildSoftwareApplicationJsonLd({
          name: "PDF Information",
          description: DESCRIPTION,
          path: "/pdf-info/",
          featureList: [
            "Inspect total page count and per-page dimensions in pt, in, and mm",
            "Detect PDF header version and encryption status locally",
            "Display embedded Title, Author, Subject, Creator, Producer, and Dates",
          ],
        })}
      />
      <Breadcrumbs
        items={[{ label: "PDF Tools", href: "/pdf-tools/" }, { label: "PDF Information" }]}
        currentPath="/pdf-info/"
      />
      <PdfInfoClient />
    </div>
  );
}
