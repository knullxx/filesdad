import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

const outDir = path.resolve(__dirname, "../../out");

const GUIDE_ROUTES = [
  "/guides/compress-scanned-pdfs-without-losing-quality/",
  "/guides/pdf-file-size-limits-500kb-2mb/",
  "/guides/us-letter-vs-a4-pdf-page-size/",
  "/guides/webp-vs-png-vs-jpg/",
  "/guides/browser-based-pdf-tools-privacy/",
] as const;

const PUBLIC_ROUTES = [
  "/",
  "/pdf-tools/",
  "/image-tools/",
  "/guides/",
  "/merge-pdf/",
  "/split-pdf/",
  "/jpg-to-pdf/",
  "/rotate-pdf/",
  "/pdf-to-jpg/",
  "/compress-pdf/",
  "/pdf-info/",
  "/jpg-to-png/",
  "/compress-image/",
  "/resize-image/",
  "/crop-image/",
  "/png-jpg-to-webp/",
  "/flip-rotate-image/",
  "/image-metadata/",
  "/compress-image-to-kb/",
  "/passport-photo-resizer/",
  ...GUIDE_ROUTES,
  "/about/",
  "/privacy-policy/",
  "/terms-of-service/",
  "/contact/",
] as const;

const TOOL_ROUTES = [
  "/merge-pdf/",
  "/split-pdf/",
  "/jpg-to-pdf/",
  "/rotate-pdf/",
  "/pdf-to-jpg/",
  "/compress-pdf/",
  "/pdf-info/",
  "/jpg-to-png/",
  "/compress-image/",
  "/resize-image/",
  "/crop-image/",
  "/png-jpg-to-webp/",
  "/flip-rotate-image/",
  "/image-metadata/",
  "/compress-image-to-kb/",
  "/passport-photo-resizer/",
] as const;

function readExportedHtml(route: string): string {
  const filePath =
    route === "/"
      ? path.join(outDir, "index.html")
      : path.join(outDir, route.replace(/^\/|\/$/g, ""), "index.html");
  return fs.readFileSync(filePath, "utf8");
}

function extractJsonLdScripts(html: string): Record<string, unknown>[] {
  const matches = Array.from(
    html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi),
  );
  return matches.map((m) => JSON.parse(m[1]!) as Record<string, unknown>);
}

