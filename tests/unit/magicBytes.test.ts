import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  detectKindFromBytes,
  inspectPdfBufferSanity,
  validateFileHeader,
} from "@/lib/validation/magicBytes";

const fixturesDir = path.resolve(__dirname, "../fixtures/generated");

function loadFixtureFile(filename: string, mimeType = "application/pdf"): File {
  const buf = fs.readFileSync(path.join(fixturesDir, filename));
  return new File([buf], filename, { type: mimeType });
}

describe("magicBytes validation", () => {
  it("accepts valid single, multi-page, and large PDF fixtures", async () => {
    for (const name of ["valid-single.pdf", "valid-multipage-5.pdf", "valid-large-50p.pdf"]) {
      const result = await validateFileHeader(loadFixtureFile(name), ["pdf"]);
      expect(result.valid).toBe(true);
      expect(result.detectedKind).toBe("pdf");
    }
  });

  it("rejects empty, disguised, unsupported, and corrupted-header files", async () => {
    const badPdfCases = [
      { file: loadFixtureFile("empty.pdf"), expectedReason: "empty" },
      { file: loadFixtureFile("disguised-exe.pdf"), expectedReason: "signature" },
      { file: loadFixtureFile("corrupted-header.pdf"), expectedReason: "signature" },
      { file: loadFixtureFile("unsupported.txt", "text/plain"), expectedReason: "signature" },
    ];

    for (const { file, expectedReason } of badPdfCases) {
      const result = await validateFileHeader(file, ["pdf"]);
      expect(result.valid).toBe(false);
      expect(result.reason?.toLowerCase()).toContain(expectedReason);
    }
  });

  it("detects truncated and encrypted PDFs in buffer sanity inspection", () => {
    const truncated = new Uint8Array(fs.readFileSync(path.join(fixturesDir, "truncated.pdf")));
    const truncatedCheck = inspectPdfBufferSanity(truncated);
    expect(truncatedCheck.ok).toBe(false);
    expect(truncatedCheck.reason).toContain("truncated");

    const encrypted = new Uint8Array(fs.readFileSync(path.join(fixturesDir, "encrypted-mock.pdf")));
    const encryptedCheck = inspectPdfBufferSanity(encrypted);
    expect(encryptedCheck.ok).toBe(true);
    expect(encryptedCheck.looksEncrypted).toBe(true);
  });

  it("validates JPG, PNG, and WebP signatures and rejects corrupted JPG", async () => {
    expect((await validateFileHeader(loadFixtureFile("valid-sample.jpg", "image/jpeg"), ["jpg"])).valid).toBe(true);
    expect((await validateFileHeader(loadFixtureFile("valid-sample.png", "image/png"), ["png"])).valid).toBe(true);
    expect((await validateFileHeader(loadFixtureFile("valid-sample.webp", "image/webp"), ["webp"])).valid).toBe(true);

    const badJpg = await validateFileHeader(loadFixtureFile("corrupted.jpg", "image/jpeg"), ["jpg", "png"]);
    expect(badJpg.valid).toBe(false);
    expect(detectKindFromBytes(new Uint8Array([0x00, 0x11, 0x22]))).toBeNull();
  });
});
