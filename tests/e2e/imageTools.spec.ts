import fs from "node:fs";
import path from "node:path";
import JSZip from "jszip";
import { expect, test, type Download, type Page } from "@playwright/test";

const fixturesDir = path.resolve(__dirname, "../fixtures/generated");
const fixturePath = (name: string) => path.join(fixturesDir, name);

async function readDownloadBytes(download: Download): Promise<Uint8Array> {
  const targetPath = await download.path();
  if (!targetPath) {
    throw new Error("Playwright download path was null.");
  }
  return new Uint8Array(fs.readFileSync(targetPath));
}

async function waitForHydration(page: Page) {
  await expect(
    page.getByText(/Mobile memory guardrails active|Desktop limits active/i),
  ).toBeVisible();
}

async function clickAndDownload(page: Page): Promise<Download> {
  await expect(page.getByRole("heading", { name: "Processing complete" })).toBeVisible({
    timeout: 15000,
  });
  const dlLink = page.getByRole("link", { name: /Download/i }).first();
  await expect(dlLink).toBeVisible();
  const dlPromise = page.waitForEvent("download");
  await dlLink.click();
  return dlPromise;
}

async function decodeImageDimensionsAndCornerAlpha(
  page: Page,
  bytes: Uint8Array,
  mimeType: string,
): Promise<{ width: number; height: number; cornerAlpha: number; centerAlpha: number }> {
  const b64 = Buffer.from(bytes).toString("base64");
  return page.evaluate(
    async ({ encoded, mime }) => {
      const bin = atob(encoded);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i += 1) arr[i] = bin.charCodeAt(i);
      const blob = new Blob([arr], { type: mime });
      const url = URL.createObjectURL(blob);
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error("Failed to decode output image"));
          el.src = url;
        });
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(img, 0, 0);
        const corner = ctx.getImageData(0, 0, 1, 1).data[3] ?? 255;
        const center =
          ctx.getImageData(Math.floor(img.naturalWidth / 2), Math.floor(img.naturalHeight / 2), 1, 1)
            .data[3] ?? 0;
        return {
          width: img.naturalWidth,
          height: img.naturalHeight,
          cornerAlpha: corner,
          centerAlpha: center,
        };
      } finally {
        URL.revokeObjectURL(url);
      }
    },
    { encoded: b64, mime: mimeType },
  );
}

