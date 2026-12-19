import { GuideArticleView } from "@/components/guides/GuideArticleView";
import { getGuideBySlug } from "@/config/guides";
import { createPageMetadata } from "@/lib/seo/metadata";

const guide = getGuideBySlug("browser-based-pdf-tools-privacy")!;

export const metadata = createPageMetadata({
  title: guide.seoTitle,
  description: guide.description,
  path: guide.path,
});

export default function GuideBrowserPdfPrivacyPage() {
  return <GuideArticleView guide={guide} />;
}
