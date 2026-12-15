import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { JpgToPdfClient } from "@/components/tools/JpgToPdfClient";
import { siteConfig } from "@/config/site";
import { buildSoftwareApplicationJsonLd } from "@/lib/seo/jsonLd";
import { createPageMetadata } from "@/lib/seo/metadata";

const DESCRIPTION = `Convert JPG and PNG images into an ordered PDF with A4, Letter, or Fit page sizing and custom margins on ${siteConfig.name}. Processed 100% locally.`;

export const metadata = createPageMetadata({
  title: "JPG to PDF Converter — Turn Images into PDF Locally",
  description: DESCRIPTION,
  path: "/jpg-to-pdf/",
});

export default function JpgToPdfPage() {
  return (
    <div className="space-y-4">
      <JsonLd
        data={buildSoftwareApplicationJsonLd({
          name: "JPG to PDF",
          description: DESCRIPTION,
          path: "/jpg-to-pdf/",
          featureList: [
            "Embed JPG and PNG images into a PDF locally",
            "Reorder image sequence with previews",
            "Configure A4, US Letter, or Fit-to-Image sizing and margins",
          ],
        })}
      />
      <Breadcrumbs
        items={[{ label: "PDF Tools", href: "/pdf-tools/" }, { label: "JPG to PDF" }]}
        currentPath="/jpg-to-pdf/"
      />
      <JpgToPdfClient />
    </div>
  );
}
