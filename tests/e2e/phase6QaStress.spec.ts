import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test, type Download, type Page } from "@playwright/test";
import { PDFDocument } from "pdf-lib";

const fixturesDir = path.resolve(__dirname, "../fixtures/generated");
const screenshotsDir = path.resolve(__dirname, "../../test-results/qa-screenshots");

function fixturePath(name: string): string {
  return path.join(fixturesDir, name);
}

async function readDownloadBytes(download: Download): Promise<Uint8Array> {
  const targetPath = await download.path();
  if (!targetPath) {
    throw new Error("Playwright download path was null.");
  }
  return new Uint8Array(fs.readFileSync(targetPath));
}

async function installObjectUrlTracker(page: Page) {
  await page.addInitScript(() => {
    const active = new Set<string>();
    let created = 0;
    let revoked = 0;
    const origCreate = URL.createObjectURL.bind(URL);
    const origRevoke = URL.revokeObjectURL.bind(URL);

    URL.createObjectURL = function patchedCreate(obj: Blob | MediaSource): string {
      const url = origCreate(obj);
      active.add(url);
      created += 1;
      return url;
    };

    URL.revokeObjectURL = function patchedRevoke(url: string): void {
      if (active.has(url)) {
        active.delete(url);
        revoked += 1;
      }
      origRevoke(url);
    };

    (window as unknown as Record<string, unknown>).__urlTracker = () => ({
      active: active.size,
      created,
      revoked,
    });
  });
}

async function getUrlTrackerStats(
  page: Page,
): Promise<{ active: number; created: number; revoked: number }> {
  return page.evaluate(() => {
    const fn = (window as unknown as Record<string, (() => { active: number; created: number; revoked: number }) | undefined>).__urlTracker;
    return fn ? fn() : { active: -1, created: -1, revoked: -1 };
  });
}

const VIEWPORTS = [
  { name: "desktop-1920x1080", width: 1920, height: 1080, isMobileUi: false },
  { name: "desktop-1440x900", width: 1440, height: 900, isMobileUi: false },
  { name: "laptop-1366x768", width: 1366, height: 768, isMobileUi: false },
  { name: "tablet-768x1024", width: 768, height: 1024, isMobileUi: false },
  { name: "mobile-430x932", width: 430, height: 932, isMobileUi: true },
  { name: "mobile-390x844", width: 390, height: 844, isMobileUi: true },
  { name: "mobile-360x780", width: 360, height: 780, isMobileUi: true },
  { name: "small-mobile-320x568", width: 320, height: 568, isMobileUi: true },
] as const;

const ALL_PUBLIC_ROUTES = [
  "/",
  "/pdf-tools/",
  "/merge-pdf/",
  "/split-pdf/",
  "/jpg-to-pdf/",
  "/rotate-pdf/",
  "/pdf-to-jpg/",
  "/compress-pdf/",
  "/pdf-info/",
  "/image-tools/",
  "/compress-image/",
  "/crop-image/",
  "/image-metadata/",
  "/compress-image-to-kb/",
  "/passport-photo-resizer/",
  "/guides/",
  "/guides/us-letter-vs-a4-pdf-page-size/",
  "/about/",
  "/contact/",
] as const;