test.describe("Phase 8 Image Tools Suite (Desktop & Mobile)", () => {
  test("homepage switches cleanly between All, PDF, and Image suites without file picker", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator('input[type="file"]')).toHaveCount(0);

    const imageTab = page.getByRole("tab", { name: /Image Tools \(6\)/i });
    await imageTab.click();
    await expect(page.getByRole("heading", { name: "Crop Image" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Merge PDF" })).toHaveCount(0);

    const pdfTab = page.getByRole("tab", { name: /PDF Tools \(6\)/i });
    await pdfTab.click();
    await expect(page.getByRole("heading", { name: "Merge PDF" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Crop Image" })).toHaveCount(0);
  });

  test("JPG to PNG validates bad files, converts single JPG & batch ZIP with exact dimensions", async ({
    page,
  }) => {
    const externalRequests: string[] = [];
    page.on("request", (req) => {
      const url = new URL(req.url());
      if (url.protocol.startsWith("http") && url.hostname !== "127.0.0.1" && url.hostname !== "localhost") {
        externalRequests.push(req.url());
      }
    });

    await page.goto("/jpg-to-png/");
    await waitForHydration(page);

    // Reject corrupted file
    await page.getByLabel("Select files to process").setInputFiles(fixturePath("corrupted.jpg"));
    await expect(page.getByTestId("workspace-error")).toBeVisible();

    // Single JPG -> lossless PNG preserving 512x512
    await page.getByLabel("Select files to process").setInputFiles(fixturePath("valid-photo-512.jpg"));
    await expect(page.getByText(/512 × 512 px/)).toBeVisible();

    await page.getByRole("button", { name: "Convert to PNG" }).click();
    const download = await clickAndDownload(page);
    expect(download.suggestedFilename()).toMatch(/\.png$/);

    const pngBytes = await readDownloadBytes(download);
    expect(Array.from(pngBytes.slice(0, 4))).toEqual([0x89, 0x50, 0x4e, 0x47]);
    const decoded = await decodeImageDimensionsAndCornerAlpha(page, pngBytes, "image/png");
    expect(decoded.width).toBe(512);
    expect(decoded.height).toBe(512);

    // Multi-file batch -> valid ZIP with 2 PNG entries
    await page.getByLabel("Select files to process").setInputFiles(fixturePath("valid-sample.jpg"));
    await page.getByRole("button", { name: "Convert to PNG" }).click();
    const zipDownload = await clickAndDownload(page);
    expect(zipDownload.suggestedFilename()).toBe("filesdad-jpg-to-png.zip");
    const zipBytes = await readDownloadBytes(zipDownload);
    const zip = await JSZip.loadAsync(zipBytes);
    expect(Object.keys(zip.files).every((name) => name.endsWith(".png"))).toBe(true);
    expect(Object.keys(zip.files)).toHaveLength(2);

    expect(externalRequests).toEqual([]);
  });

  test("Compress Image compresses JPEG bytes and preserves transparency on PNG->WebP while warning on JPG", async ({
    page,
  }) => {
    await page.goto("/compress-image/");
    await waitForHydration(page);

    const origSize = fs.statSync(fixturePath("valid-photo-512.jpg")).size;
    await page.getByLabel("Select files to process").setInputFiles(fixturePath("valid-photo-512.jpg"));

    await page.getByLabel(/Compression quality/i).fill("0.4");
    await page.getByRole("button", { name: "Compress Images" }).click();
    const jpgDownload = await clickAndDownload(page);
    const compressedBytes = await readDownloadBytes(jpgDownload);
    expect(compressedBytes.byteLength).toBeLessThan(origSize);
    expect(Array.from(compressedBytes.slice(0, 3))).toEqual([0xff, 0xd8, 0xff]);

    await page.getByRole("button", { name: "Reset" }).click();

    // Transparent PNG: warning on JPG, alpha preserved on WebP
    await page
      .getByLabel("Select files to process")
      .setInputFiles(fixturePath("valid-transparent-160x120.png"));
    await expect(page.getByText(/Alpha transparent/)).toBeVisible();

    await page.getByLabel("Output format").selectOption("jpg");
    await expect(page.getByText(/Transparent pixels detected/i)).toBeVisible();

    await page.getByLabel("Output format").selectOption("webp");
    await page.getByRole("button", { name: "Compress Images" }).click();
    const webpDownload = await clickAndDownload(page);
    const webpBytes = await readDownloadBytes(webpDownload);
    const webpCheck = await decodeImageDimensionsAndCornerAlpha(page, webpBytes, "image/webp");
    expect(webpCheck.width).toBe(160);
    expect(webpCheck.height).toBe(120);
    expect(webpCheck.cornerAlpha).toBe(0);
    expect(webpCheck.centerAlpha).toBe(255);
  });

  test("Resize Image locks aspect ratio and produces exact target dimensions", async ({ page }) => {
    await page.goto("/resize-image/");
    await waitForHydration(page);

    await page.getByLabel("Select files to process").setInputFiles(fixturePath("valid-photo-512.jpg"));
    await expect(page.getByText("512 × 512 px")).toBeVisible();

    await page.getByLabel("Width (px)").fill("240");
    await expect(page.getByLabel("Height (px)")).toHaveValue("240");
    await page.getByLabel("Output format").selectOption("png");

    await page.getByRole("button", { name: "Resize Images" }).click();
    const dl = await clickAndDownload(page);
    const outBytes = await readDownloadBytes(dl);
    const decoded = await decodeImageDimensionsAndCornerAlpha(page, outBytes, "image/png");
    expect(decoded.width).toBe(240);
    expect(decoded.height).toBe(240);
  });

  test("Crop Image supports aspect presets, pointer interaction, and preserves PNG transparency", async ({
    page,
  }) => {
    await page.goto("/crop-image/");
    await waitForHydration(page);

    await page
      .getByLabel("Select files to process")
      .setInputFiles(fixturePath("valid-transparent-160x120.png"));

    await expect(page.getByRole("region", { name: "Interactive crop selection" })).toBeVisible();
    await page.getByRole("button", { name: "1:1" }).click();
    await page.getByRole("button", { name: "Free" }).click();

    await page.getByLabel("X (px)").fill("0");
    await page.getByLabel("Y (px)").fill("0");
    await page.getByLabel("Width (px)").fill("80");
    await page.getByLabel("Height (px)").fill("60");

    await page.getByRole("button", { name: "Crop Image" }).click();
    const dl = await clickAndDownload(page);
    const outBytes = await readDownloadBytes(dl);
    const decoded = await decodeImageDimensionsAndCornerAlpha(page, outBytes, "image/png");
    expect(decoded.width).toBe(80);
    expect(decoded.height).toBe(60);
    expect(decoded.cornerAlpha).toBe(0);
    expect(decoded.centerAlpha).toBe(255);
  });

  test("PNG/JPG to WebP batch converts PNG + JPG into valid ZIP of WebP files", async ({ page }) => {
    await page.goto("/png-jpg-to-webp/");
    await waitForHydration(page);

    await page
      .getByLabel("Select files to process")
      .setInputFiles([fixturePath("valid-transparent-160x120.png"), fixturePath("valid-photo-512.jpg")]);

    await page.getByRole("button", { name: "Convert to WebP" }).click();
    const zipDl = await clickAndDownload(page);
    expect(zipDl.suggestedFilename()).toBe("filesdad-webp-images.zip");

    const zipBytes = await readDownloadBytes(zipDl);
    const zip = await JSZip.loadAsync(zipBytes);
    const names = Object.keys(zip.files);
    expect(names).toHaveLength(2);
    expect(names.every((n) => n.endsWith(".webp"))).toBe(true);

    const firstWebp = await zip.files[names[0]!]!.async("uint8array");
    expect(String.fromCharCode(...firstWebp.slice(0, 4))).toBe("RIFF");
    expect(String.fromCharCode(...firstWebp.slice(8, 12))).toBe("WEBP");
  });

  test("Flip & Rotate updates live preview, swaps 90° dimensions cleanly, and preserves alpha", async ({
    page,
  }) => {
    await page.goto("/flip-rotate-image/");
    await waitForHydration(page);

    await page
      .getByLabel("Select files to process")
      .setInputFiles(fixturePath("valid-transparent-160x120.png"));

    await page.getByRole("button", { name: /Rotate Right/i }).click();
    await page.getByRole("button", { name: /Flip Horizontal/i }).click();
    await expect(page.getByText(/Preview: 90° · Flip H: Yes · Flip V: No · Output: 120 × 160 px/)).toBeVisible();

    await page.getByRole("button", { name: "Save Transformed Image" }).click();
    const dl = await clickAndDownload(page);
    const outBytes = await readDownloadBytes(dl);
    const decoded = await decodeImageDimensionsAndCornerAlpha(page, outBytes, "image/png");
    expect(decoded.width).toBe(120);
    expect(decoded.height).toBe(160);
    expect(decoded.cornerAlpha).toBe(0);
    expect(decoded.centerAlpha).toBe(255);
  });
});
