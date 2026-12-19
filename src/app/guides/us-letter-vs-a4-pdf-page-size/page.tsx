import { GuideArticleView } from "@/components/guides/GuideArticleView";
import { getGuideBySlug } from "@/config/guides";
import { createPageMetadata } from "@/lib/seo/metadata";

const guide = getGuideBySlug("us-letter-vs-a4-pdf-page-size")!;

export const metadata = createPageMetadata({
  title: guide.seoTitle,
  description: guide.description,
  path: guide.path,
});

export default function GuideUsLetterVsA4Page() {
  return <GuideArticleView guide={guide} />;
}
