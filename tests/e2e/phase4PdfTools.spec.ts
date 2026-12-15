import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { expect, test, type Download } from "@playwright/test";
import JSZip from "jszip";
import { PDFDocument } from "pdf-lib";

const fixturesDir = path.resolve(__dirname, "../fixtures/generated");
const nodeWorkerUrl = pathToFileURL(
  path.resolve(__dirname, "../../node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs"),
).href;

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

function hasJpegHeader(bytes: Uint8Array): boolean {
  return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

async function extractTextFromPdfNode(bytes: Uint8Array): Promise<{ text: string; itemCount: number }> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = nodeWorkerUrl;
  const task = pdfjs.getDocument({ data: new Uint8Array(bytes), verbosity: 0 });
  const doc = await task.promise;
  try {
    const page = await doc.getPage(1);
    const tc = await page.getTextContent();
    const strings = tc.items.map((item) => ("str" in item ? item.str : ""));
    page.cleanup();
    return {
      text: strings.join(" "),
      itemCount: tc.items.length,
    };
  } finally {
    await task.destroy();
  }
}

test.describe("Phase 4 PDF Tools (PDF to JPG & Compress PDF)", () => {
  test("PDF to JPG validates bad files, renders selected pages to valid JPG + ZIP, and handles 50-page PDF + cancellation", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.goto("/pdf-to-jpg/");
    const input = page.getByLabel("Select files to process");

    // Reject bad files
    await input.setInputFiles(fixturePath("empty.pdf"));
    await expect(page.getByTestId("workspace-error")).toContainText(/empty/i);

    await input.setInputFiles(fixturePath("disguised-exe.pdf"));
    await expect(page.getByTestId("workspace-error")).toContainText(/valid PDF file signature/i);

    await input.setInputFiles(fixturePath("encrypted-mock.pdf"));
    await expect(page.getByTestId("workspace-error")).toContainText(/encrypted/i);

    // Selected pages export on 5-page PDF
    await input.setInputFiles(fixturePath("valid-multipage-5.pdf"));
    await expect(page.getByText(/Showing pages/i)).toBeVisible({ timeout: 15000 });

    await page.getByLabel("Selected pages").check();
    await page.getByLabel(/Pages to export/i).fill("1-2, 4");
    await page.getByLabel("Resolution scale").selectOption("1.5");
    await page.getByRole("button", { name: "Convert to JPG" }).click();

    const zipLink = page.getByRole("link", { name: /download/i }).first();
    await expect(zipLink).toBeVisible({ timeout: 15000 });

    // Validate ZIP download contents (3 valid JPEGs)
    const [zipDownload] = await Promise.all([page.waitForEvent("download"), zipLink.click()]);
    const zipBytes = await readDownloadBytes(zipDownload);
    const zip = await JSZip.loadAsync(zipBytes);
    const entryNames = Object.keys(zip.files).sort();
    expect(entryNames).toEqual([
      "valid-multipage-5-page-01.jpg",
      "valid-multipage-5-page-02.jpg",
      "valid-multipage-5-page-04.jpg",
    ]);
    for (const entryName of entryNames) {
      const jpgData = await zip.files[entryName]!.async("uint8array");
      expect(hasJpegHeader(jpgData)).toBe(true);
      expect(jpgData.length).toBeGreaterThan(500);
    }

    // Validate individual JPG download & decoded dimensions in browser
    const singleJpgLink = page.getByRole("link", { name: /download/i }).nth(1);
    const [jpgDownload] = await Promise.all([
      page.waitForEvent("download"),
      singleJpgLink.click(),
    ]);
    const singleJpgBytes = await readDownloadBytes(jpgDownload);
    expect(hasJpegHeader(singleJpgBytes)).toBe(true);
    const dims = await page.evaluate(async (arr) => {
      const blob = new Blob([new Uint8Array(arr)], { type: "image/jpeg" });
      const bmp = await createImageBitmap(blob);
      const out = { w: bmp.width, h: bmp.height };
      bmp.close();
      return out;
    }, Array.from(singleJpgBytes));
    expect(dims.w).toBeGreaterThan(400);
    expect(dims.h).toBeGreaterThan(500);

    // Large 50-page PDF: test cancellation first, then full ZIP export
    await page.getByRole("button", { name: "Reset" }).click();
    await input.setInputFiles(fixturePath("valid-large-50p.pdf"));
    await expect(page.getByText(/Showing pages/i)).toBeVisible({ timeout: 15000 });
    await page.getByLabel("All pages").check();
    await page.getByLabel("Resolution scale").selectOption("1");
    await page.getByRole("button", { name: "Convert to JPG" }).click();

    const cancelBtn = page.getByRole("button", { name: "Cancel" });
    if (await cancelBtn.isVisible().catch(() => false)) {
      await cancelBtn.click();
      await expect(page.getByText(/Processing cancelled/i)).toBeVisible({ timeout: 5000 });
    }

    // Re-run and verify all 50 JPEGs inside ZIP
    await page.getByRole("button", { name: "Convert to JPG" }).click();
    const largeZipLink = page.getByRole("link", { name: /download/i }).first();
    await expect(largeZipLink).toBeVisible({ timeout: 45000 });
    const [largeZipDownload] = await Promise.all([
      page.waitForEvent("download"),
      largeZipLink.click(),
    ]);
    const largeZip = await JSZip.loadAsync(await readDownloadBytes(largeZipDownload));
    expect(Object.keys(largeZip.files)).toHaveLength(50);

    expect(errors).toEqual([]);
  });

  test("Compress PDF runs Mode A (preserving text & skipping unsupported streams) and Mode B (explicit warning + raster PDF)", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.goto("/compress-pdf/");
    const input = page.getByLabel("Select files to process");

    // 1. Mode A on photo-heavy RGB JPEG PDF (should shrink & preserve selectable text)
    await input.setInputFiles(fixturePath("photo-heavy-rgb.pdf"));
    await page.getByRole("button", { name: /Run Structural Optimization/i }).click();
    const modeALink = page.getByRole("link", { name: /download/i });
    await expect(modeALink).toBeVisible({ timeout: 20000 });
    await expect(page.getByText(/Recompressed:\s*1/i)).toBeVisible();

    const [modeADownload] = await Promise.all([page.waitForEvent("download"), modeALink.click()]);
    const modeABytes = await readDownloadBytes(modeADownload);
    const originalPhotoSize = fs.statSync(fixturePath("photo-heavy-rgb.pdf")).size;
    console.log(
      `[BENCHMARK:${test.info().project.name}] photo-heavy-rgb.pdf Mode A: ${originalPhotoSize} -> ${modeABytes.length} bytes`,
    );
    expect(modeABytes.length).toBeLessThan(originalPhotoSize);

    const modeADoc = await PDFDocument.load(modeABytes);
    expect(modeADoc.getPageCount()).toBe(1);

    // Verify selectable text was preserved in Mode A output
    const modeAText = await extractTextFromPdfNode(modeABytes);
    expect(modeAText.text).toContain("FilesDad Selectable Text Preserved");

    // 2. Mode A on unsupported Flate/SMask PNG stream (must skip safely & report honestly)
    await page.getByRole("button", { name: "Reset" }).click();
    await input.setInputFiles(fixturePath("unsupported-flate-alpha.pdf"));
    await page.getByRole("button", { name: /Run Structural Optimization/i }).click();
    await expect(page.getByText(/No meaningful reduction achieved/i)).toBeVisible({ timeout: 15000 });
    await expect(page.getByText(/Recompressed:\s*0/i)).toBeVisible();
    await expect(page.getByText(/Skipped/i).first()).toBeVisible();

    // 3. Mode A on tiny text-only PDF (honest no-reduction message, no silent lossy fallback)
    await page.getByRole("button", { name: "Reset" }).click();
    await input.setInputFiles(fixturePath("valid-single.pdf"));
    await page.getByRole("button", { name: /Run Structural Optimization/i }).click();
    await expect(page.getByText(/No meaningful reduction achieved/i)).toBeVisible({ timeout: 15000 });

    // 3b. Mode A on 50-page text PDF (object stream compression savings)
    await page.getByRole("button", { name: "Reset" }).click();
    await input.setInputFiles(fixturePath("valid-large-50p.pdf"));
    await page.getByRole("button", { name: /Run Structural Optimization/i }).click();
    await expect(modeALink).toBeVisible({ timeout: 20000 });
    const [largeModeADownload] = await Promise.all([page.waitForEvent("download"), modeALink.click()]);
    const largeModeABytes = await readDownloadBytes(largeModeADownload);
    const origLargeSize = fs.statSync(fixturePath("valid-large-50p.pdf")).size;
    console.log(
      `[BENCHMARK:${test.info().project.name}] valid-large-50p.pdf Mode A: ${origLargeSize} -> ${largeModeABytes.length} bytes`,
    );
    expect(largeModeABytes.length).toBeLessThan(origLargeSize);

    // 4. Mode B (Raster) requires explicit confirmation checkbox & flattens pages cleanly
    await page.getByRole("button", { name: "Reset" }).click();
    await input.setInputFiles(fixturePath("photo-heavy-rgb.pdf"));
    await page.getByLabel(/Mode B: Rasterize Pages/i).check();

    const modeBButton = page.getByRole("button", { name: /Compress via Rasterization/i });
    await expect(page.getByText(/Mandatory Lossy Rasterization Warning/i)).toBeVisible();
    await expect(modeBButton).toBeDisabled();

    await page.getByLabel(/I understand Mode B converts pages to flat images/i).check();
    await expect(modeBButton).toBeEnabled();
    await modeBButton.click();

    const modeBLink = page.getByRole("link", { name: /download/i });
    await expect(modeBLink).toBeVisible({ timeout: 25000 });
    const [modeBDownload] = await Promise.all([page.waitForEvent("download"), modeBLink.click()]);
    const modeBBytes = await readDownloadBytes(modeBDownload);
    console.log(
      `[BENCHMARK:${test.info().project.name}] photo-heavy-rgb.pdf Mode B: ${originalPhotoSize} -> ${modeBBytes.length} bytes`,
    );
    expect(modeBBytes.length).toBeLessThan(originalPhotoSize);

    const modeBDoc = await PDFDocument.load(modeBBytes);
    expect(modeBDoc.getPageCount()).toBe(1);
    expect(Math.round(modeBDoc.getPage(0).getSize().width)).toBe(612);
    expect(Math.round(modeBDoc.getPage(0).getSize().height)).toBe(792);

    // Verify Mode B flattened text (0 selectable text items)
    const modeBText = await extractTextFromPdfNode(modeBBytes);
    expect(modeBText.itemCount).toBe(0);

    // 5. Mode B on 5-page text PDF (verifies multi-page preservation & honest size behavior)
    await page.getByRole("button", { name: "Reset" }).click();
    await input.setInputFiles(fixturePath("valid-multipage-5.pdf"));
    await page.getByLabel(/I understand Mode B converts pages to flat images/i).check();
    await modeBButton.click();
    await expect(modeBLink).toBeVisible({ timeout: 25000 });
    const [multiModeBDownload] = await Promise.all([page.waitForEvent("download"), modeBLink.click()]);
    const multiModeBBytes = await readDownloadBytes(multiModeBDownload);
    const origMultiSize = fs.statSync(fixturePath("valid-multipage-5.pdf")).size;
    console.log(
      `[BENCHMARK:${test.info().project.name}] valid-multipage-5.pdf Mode B: ${origMultiSize} -> ${multiModeBBytes.length} bytes`,
    );
    expect((await PDFDocument.load(multiModeBBytes)).getPageCount()).toBe(5);

    expect(errors).toEqual([]);
  });
});
