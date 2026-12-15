import fs from "node:fs";
import path from "node:path";
import { expect, test, type Download } from "@playwright/test";
import { PDFDocument } from "pdf-lib";

const fixturesDir = path.resolve(__dirname, "../fixtures/generated");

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

test.describe("Phase 3 PDF Tools (Desktop & Mobile)", () => {
  test("local PDF.js worker resolves with valid JS MIME type under strict CSP", async ({
    request,
  }) => {
    const res = await request.get("/workers/pdf.worker.min.mjs");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("application/javascript");
    expect(res.headers()["content-security-policy"]).toContain("worker-src 'self'");
    const body = await res.text();
    expect(body.length).toBeGreaterThan(100000);
  });

  test("Merge PDF merges files, validates corrupted/encrypted PDFs, and outputs valid 6-page PDF", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.goto("/merge-pdf/");
    const input = page.getByLabel("Select files to process");

    // Reject empty PDF
    await input.setInputFiles(fixturePath("empty.pdf"));
    await expect(page.getByTestId("workspace-error")).toContainText(/empty \(0 bytes\)/i);

    // Reject disguised executable
    await input.setInputFiles(fixturePath("disguised-exe.pdf"));
    await expect(page.getByTestId("workspace-error")).toContainText(/valid PDF file signature/i);

    // Reject corrupted PDF
    await input.setInputFiles(fixturePath("corrupted-header.pdf"));
    await expect(page.getByTestId("workspace-error")).toContainText(/valid PDF file signature/i);

    // Reject encrypted PDF
    await input.setInputFiles(fixturePath("encrypted-mock.pdf"));
    await expect(page.getByTestId("workspace-error")).toContainText(/encrypted/i);

    // Upload two valid PDFs, remove one, then re-add to test file removal
    await input.setInputFiles([
      fixturePath("valid-single.pdf"),
      fixturePath("valid-multipage-5.pdf"),
    ]);
    await expect(page.getByText("valid-single.pdf")).toBeVisible();
    await expect(page.getByText("valid-multipage-5.pdf")).toBeVisible();

    await page.getByRole("button", { name: "Remove valid-single.pdf" }).click();
    await expect(page.getByText("valid-single.pdf")).toHaveCount(0);
    await input.setInputFiles(fixturePath("valid-single.pdf"));
    await expect(page.getByText("valid-single.pdf")).toBeVisible();

    // Reorder second file (re-added valid-single.pdf) up
    await page.getByRole("button", { name: "Move valid-single.pdf up" }).click();

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Merge PDFs" }).click().then(async () => {
        const dlLink = page.getByRole("link", { name: /download/i });
        await expect(dlLink).toBeVisible({ timeout: 15000 });
        await dlLink.click();
      }),
    ]);

    const downloadedBytes = await readDownloadBytes(download);
    const mergedDoc = await PDFDocument.load(downloadedBytes);
    expect(mergedDoc.getPageCount()).toBe(6);

    // Reset clears workspace
    await page.getByRole("button", { name: "Reset" }).click();
    await expect(page.getByText("valid-single.pdf")).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("Split PDF loads paginated thumbnails under strict CSP and extracts exact page range", async ({
    page,
    isMobile,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.goto("/split-pdf/");
    await expect(
      page.getByText(isMobile ? /Mobile memory guardrails active/i : /Desktop limits active/i),
    ).toBeVisible();
    const input = page.getByLabel("Select files to process");
    await input.setInputFiles(fixturePath("valid-large-50p.pdf"));

    // Paginated thumbnails should load via local PDF.js worker without CSP errors
    await expect(page.getByText(/Showing pages/i)).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole("button", { name: "Next" })).toBeVisible();
    await page.getByRole("button", { name: "Next" }).click();
    await expect(page.getByRole("button", { name: "Prev" })).toBeVisible();

    // Extract range 1-3, 5 -> 4 pages
    await page.getByLabel(/Pages to extract/i).fill("1-3, 5");
    await page.getByRole("button", { name: "Split PDF" }).click();

    const dlLink = page.getByRole("link", { name: /download/i });
    await expect(dlLink).toBeVisible({ timeout: 15000 });
    const [download] = await Promise.all([page.waitForEvent("download"), dlLink.click()]);

    const bytes = await readDownloadBytes(download);
    const splitDoc = await PDFDocument.load(bytes);
    expect(splitDoc.getPageCount()).toBe(4);
    expect(errors).toEqual([]);
  });

  test("JPG to PDF rejects corrupted image, embeds JPG+PNG into A4 PDF", async ({
    page,
    isMobile,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.goto("/jpg-to-pdf/");
    await expect(
      page.getByText(isMobile ? /Mobile memory guardrails active/i : /Desktop limits active/i),
    ).toBeVisible();
    const input = page.getByLabel("Select files to process");

    await input.setInputFiles(fixturePath("corrupted.jpg"));
    await expect(page.getByTestId("workspace-error")).toContainText(
      /valid JPG, PNG file signature/i,
    );

    await input.setInputFiles([
      fixturePath("valid-sample.jpg"),
      fixturePath("valid-sample.png"),
    ]);
    await expect(page.getByText("valid-sample.jpg")).toBeVisible();
    await expect(page.getByText("valid-sample.png")).toBeVisible();

    await page.getByLabel("Page size").selectOption("a4");
    await page.getByLabel("Orientation").selectOption("portrait");
    await page.getByRole("button", { name: "Create PDF" }).click();

    const dlLink = page.getByRole("link", { name: /download/i });
    await expect(dlLink).toBeVisible({ timeout: 15000 });
    const [download] = await Promise.all([page.waitForEvent("download"), dlLink.click()]);

    const bytes = await readDownloadBytes(download);
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPageCount()).toBe(2);
    expect(Math.round(pdf.getPage(0).getSize().width)).toBe(595);
    expect(Math.round(pdf.getPage(0).getSize().height)).toBe(842);
    expect(errors).toEqual([]);
  });

  test("Rotate PDF renders thumbnails locally and saves rotated pages", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.goto("/rotate-pdf/");
    const input = page.getByLabel("Select files to process");
    await input.setInputFiles(fixturePath("valid-multipage-5.pdf"));

    await expect(page.getByText(/Showing pages/i)).toBeVisible({ timeout: 15000 });
    await page.getByRole("button", { name: /Rotate All \+90/i }).click();
    await page.getByRole("button", { name: "Apply Rotation & Save PDF" }).click();

    const dlLink = page.getByRole("link", { name: /download/i });
    await expect(dlLink).toBeVisible({ timeout: 15000 });
    const [download] = await Promise.all([page.waitForEvent("download"), dlLink.click()]);

    const bytes = await readDownloadBytes(download);
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPageCount()).toBe(5);
    for (let i = 0; i < 5; i += 1) {
      expect(pdf.getPage(i).getRotation().angle).toBe(90);
    }
    expect(errors).toEqual([]);
  });
});
