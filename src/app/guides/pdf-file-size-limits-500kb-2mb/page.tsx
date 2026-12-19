import { GuideArticleView } from "@/components/guides/GuideArticleView";
import { getGuideBySlug } from "@/config/guides";
import { createPageMetadata } from "@/lib/seo/metadata";

const guide = getGuideBySlug("pdf-file-size-limits-500kb-2mb")!;

export const metadata = createPageMetadata({
  title: guide.seoTitle,
  description: guide.description,
  path: guide.path,
});

export default function GuidePdfSizeLimitsPage() {
  return <GuideArticleView guide={guide} />;
}