test.describe("Phase 6 Cross-Viewport & Stress QA", () => {
  test.beforeEach(({}, testInfo) => {
    // Run viewport/stress suite once on desktop-chromium project to avoid duplicating manual viewports across 2 projects
    test.skip(testInfo.project.name !== "desktop-chromium", "Matrix runs explicitly across 8 viewports");
  });

  test("cross-viewport layout, overflow, clipped controls, and mobile nav across 8 viewports", async ({
    browser,
  }) => {
    test.setTimeout(180_000);
    fs.mkdirSync(screenshotsDir, { recursive: true });

    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        hasTouch: vp.isMobileUi,
        isMobile: vp.isMobileUi,
      });
      const page = await context.newPage();
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (msg) => {
        if (msg.type() === "error") errors.push(msg.text());
      });

      for (const route of ALL_PUBLIC_ROUTES) {
        await page.goto(route);
        await expect(page.locator("h1")).toBeVisible();

        const layoutAudit = await page.evaluate(() => {
          const docOverflow = document.documentElement.scrollWidth > window.innerWidth;
          const h1Rect = document.querySelector("h1")?.getBoundingClientRect();
          const buttons = Array.from(document.querySelectorAll("button, a[href]")).filter((el) => {
            const r = el.getBoundingClientRect();
            return r.width > 0 && r.height > 0;
          });
          const clippedButtons = buttons
            .filter((el) => {
              const r = el.getBoundingClientRect();
              return r.right > window.innerWidth + 1 || r.left < -1;
            })
            .map((el) => el.textContent?.trim() || el.getAttribute("aria-label") || "unnamed");

          return {
            docOverflow,
            scrollWidth: document.documentElement.scrollWidth,
            innerWidth: window.innerWidth,
            h1Visible: !!h1Rect && h1Rect.width > 0 && h1Rect.height > 0,
            clippedButtons,
          };
        });

        expect(
          layoutAudit.docOverflow,
          `Horizontal overflow on ${route} at ${vp.name}: scrollWidth=${layoutAudit.scrollWidth} > innerWidth=${layoutAudit.innerWidth}`,
        ).toBe(false);
        expect(layoutAudit.h1Visible, `H1 missing on ${route} at ${vp.name}`).toBe(true);
        expect(
          layoutAudit.clippedButtons,
          `Clipped buttons on ${route} at ${vp.name}`,
        ).toEqual([]);
      }

      // Mobile menu check on small viewports
      await page.goto("/");
      if (vp.isMobileUi) {
        const toggle = page.getByRole("button", { name: /open navigation menu/i });
        await expect(toggle).toBeVisible();
        await toggle.click();
        await expect(page.locator("#mobile-nav-panel")).toBeVisible();
        await page.screenshot({
          path: path.join(screenshotsDir, `home-${vp.name}.png`),
          fullPage: false,
        });
        await page.getByRole("button", { name: /close navigation menu/i }).click();
      } else {
        await expect(page.getByRole("navigation", { name: "Primary navigation" })).toBeVisible();
        if (vp.name === "desktop-1920x1080") {
          await page.screenshot({
            path: path.join(screenshotsDir, `home-${vp.name}.png`),
            fullPage: false,
          });
        }
      }

      // Verify thumbnail sizing & touch/click friendliness on Split PDF at small mobile & desktop
      await page.goto("/split-pdf/");
      await expect(
        page.getByText(/Mobile memory guardrails active|Desktop limits active/i),
      ).toBeVisible();
      await page.getByLabel("Select files to process").setInputFiles(fixturePath("valid-multipage-5.pdf"));
      await expect(page.getByText(/Showing pages/i)).toBeVisible({ timeout: 15000 });
      await page.waitForFunction(() => document.querySelectorAll("img").length === 5, null, {
        timeout: 15000,
      });

      const thumbCheck = await page.evaluate(() => {
        const imgs = Array.from(document.querySelectorAll("img"));
        return imgs.map((img) => {
          const r = img.getBoundingClientRect();
          return {
            w: r.width,
            h: r.height,
            naturalW: img.naturalWidth,
            alt: img.getAttribute("alt") || "",
          };
        });
      });
      expect(thumbCheck.length).toBe(5);
      for (const thumb of thumbCheck) {
        expect(thumb.naturalW).toBeGreaterThan(0);
        expect(thumb.w).toBeGreaterThan(20);
        expect(thumb.w).toBeLessThanOrEqual(240);
        expect(thumb.alt).toMatch(/Page \d+/);
      }

      if (vp.name === "small-mobile-320x568" || vp.name === "desktop-1920x1080") {
        await page.screenshot({
          path: path.join(screenshotsDir, `split-pdf-${vp.name}.png`),
          fullPage: false,
        });
      }

      expect(errors).toEqual([]);
      await context.close();
    }
  });

  test("stress & memory: 50-page pagination, 5x merge/reset ObjectURL parity, batch images, tool switching, and mobile limits", async ({
    browser,
  }) => {
    test.setTimeout(90_000);
    const context = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    const page = await context.newPage();
    await installObjectUrlTracker(page);

    const externalRequests: string[] = [];
    const errors: string[] = [];
    page.on("request", (req) => {
      const url = new URL(req.url());
      if (url.protocol.startsWith("http") && url.hostname !== "127.0.0.1" && url.hostname !== "localhost") {
        externalRequests.push(req.url());
      }
    });
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    // 1. Repeated Merge + Reset cycles (5 iterations) -> verify 0 leaked ObjectURLs
    await page.goto("/merge-pdf/");
    for (let cycle = 1; cycle <= 5; cycle += 1) {
      await page.getByLabel("Select files to process").setInputFiles([
        fixturePath("valid-single.pdf"),
        fixturePath("valid-multipage-5.pdf"),
      ]);
      await page.getByRole("button", { name: "Merge PDFs" }).click();
      await expect(page.getByRole("link", { name: /download/i })).toBeVisible({ timeout: 15000 });
      await page.getByRole("button", { name: "Reset" }).click();
    }
    await page.waitForTimeout(150);
    const mergeStats = await getUrlTrackerStats(page);
    console.log(`[MEMORY] After 5 Merge/Reset cycles: ${JSON.stringify(mergeStats)}`);
    expect(mergeStats.created).toBeGreaterThanOrEqual(5);
    expect(mergeStats.active).toBe(0);

    // 2. Repeated 50-page thumbnail pagination & tool switching mid-session
    await page.goto("/split-pdf/");
    const thumbStart = performance.now();
    await page.getByLabel("Select files to process").setInputFiles(fixturePath("valid-large-50p.pdf"));
    await expect(page.getByText(/Showing pages 1–20 of 50/i)).toBeVisible({ timeout: 20000 });
    await page.waitForFunction(() => document.querySelectorAll("img").length === 20, null, {
      timeout: 20000,
    });
    const thumbFirstSliceMs = Math.round(performance.now() - thumbStart);
    console.log(`[PERF] 50-page PDF first 20 thumbnails rendered in ${thumbFirstSliceMs} ms`);

    // Navigate slices repeatedly
    await page.getByRole("button", { name: "Next" }).click();
    await expect(page.getByText(/Showing pages 21–40 of 50/i)).toBeVisible({ timeout: 15000 });
    await page.getByRole("button", { name: "Next" }).click();
    await expect(page.getByText(/Showing pages 41–50 of 50/i)).toBeVisible({ timeout: 15000 });
    await page.getByRole("button", { name: "Prev" }).click();
    await expect(page.getByText(/Showing pages 21–40 of 50/i)).toBeVisible({ timeout: 15000 });

    // Switch tools immediately via client link while thumbnails are mounted
    await page.getByRole("link", { name: "Rotate PDF" }).first().click();
    await expect(page.getByRole("heading", { name: "Rotate PDF", exact: true })).toBeVisible();
    await page.waitForTimeout(200);
    const afterSwitchStats = await getUrlTrackerStats(page);
    console.log(`[MEMORY] After Split->Rotate tool switch: ${JSON.stringify(afterSwitchStats)}`);
    expect(afterSwitchStats.active).toBe(0);

    // 3. 50-page Rotate PDF execution & measurement
    const rotateStart = performance.now();
    await page.getByLabel("Select files to process").setInputFiles(fixturePath("valid-large-50p.pdf"));
    await expect(page.getByText(/Showing pages/i)).toBeVisible({ timeout: 20000 });
    await page.getByRole("button", { name: /Rotate All \+90/i }).click();
    await page.getByRole("button", { name: "Apply Rotation & Save PDF" }).click();
    const rotateLink = page.getByRole("link", { name: /download/i });
    await expect(rotateLink).toBeVisible({ timeout: 25000 });
    const rotateMs = Math.round(performance.now() - rotateStart);
    console.log(`[PERF] 50-page Rotate PDF completed in ${rotateMs} ms`);

    const [rotateDl] = await Promise.all([page.waitForEvent("download"), rotateLink.click()]);
    const rotated50 = await PDFDocument.load(await readDownloadBytes(rotateDl));
    expect(rotated50.getPageCount()).toBe(50);
    expect(rotated50.getPage(49).getRotation().angle).toBe(90);

    // 4. Large image batch (15 mixed JPG/PNG images) in JPG to PDF
    await page.goto("/jpg-to-pdf/");
    const jpgBatch = Array.from({ length: 15 }, (_, idx) =>
      fixturePath(idx % 2 === 0 ? "valid-sample.jpg" : "valid-sample.png"),
    );
    await page.getByLabel("Select files to process").setInputFiles(jpgBatch);
    await expect(page.getByText(/Selected \(15 files\)/i)).toBeVisible();
    await page.getByRole("button", { name: "Create PDF" }).click();
    const jpgPdfLink = page.getByRole("link", { name: /download/i });
    await expect(jpgPdfLink).toBeVisible({ timeout: 20000 });
    const [jpgPdfDl] = await Promise.all([page.waitForEvent("download"), jpgPdfLink.click()]);
    expect((await PDFDocument.load(await readDownloadBytes(jpgPdfDl))).getPageCount()).toBe(15);

    await page.getByRole("button", { name: "Reset" }).click();
    await page.waitForTimeout(150);
    expect((await getUrlTrackerStats(page)).active).toBe(0);

    expect(externalRequests).toEqual([]);
    expect(errors).toEqual([]);
    await context.close();

    // 5. Mobile near-limit soft warning (28 MB valid PDF) & hard cap rejection (52 MB)
    const mobileCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    const mobilePage = await mobileCtx.newPage();
    await mobilePage.goto("/merge-pdf/");

    const buildValidPaddedPdf = (padBytes: number): Buffer => {
      const streamData = `BT /F1 18 Tf 72 720 Td (Near Limit Test) Tj ET\n% ${"A".repeat(padBytes)}`;
      const objs = [
        "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>\nendobj\n",
        `4 0 obj\n<< /Length ${Buffer.byteLength(streamData, "latin1")} >>\nstream\n${streamData}\nendstream\nendobj\n`,
        "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
      ];
      let body = "%PDF-1.4\n";
      const offsets = [0];
      for (const obj of objs) {
        offsets.push(Buffer.byteLength(body, "latin1"));
        body += obj;
      }
      const xrefOffset = Buffer.byteLength(body, "latin1");
      body += `xref\n0 6\n0000000000 65535 f \n`;
      for (let i = 1; i < offsets.length; i += 1) {
        body += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
      }
      body += `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
      return Buffer.from(body, "latin1");
    };

    const valid28MbPdf = buildValidPaddedPdf(28 * 1024 * 1024);
    await mobilePage.getByLabel("Select files to process").setInputFiles({
      name: "near-limit-28mb.pdf",
      mimeType: "application/pdf",
      buffer: valid28MbPdf,
    });
    await expect(mobilePage.getByRole("status")).toContainText(/Large file detected/i);
    await expect(mobilePage.getByText("near-limit-28mb.pdf")).toBeVisible();

    const overLimit52MbPath = path.join(os.tmpdir(), "filesdad-qa-overlimit-52mb.pdf");
    fs.writeFileSync(
      overLimit52MbPath,
      Buffer.concat([Buffer.from("%PDF-1.4\n", "latin1"), Buffer.alloc(52 * 1024 * 1024, 0x20)]),
    );
    try {
      await mobilePage.getByLabel("Select files to process").setInputFiles(overLimit52MbPath);
      await expect(mobilePage.getByTestId("workspace-error")).toContainText(
        /exceeds the 50(?:\.0)? MB/i,
      );
    } finally {
      fs.rmSync(overLimit52MbPath, { force: true });
    }

    await mobileCtx.close();
  });

  test("performance timings across core routes", async ({ page }) => {
    for (const route of ["/", "/pdf-tools/", "/compress-pdf/", "/pdf-to-jpg/"]) {
      const start = performance.now();
      await page.goto(route, { waitUntil: "load" });
      const wallMs = Math.round(performance.now() - start);
      const navTiming = await page.evaluate(() => {
        const entry = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
        return entry
          ? {
              domContentLoadedMs: Math.round(entry.domContentLoadedEventEnd),
              loadEventMs: Math.round(entry.loadEventEnd),
              transferBytes: entry.transferSize,
            }
          : null;
      });
      console.log(`[PERF] Route ${route}: wall=${wallMs}ms, nav=${JSON.stringify(navTiming)}`);
      expect(wallMs).toBeLessThan(5000);
    }
  });
});
