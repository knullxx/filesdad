import { describe, expect, it } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { GUIDES } from "@/config/guides";
import { siteConfig } from "@/config/site";
import { getAllReadyTools, getImageLaunchTools, getPdfLaunchTools } from "@/config/tools";
import {
  buildArticleJsonLd,
  buildBreadcrumbJsonLd,
  buildCollectionPageJsonLd,
  buildOrganizationJsonLd,
  buildSoftwareApplicationJsonLd,
  buildWebSiteJsonLd,
} from "@/lib/seo/jsonLd";
import { buildCanonicalUrl, createPageMetadata } from "@/lib/seo/metadata";

describe("SEO metadata and canonical helpers", () => {
  it("normalizes canonical URLs with trailing slash", () => {
    expect(buildCanonicalUrl("/")).toBe(`${siteConfig.url}/`);
    expect(buildCanonicalUrl("/merge-pdf")).toBe(`${siteConfig.url}/merge-pdf/`);
    expect(buildCanonicalUrl("compress-pdf/")).toBe(`${siteConfig.url}/compress-pdf/`);
  });

  it("generates distinct title, canonical, robots, and social metadata", () => {
    const homeMeta = createPageMetadata({
      title: `${siteConfig.name} — Free Online PDF Tools`,
      description: "Home desc",
      path: "/",
      absoluteTitle: true,
    });
    expect(homeMeta.title).toEqual({ absolute: `${siteConfig.name} — Free Online PDF Tools` });
    expect(homeMeta.openGraph?.title).toBe(`${siteConfig.name} — Free Online PDF Tools`);
    expect(homeMeta.alternates?.canonical).toBe(`${siteConfig.url}/`);

    const toolMeta = createPageMetadata({
      title: "Merge PDF",
      description: "Merge desc",
      path: "/merge-pdf/",
    });
    expect(toolMeta.title).toBe("Merge PDF");
    expect(toolMeta.openGraph?.title).toBe(`Merge PDF | ${siteConfig.name}`);
    expect(toolMeta.robots).toEqual({ index: true, follow: true });

    const privateMeta = createPageMetadata({
      title: "Private",
      description: "Private",
      path: "/private/",
      noIndex: true,
    });
    expect(privateMeta.robots).toEqual({ index: false, follow: false });
  });
});

describe("JSON-LD schema builders", () => {
  it("builds valid WebSite, Organization, BreadcrumbList, and SoftwareApplication without fake ratings", () => {
    const webSite = buildWebSiteJsonLd();
    const org = buildOrganizationJsonLd();
    const breadcrumbs = buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "PDF Tools", path: "/pdf-tools/" },
      { name: "Merge PDF", path: "/merge-pdf/" },
    ]);
    const app = buildSoftwareApplicationJsonLd({
      name: "Merge PDF",
      description: "Combine PDFs locally.",
      path: "/merge-pdf/",
      featureList: ["Local processing"],
    });

    const collection = buildCollectionPageJsonLd({
      name: "PDF Tools",
      description: "Free browser PDF tools",
      path: "/pdf-tools/",
      items: [{ name: "Merge PDF", path: "/merge-pdf/" }],
    });

    const article = buildArticleJsonLd({
      headline: "US Letter vs A4",
      description: "Compare dimensions cleanly.",
      path: "/guides/us-letter-vs-a4-pdf-page-size/",
      datePublished: "2026-12-19",
      dateModified: "2026-12-19",
    });

    expect(webSite["@type"]).toBe("WebSite");
    expect(webSite.name).toBe("FilesDad");
    expect(webSite.url).toBe("https://filesdad.com/");
    expect(org["@type"]).toBe("Organization");
    expect(org.logo).toBe("https://filesdad.com/android-chrome-512x512.png");
    expect(org.email).toBe("pawnedlol@proton.me");
    expect(breadcrumbs["@type"]).toBe("BreadcrumbList");
    expect(breadcrumbs.itemListElement).toHaveLength(3);
    expect(collection["@type"]).toBe("CollectionPage");
    expect(collection.mainEntity.itemListElement).toHaveLength(1);
    expect(article["@type"]).toBe("Article");
    expect(article.headline).toBe("US Letter vs A4");
    expect(app["@type"]).toBe("SoftwareApplication");
    expect(app.offers.price).toBe("0");
    expect(JSON.stringify(app)).not.toContain("aggregateRating");
    expect(JSON.stringify(article)).not.toContain("aggregateRating");
  });
});

describe("Sitemap, tool registry, and robots output", () => {
  it("exports all 29 public indexable routes (PDF + Image + Guides) without duplicates", () => {
    expect(siteConfig.name).toBe("FilesDad");
    expect(siteConfig.url).toBe("https://filesdad.com");
    expect(siteConfig.tagline).toBe("Everything you need to work with files.");
    expect(siteConfig.contactEmail).toBe("pawnedlol@proton.me");
    expect(getPdfLaunchTools()).toHaveLength(7);
    expect(getImageLaunchTools()).toHaveLength(9);
    expect(getAllReadyTools()).toHaveLength(16);
    expect(GUIDES).toHaveLength(5);

    const entries = sitemap();
    const urls = entries.map((e) => e.url);
    expect(new Set(urls).size).toBe(29);
    expect(urls).toContain(`${siteConfig.url}/`);
    expect(urls).toContain(`${siteConfig.url}/pdf-tools/`);
    expect(urls).toContain(`${siteConfig.url}/image-tools/`);
    expect(urls).toContain(`${siteConfig.url}/guides/`);
    expect(urls).toContain(`${siteConfig.url}/merge-pdf/`);
    expect(urls).toContain(`${siteConfig.url}/split-pdf/`);
    expect(urls).toContain(`${siteConfig.url}/compress-pdf/`);
    expect(urls).toContain(`${siteConfig.url}/jpg-to-pdf/`);
    expect(urls).toContain(`${siteConfig.url}/pdf-to-jpg/`);
    expect(urls).toContain(`${siteConfig.url}/rotate-pdf/`);
    expect(urls).toContain(`${siteConfig.url}/pdf-info/`);
    expect(urls).toContain(`${siteConfig.url}/jpg-to-png/`);
    expect(urls).toContain(`${siteConfig.url}/compress-image/`);
    expect(urls).toContain(`${siteConfig.url}/resize-image/`);
    expect(urls).toContain(`${siteConfig.url}/crop-image/`);
    expect(urls).toContain(`${siteConfig.url}/png-jpg-to-webp/`);
    expect(urls).toContain(`${siteConfig.url}/flip-rotate-image/`);
    expect(urls).toContain(`${siteConfig.url}/image-metadata/`);
    expect(urls).toContain(`${siteConfig.url}/compress-image-to-kb/`);
    expect(urls).toContain(`${siteConfig.url}/passport-photo-resizer/`);
    for (const guide of GUIDES) {
      expect(urls).toContain(`${siteConfig.url}${guide.path}`);
    }
    expect(urls.some((u) => u.includes("video"))).toBe(false);

    const robotsConfig = robots();
    expect(robotsConfig.sitemap).toBe(`${siteConfig.url}/sitemap.xml`);
  });
});
