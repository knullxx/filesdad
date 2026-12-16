import type { Metadata } from "next";
import { siteConfig } from "@/config/site";

export interface PageMetadataInput {
  readonly title: string;
  readonly description: string;
  readonly path: string;
  readonly absoluteTitle?: boolean;
  readonly noIndex?: boolean;
}

export function buildCanonicalUrl(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  const withTrailing = normalized.endsWith("/") ? normalized : `${normalized}/`;
  return `${siteConfig.url}${withTrailing === "//" ? "/" : withTrailing}`;
}

export function createPageMetadata({
  title,
  description,
  path,
  absoluteTitle = false,
  noIndex = false,
}: PageMetadataInput): Metadata {
  const canonical = buildCanonicalUrl(path);
  const fullSocialTitle = absoluteTitle ? title : `${title} | ${siteConfig.name}`;

  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: {
      canonical,
    },
    robots: noIndex
      ? { index: false, follow: false }
      : { index: true, follow: true },
    openGraph: {
      title: fullSocialTitle,
      description,
      url: canonical,
      siteName: siteConfig.name,
      locale: siteConfig.locale,
      type: "website",
      images: [
        {
          url: "/og-image.png",
          width: 1200,
          height: 630,
          alt: fullSocialTitle,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: fullSocialTitle,
      description,
      images: ["/og-image.png"],
    },
  };
}
