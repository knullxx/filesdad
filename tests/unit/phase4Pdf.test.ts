import fs from "node:fs";
import path from "node:path";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { compressPdfRaster, compressPdfStructural } from "@/lib/pdf/compressPdf";
import { renderPdfToJpgs } from "@/lib/pdf/pdfToJpg";

const fixturesDir = path.resolve(__dirname, "../fixtures/generated");

function readFixture(name: string): Uint8Array {
  return new Uint8Array(fs.readFileSync(path.join(fixturesDir, name)));
}

describe("Phase 4 Compress PDF (Mode A Structural)", () => {
  it("optimizes object streams on large 50-page PDF while preserving all 50 pages", async () => {
    const input = readFixture("valid-large-50p.pdf");
    const result = await compressPdfStructural(input, { filename: "valid-large-50p.pdf" });

    expect(result.pageCount).toBe(50);
    expect(result.outputBytes).toBeLessThan(result.originalBytes);
    expect(result.meaningfulReduction).toBe(true);

    const reopened = await PDFDocument.load(result.bytes);
    expect(reopened.getPageCount()).toBe(50);
  });

  it("reports honestly when text-only small PDF has no meaningful reduction", async () => {
    const input = readFixture("valid-single.pdf");
    const result = await compressPdfStructural(input, { filename: "valid-single.pdf" });

    expect(result.pageCount).toBe(1);
    expect(result.scannedImages).toBe(0);
    expect(result.recompressedImages).toBe(0);
    expect(result.meaningfulReduction).toBe(false);
  });

  it("skips unsupported FlateDecode + SMask image streams safely without corruption", async () => {
    const input = readFixture("unsupported-flate-alpha.pdf");
    const result = await compressPdfStructural(input, {
      filename: "unsupported-flate-alpha.pdf",
    });

    expect(result.pageCount).toBe(1);
    expect(result.scannedImages).toBeGreaterThanOrEqual(1);
    expect(result.recompressedImages).toBe(0);
    expect(result.skippedImages.length).toBeGreaterThan(0);

    const reopened = await PDFDocument.load(result.bytes);
    expect(reopened.getPageCount()).toBe(1);
  });

  it("rejects encrypted, corrupted, and empty PDFs and respects cancellation", async () => {
    await expect(
      compressPdfStructural(readFixture("encrypted-mock.pdf"), { filename: "encrypted-mock.pdf" }),
    ).rejects.toThrow(/encrypted/i);

    await expect(
      compressPdfStructural(readFixture("truncated.pdf"), { filename: "truncated.pdf" }),
    ).rejects.toThrow(/truncated|corrupted/i);

    await expect(
      compressPdfStructural(readFixture("empty.pdf"), { filename: "empty.pdf" }),
    ).rejects.toThrow(/empty/i);

    const controller = new AbortController();
    controller.abort();
    await expect(
      compressPdfStructural(readFixture("valid-single.pdf"), {
        filename: "valid-single.pdf",
        signal: controller.signal,
      }),
    ).rejects.toMatchObject({ name: "AbortError" });
  });
});

describe("Phase 4 validation guards for PDF to JPG & Compress Mode B", () => {
  it("rejects encrypted, corrupted, and empty PDFs prior to PDF.js session launch", async () => {
    for (const badFile of ["encrypted-mock.pdf", "corrupted-header.pdf", "empty.pdf"]) {
      await expect(
        renderPdfToJpgs(readFixture(badFile), {
          filename: badFile,
          selectionMode: "all",
          scale: 1,
          quality: 0.85,
        }),
      ).rejects.toThrow();

      await expect(
        compressPdfRaster(readFixture(badFile), {
          filename: badFile,
          renderScale: 1,
          jpegQuality: 0.65,
          dpiLabel: "72 DPI",
        }),
      ).rejects.toThrow();
    }
  });
});
