import { GuideArticleView } from "@/components/guides/GuideArticleView";
import { getGuideBySlug } from "@/config/guides";
import { createPageMetadata } from "@/lib/seo/metadata";

const guide = getGuideBySlug("webp-vs-png-vs-jpg")!;

export const metadata = createPageMetadata({
  title: guide.seoTitle,
  description: guide.description,
  path: guide.path,
});

export default function GuideWebpVsPngVsJpgPage() {
  return <GuideArticleView guide={guide} />;
}
