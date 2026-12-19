import fs from "node:fs";
import path from "node:path";
import { expect, test, type Download, type Page } from "@playwright/test";

const fixturesDir = path.resolve(__dirname, "../fixtures/generated");

function fixturePath(name: string): string {
  return path.join(fixturesDir, name);
}

async function waitForHydration(page: Page) {
  await expect(page.getByText(/Desktop limits active|Mobile memory guardrails active/i)).toBeVisible();
}

async function readDownloadBytes(download: Download): Promise<Uint8Array> {
  const targetPath = await download.path();
  if (!targetPath) throw new Error("Playwright download path was null.");
  return new Uint8Array(fs.readFileSync(targetPath));
}

async function decodeOutputDimensions(
  page: Page,
  bytes: Uint8Array,
  mime: string,
): Promise<{ width: number; height: number }> {
  return page.evaluate(
    async ({ byteArr, type }) => {
      const blob = new Blob([new Uint8Array(byteArr)], { type });
      const url = URL.createObjectURL(blob);
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error("Failed to decode output image"));
          el.src = url;
        });
        return { width: img.naturalWidth, height: img.naturalHeight };
      } finally {
        URL.revokeObjectURL(url);
      }
    },
    { byteArr: Array.from(bytes), type: mime },
  );
}

test.describe("Approved Roadmap Releases E2E", () => {
  test("Release 1: /pdf-info/ inspects PDF pages/dimensions, detects encrypted PDF, and resets cleanly", async ({
    page,
  }) => {
    const externalRequests: string[] = [];
    page.on("request", (req) => {
      const url = new URL(req.url());
      if (url.protocol.startsWith("http") && url.hostname !== "127.0.0.1" && url.hostname !== "localhost") {
        externalRequests.push(req.url());
      }
    });

    await page.goto("/pdf-info/");
    await waitForHydration(page);

    // Reject invalid header
    await page.getByLabel("Select files to process").setInputFiles(fixturePath("corrupted-header.pdf"));
    await expect(page.getByTestId("workspace-error")).toBeVisible();

    // Inspect valid 5-page PDF
    await page.getByLabel("Select files to process").setInputFiles(fixturePath("valid-multipage-5.pdf"));
    await page.getByRole("button", { name: "Inspect PDF" }).click();

    await expect(page.getByText("PDF inspection complete")).toBeVisible();
    await expect(page.getByText("612 × 792 pt")).toHaveCount(5);
    await expect(page.getByText("US Letter").first()).toBeVisible();
    await expect(page.getByText("Not encrypted")).toBeVisible();

    // Reset via "Inspect another PDF"
    await page.getByRole("button", { name: "Inspect another PDF" }).click();
    await expect(page.getByText("PDF inspection complete")).toHaveCount(0);

    // Inspect encrypted PDF cleanly
    await page.getByLabel("Select files to process").setInputFiles(fixturePath("encrypted-mock.pdf"));
    await page.getByRole("button", { name: "Inspect PDF" }).click();
    await expect(page.getByText("PDF inspection complete")).toBeVisible();
    await expect(page.getByText(/Encrypted \/ Password-protected/i).first()).toBeVisible();

    expect(externalRequests).toEqual([]);
  });

  test("Release 2: /guides/ hub and article navigation work without errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto("/guides/");
    await expect(page.getByRole("heading", { name: "PDF & Image Guides" })).toBeVisible();

    await page
      .getByRole("link", { name: /US Letter vs A4: Choosing the Correct PDF Page Size/i })
      .click();
    await expect(
      page.getByRole("heading", { name: "US Letter vs A4: Choosing the Correct PDF Page Size" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: /Check an existing PDF's paper size/i })).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("Release 3: /image-metadata/, /compress-image-to-kb/, and /passport-photo-resizer/ run locally", async ({
    page,
  }) => {
    const externalRequests: string[] = [];
    page.on("request", (req) => {
      const url = new URL(req.url());
      if (url.protocol.startsWith("http") && url.hostname !== "127.0.0.1" && url.hostname !== "localhost") {
        externalRequests.push(req.url());
      }
    });

    // 3A. Image Metadata & EXIF Stripper
    await page.goto("/image-metadata/");
    await waitForHydration(page);
    await page.getByLabel("Select files to process").setInputFiles(fixturePath("valid-photo-512.jpg"));
    await expect(page.getByText("512 × 512 px").first()).toBeVisible();
    await page.getByRole("button", { name: "Remove EXIF & Export Clean Image" }).click();
    await expect(page.getByText("Metadata-free image ready")).toBeVisible();
    await expect(page.getByText(/0 EXIF, GPS, or XMP blocks remain/i)).toBeVisible();

    const cleanDlPromise = page.waitForEvent("download");
    await page.getByRole("link", { name: /download/i }).click();
    const cleanBytes = await readDownloadBytes(await cleanDlPromise);
    expect(cleanBytes[0]).toBe(0xff);
    expect(cleanBytes[1]).toBe(0xd8);

    // 3B. Exact Target KB Compressor
    await page.goto("/compress-image-to-kb/");
    await waitForHydration(page);
    await page.getByLabel("Select files to process").setInputFiles(fixturePath("valid-photo-512.jpg"));
    await page.getByRole("button", { name: "50 KB", exact: true }).click();
    await page.getByRole("button", { name: "Compress to Target KB" }).click();
    await expect(page.getByText("Processing complete")).toBeVisible();
    await expect(page.getByText(/Under 50 KB Target/i)).toBeVisible();

    const kbDlPromise = page.waitForEvent("download");
    await page.getByRole("link", { name: /download/i }).click();
    const kbBytes = await readDownloadBytes(await kbDlPromise);
    expect(kbBytes.byteLength).toBeLessThanOrEqual(50 * 1024);

    // 3C. Passport Photo Resizer
    await page.goto("/passport-photo-resizer/");
    await waitForHydration(page);
    await page.getByLabel("Select files to process").setInputFiles(fixturePath("valid-photo-512.jpg"));
    await expect(page.getByText("600 × 600 px").first()).toBeVisible();
    await page.getByRole("button", { name: "Crop & Export ID Photo" }).click();
    await expect(page.getByText("ID Photo Export Ready")).toBeVisible();

    const idDlPromise = page.waitForEvent("download");
    await page.getByRole("link", { name: /download/i }).click();
    const idBytes = await readDownloadBytes(await idDlPromise);
    const decoded = await decodeOutputDimensions(page, idBytes, "image/jpeg");
    expect(decoded).toEqual({ width: 600, height: 600 });

    expect(externalRequests).toEqual([]);
  });
});
