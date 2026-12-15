import fs from "node:fs";
import path from "node:path";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { imagesToPdf } from "@/lib/pdf/jpgToPdf";
import { mergePdfs } from "@/lib/pdf/mergePdf";
import { rotatePdf } from "@/lib/pdf/rotatePdf";
import { splitPdf } from "@/lib/pdf/splitPdf";

const fixturesDir = path.resolve(__dirname, "../fixtures/generated");

function readFixture(name: string): Uint8Array {
  return new Uint8Array(fs.readFileSync(path.join(fixturesDir, name)));
}

describe("Merge PDF processing", () => {
  it("merges multiple PDFs and preserves exact total page count", async () => {
    const result = await mergePdfs([
      { name: "valid-single.pdf", bytes: readFixture("valid-single.pdf") },
      { name: "valid-multipage-5.pdf", bytes: readFixture("valid-multipage-5.pdf") },
    ]);

    expect(result.totalPages).toBe(6);
    const reopened = await PDFDocument.load(result.bytes);
    expect(reopened.getPageCount()).toBe(6);
  });

  it("rejects encrypted, corrupted, and empty PDFs and respects cancellation", async () => {
    await expect(
      mergePdfs([
        { name: "valid-single.pdf", bytes: readFixture("valid-single.pdf") },
        { name: "encrypted-mock.pdf", bytes: readFixture("encrypted-mock.pdf") },
      ]),
    ).rejects.toThrow(/encrypted/i);

    await expect(
      mergePdfs([
        { name: "valid-single.pdf", bytes: readFixture("valid-single.pdf") },
        { name: "truncated.pdf", bytes: readFixture("truncated.pdf") },
      ]),
    ).rejects.toThrow(/corrupted|truncated/i);

    const controller = new AbortController();
    controller.abort();
    await expect(
      mergePdfs(
        [
          { name: "valid-single.pdf", bytes: readFixture("valid-single.pdf") },
          { name: "valid-multipage-5.pdf", bytes: readFixture("valid-multipage-5.pdf") },
        ],
        { signal: controller.signal },
      ),
    ).rejects.toMatchObject({ name: "AbortError" });
  });
});

describe("Split PDF processing", () => {
  it("extracts selected pages into a single PDF and splits ranges into multiple PDFs", async () => {
    const source = readFixture("valid-multipage-5.pdf");

    const extracted = await splitPdf(source, {
      filename: "valid-multipage-5.pdf",
      mode: "extract-single",
      rangeInput: "1-2, 5",
    });
    expect(extracted.outputs).toHaveLength(1);
    const reopenedSingle = await PDFDocument.load(extracted.outputs[0]!.bytes);
    expect(reopenedSingle.getPageCount()).toBe(3);

    const grouped = await splitPdf(source, {
      filename: "valid-multipage-5.pdf",
      mode: "split-ranges",
      rangeInput: "1-2, 3-5",
    });
    expect(grouped.outputs).toHaveLength(2);
    expect((await PDFDocument.load(grouped.outputs[0]!.bytes)).getPageCount()).toBe(2);
    expect((await PDFDocument.load(grouped.outputs[1]!.bytes)).getPageCount()).toBe(3);

    const all = await splitPdf(source, {
      filename: "valid-multipage-5.pdf",
      mode: "split-all",
    });
    expect(all.outputs).toHaveLength(5);
  });
});

describe("JPG to PDF processing", () => {
  it("embeds JPG and PNG images with exact page count and A4 dimensions", async () => {
    const result = await imagesToPdf(
      [
        { name: "valid-sample.jpg", kind: "jpg", bytes: readFixture("valid-sample.jpg") },
        { name: "valid-sample.png", kind: "png", bytes: readFixture("valid-sample.png") },
      ],
      {
        pageSize: "a4",
        orientation: "portrait",
        marginPt: 20,
      },
    );

    expect(result.pageCount).toBe(2);
    const reopened = await PDFDocument.load(result.bytes);
    expect(reopened.getPageCount()).toBe(2);
    const firstSize = reopened.getPage(0).getSize();
    expect(Math.round(firstSize.width)).toBe(595);
    expect(Math.round(firstSize.height)).toBe(842);
  });

  it("rejects corrupted image bytes", async () => {
    await expect(
      imagesToPdf(
        [{ name: "corrupted.jpg", kind: "jpg", bytes: readFixture("corrupted.jpg") }],
        { pageSize: "fit", orientation: "auto", marginPt: 0 },
      ),
    ).rejects.toThrow(/could not embed/i);
  });
});

describe("Rotate PDF processing", () => {
  it("applies per-page rotation angles and normalizes cumulative rotations", async () => {
    const source = readFixture("valid-multipage-5.pdf");
    const firstPass = await rotatePdf(source, { 1: 90, 3: 180, 5: 270 });
    const reopened1 = await PDFDocument.load(firstPass.bytes);
    expect(reopened1.getPageCount()).toBe(5);
    expect(reopened1.getPage(0).getRotation().angle).toBe(90);
    expect(reopened1.getPage(1).getRotation().angle).toBe(0);
    expect(reopened1.getPage(2).getRotation().angle).toBe(180);
    expect(reopened1.getPage(4).getRotation().angle).toBe(270);

    const secondPass = await rotatePdf(firstPass.bytes, { 1: 270 });
    const reopened2 = await PDFDocument.load(secondPass.bytes);
    expect(reopened2.getPage(0).getRotation().angle).toBe(0);
  });
});
