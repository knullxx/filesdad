import { siteConfig } from "@/config/site";
import { buildCanonicalUrl } from "@/lib/seo/metadata";

export interface BreadcrumbJsonLdItem {
  readonly name: string;
  readonly path: string;
}

export function buildOrganizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: siteConfig.name,
    url: `${siteConfig.url}/`,
    logo: `${siteConfig.url}/android-chrome-512x512.png`,
    email: siteConfig.contactEmail,
    description: siteConfig.description,
  };
}

export function buildWebSiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: siteConfig.name,
    url: `${siteConfig.url}/`,
    description: siteConfig.description,
  };
}

export function buildBreadcrumbJsonLd(items: readonly BreadcrumbJsonLdItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: buildCanonicalUrl(item.path),
    })),
  };
}

export function buildCollectionPageJsonLd(input: {
  readonly name: string;
  readonly description: string;
  readonly path: string;
  readonly items: ReadonlyArray<{ readonly name: string; readonly path: string }>;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: input.name,
    description: input.description,
    url: buildCanonicalUrl(input.path),
    mainEntity: {
      "@type": "ItemList",
      itemListElement: input.items.map((item, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        name: item.name,
        url: buildCanonicalUrl(item.path),
      })),
    },
  };
}

export function buildSoftwareApplicationJsonLd(input: {
  readonly name: string;
  readonly description: string;
  readonly path: string;
  readonly featureList: readonly string[];
}) {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: `${input.name} — ${siteConfig.name}`,
    description: input.description,
    url: buildCanonicalUrl(input.path),
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Any (Web Browser)",
    browserRequirements: "Requires JavaScript and an HTML5-compatible browser",
    isAccessibleForFree: true,
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
    featureList: [...input.featureList],
  };
}

export function buildArticleJsonLd(input: {
  readonly headline: string;
  readonly description: string;
  readonly path: string;
  readonly datePublished: string;
  readonly dateModified: string;
}) {
  const url = buildCanonicalUrl(input.path);
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: input.headline,
    description: input.description,
    url,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": url,
    },
    image: `${siteConfig.url}/og-image.png`,
    datePublished: input.datePublished,
    dateModified: input.dateModified,
    author: {
      "@type": "Organization",
      name: siteConfig.name,
      url: `${siteConfig.url}/`,
    },
    publisher: {
      "@type": "Organization",
      name: siteConfig.name,
      url: `${siteConfig.url}/`,
      logo: {
        "@type": "ImageObject",
        url: `${siteConfig.url}/android-chrome-512x512.png`,
      },
    },
  };
}