test.describe("Phase 5 Exported HTML, SEO, Structured Data & Security", () => {
  test("exported HTML files contain unique titles/descriptions, canonicals, OG tags, valid JSON-LD, and zero third-party trackers", () => {
    const titles = new Set<string>();
    const descriptions = new Set<string>();

    for (const route of PUBLIC_ROUTES) {
      const html = readExportedHtml(route);

      const titleMatch = /<title>([^<]+)<\/title>/i.exec(html);
      expect(titleMatch, `Missing <title> on ${route}`).not.toBeNull();
      const titleText = titleMatch![1]!;
      expect(titles.has(titleText), `Duplicate <title> on ${route}: ${titleText}`).toBe(false);
      titles.add(titleText);

      // Ensure FilesDad branding and no legacy FileForge or placeholder URLs/emails
      expect(html).not.toMatch(/FileForge/i);
      expect(html).not.toMatch(/https?:\/\/example\.com/i);
      expect(html).not.toMatch(/support@example\.com/i);
      expect(html).toContain("mailto:pawnedlol@proton.me");
      if (route === "/") {
        expect(titleText.match(/FilesDad/g)?.length).toBe(1);
      }

      const descMatch = /<meta\s+name="description"\s+content="([^"]+)"/i.exec(html);
      expect(descMatch, `Missing meta description on ${route}`).not.toBeNull();
      const descText = descMatch![1]!;
      expect(descText.length).toBeGreaterThan(40);
      expect(descriptions.has(descText), `Duplicate description on ${route}`).toBe(false);
      descriptions.add(descText);

      const expectedCanonicalSuffix = route === "/" ? "/" : route;
      expect(html).toContain(`<link rel="canonical" href="https://filesdad.com${expectedCanonicalSuffix}"`);
      expect(html).toContain('property="og:title"');
      expect(html).toContain('property="og:description"');
      expect(html).toContain('property="og:url"');
      expect(html).toContain('property="og:image"');
      expect(html).toContain('rel="manifest" href="/site.webmanifest"');
      expect(html).toContain('href="/favicon.ico"');
      expect(html).toContain('href="/favicon-48x48.png"');
      expect(html).toContain('rel="apple-touch-icon" href="/apple-touch-icon.png"');
      expect(titleText.length).toBeLessThanOrEqual(66);
      expect(descText.length).toBeGreaterThanOrEqual(95);
      expect(descText.length).toBeLessThanOrEqual(165);

      // Single H1 per exported page
      const h1Matches = html.match(/<h1[\s>]/gi) ?? [];
      expect(h1Matches.length, `Expected single H1 on ${route}`).toBe(1);

      // No external analytics or font CDNs
      expect(html).not.toMatch(/googletagmanager|google-analytics|fonts\.googleapis|doubleclick/i);

      // Parse all JSON-LD blocks cleanly
      const schemas = extractJsonLdScripts(html);
      const schemaTypes = schemas.map((s) => s["@type"]);
      expect(JSON.stringify(schemas)).not.toContain("aggregateRating");

      if (route === "/") {
        expect(schemaTypes).toContain("WebSite");
        expect(schemaTypes).toContain("Organization");
      } else {
        expect(schemaTypes).toContain("BreadcrumbList");
      }

      if (route === "/pdf-tools/" || route === "/image-tools/" || route === "/guides/") {
        expect(schemaTypes).toContain("CollectionPage");
      }

      if ((GUIDE_ROUTES as readonly string[]).includes(route)) {
        expect(schemaTypes).toContain("Article");
      }

      if (
        [
          "/jpg-to-png/",
          "/compress-image/",
          "/resize-image/",
          "/crop-image/",
          "/png-jpg-to-webp/",
          "/flip-rotate-image/",
          "/image-metadata/",
          "/compress-image-to-kb/",
          "/passport-photo-resizer/",
        ].includes(route)
      ) {
        expect(html).toContain("Related Image Tools");
        expect(html).not.toContain("Related PDF Tools");
      }

      if (route === "/pdf-info/") {
        expect(html).toContain("Related PDF Tools");
      }

      if ((TOOL_ROUTES as readonly string[]).includes(route)) {
        expect(schemaTypes).toContain("SoftwareApplication");
      }
    }
  });

  test("exported sitemap.xml, robots.txt, manifest, icon, and HTTP security headers are valid", async ({
    request,
  }) => {
    const sitemapRes = await request.get("/sitemap.xml");
    expect(sitemapRes.status()).toBe(200);
    const sitemapXml = await sitemapRes.text();
    for (const route of PUBLIC_ROUTES) {
      expect(sitemapXml).toContain(`<loc>https://filesdad.com${route}</loc>`);
    }
    expect(sitemapXml).not.toContain("video");
    expect(sitemapXml).not.toContain("example.com");

    const robotsRes = await request.get("/robots.txt");
    expect(robotsRes.status()).toBe(200);
    const robotsTxt = await robotsRes.text();
    expect(robotsTxt).toContain("Allow: /");
    expect(robotsTxt).toContain("Sitemap: https://filesdad.com/sitemap.xml");

    const iconRes = await request.get("/icon.svg");
    expect(iconRes.status()).toBe(200);
    expect(iconRes.headers()["content-type"]).toContain("image/svg+xml");

    for (const iconCheck of [
      { path: "/favicon.ico", mime: "image/x-icon" },
      { path: "/favicon-16x16.png", mime: "image/png" },
      { path: "/favicon-32x32.png", mime: "image/png" },
      { path: "/favicon-48x48.png", mime: "image/png" },
      { path: "/apple-touch-icon.png", mime: "image/png" },
      { path: "/android-chrome-192x192.png", mime: "image/png" },
      { path: "/android-chrome-512x512.png", mime: "image/png" },
    ]) {
      const res = await request.get(iconCheck.path);
      expect(res.status(), `Failed icon URL ${iconCheck.path}`).toBe(200);
      expect(res.headers()["content-type"]).toContain(iconCheck.mime);
    }

    const siteManifestRes = await request.get("/site.webmanifest");
    expect(siteManifestRes.status()).toBe(200);
    expect(siteManifestRes.headers()["content-type"]).toContain("application/manifest+json");
    const siteManifestJson = (await siteManifestRes.json()) as {
      name?: string;
      short_name?: string;
      icons?: { src: string }[];
    };
    expect(siteManifestJson.name).toBe("FilesDad");
    expect(siteManifestJson.short_name).toBe("FilesDad");
    expect(siteManifestJson.icons?.some((i) => i.src === "/android-chrome-192x192.png")).toBe(true);
    expect(siteManifestJson.icons?.some((i) => i.src === "/android-chrome-512x512.png")).toBe(true);

    const ogImgRes = await request.get("/og-image.png");
    expect(ogImgRes.status()).toBe(200);
    expect(ogImgRes.headers()["content-type"]).toContain("image/png");

    const manifestRes = await request.get("/manifest.webmanifest");
    expect(manifestRes.status()).toBe(200);
    const manifestJson = (await manifestRes.json()) as { name?: string; short_name?: string };
    expect(manifestJson.name).toBe("FilesDad");
    expect(manifestJson.short_name).toBe("FilesDad");

    const homeRes = await request.get("/");
    expect(homeRes.status()).toBe(200);
    const headers = homeRes.headers();
    expect(headers["content-security-policy"]).toContain("default-src 'self'");
    expect(headers["content-security-policy"]).not.toContain("wasm-unsafe-eval");
    expect(headers["content-security-policy"]).not.toContain("media-src");
    expect(headers["content-security-policy"]).toContain("worker-src 'self' blob:");
    expect(headers["content-security-policy"]).toContain("object-src 'none'");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  });

  test("keyboard focus skip-link, labels, and zero external requests pass in live browser", async ({
    page,
  }) => {
    const externalHosts: string[] = [];
    const errors: string[] = [];
    page.on("request", (req) => {
      const url = new URL(req.url());
      if (
        url.protocol.startsWith("http") &&
        url.hostname !== "127.0.0.1" &&
        url.hostname !== "localhost"
      ) {
        externalHosts.push(req.url());
      }
    });
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.goto("/");
    await page.keyboard.press("Tab");
    const skipLink = page.getByRole("link", { name: "Skip to main content" });
    await expect(skipLink).toBeFocused();

    // Check every tool page loads cleanly with single visible H1 and zero console errors
    for (const route of TOOL_ROUTES) {
      await page.goto(route);
      await expect(page.locator("h1")).toBeVisible();
      await expect(page.getByRole("button", { name: "Browse files" })).toBeVisible();
    }

    expect(externalHosts).toEqual([]);
    expect(errors).toEqual([]);
  });
});
