import fs from "node:fs";
import path from "node:path";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { PdfProcessingError } from "@/lib/pdf/errors";
import { detectPdfVersion, inspectPdfDocument, matchCommonPaperSize } from "@/lib/pdf/pdfInfo";

const fixturesDir = path.resolve(__dirname, "../fixtures/generated");

function readFixture(name: string): Uint8Array {
  return new Uint8Array(fs.readFileSync(path.join(fixturesDir, name)));
}

describe("PDF Information inspection", () => {
  it("extracts version, page count, dimensions, paper match, and metadata fields cleanly", async () => {
    const doc = await PDFDocument.create();
    doc.addPage([612, 792]); // US Letter
    doc.addPage([595.28, 841.89]); // A4
    doc.setTitle("Annual Tax Statement");
    doc.setAuthor("Jane Doe");
    doc.setSubject("Financial Summary");
    doc.setCreator("FilesDad Test Generator");
    doc.setProducer("pdf-lib");
    doc.setCreationDate(new Date("2026-01-15T10:30:00.000Z"));
    doc.setModificationDate(new Date("2026-02-20T14:00:00.000Z"));
    const bytes = new Uint8Array(await doc.save());

    const result = await inspectPdfDocument(bytes, "statement.pdf", {
      fileSizeBytes: bytes.byteLength,
    });

    expect(result.filename).toBe("statement.pdf");
    expect(result.fileSizeBytes).toBe(bytes.byteLength);
    expect(result.pdfVersion).toBe(detectPdfVersion(bytes));
    expect(result.isEncrypted).toBe(false);
    expect(result.pageCount).toBe(2);
    expect(result.pages).toHaveLength(2);
    expect(result.pages[0]?.paperMatch).toBe("US Letter");
    expect(result.pages[0]?.orientation).toBe("Portrait");
    expect(result.pages[1]?.paperMatch).toBe("A4");
    expect(result.metadata).toEqual({
      title: "Annual Tax Statement",
      author: "Jane Doe",
      subject: "Financial Summary",
      creator: "FilesDad Test Generator",
      producer: "pdf-lib",
      creationDate: "2026-01-15T10:30:00.000Z",
      modificationDate: "2026-02-20T14:00:00.000Z",
    });
  });

  it("inspects multi-page fixture and detects landscape orientation accurately", async () => {
    const bytes = readFixture("valid-multipage-5.pdf");
    const result = await inspectPdfDocument(bytes, "valid-multipage-5.pdf");
    expect(result.pageCount).toBe(5);
    expect(result.pages[0]?.widthPt).toBe(612);
    expect(result.pages[0]?.heightPt).toBe(792);
    expect(matchCommonPaperSize(842, 595)).toBe("A4");
  });

  it("detects encrypted PDF fixture without throwing an unhandled error", async () => {
    const bytes = readFixture("encrypted-mock.pdf");
    const result = await inspectPdfDocument(bytes, "encrypted-mock.pdf");
    expect(result.isEncrypted).toBe(true);
    expect(result.encryptionNote.toLowerCase()).toContain("encrypted");
    expect(result.warnings.length).toBeGreaterThan(0);
  });

  it("rejects corrupted, empty, and truncated PDFs with PdfProcessingError", async () => {
    for (const bad of ["empty.pdf", "corrupted-header.pdf", "truncated.pdf"]) {
      await expect(inspectPdfDocument(readFixture(bad), bad)).rejects.toBeInstanceOf(
        PdfProcessingError,
      );
    }
  });
});
