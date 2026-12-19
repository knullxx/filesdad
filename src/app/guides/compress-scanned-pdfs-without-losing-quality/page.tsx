import { GuideArticleView } from "@/components/guides/GuideArticleView";
import { getGuideBySlug } from "@/config/guides";
import { createPageMetadata } from "@/lib/seo/metadata";

const guide = getGuideBySlug("compress-scanned-pdfs-without-losing-quality")!;

export const metadata = createPageMetadata({
  title: guide.seoTitle,
  description: guide.description,
  path: guide.path,
});

export default function GuideCompressScannedPdfsPage() {
  return <GuideArticleView guide={guide} />;
}
