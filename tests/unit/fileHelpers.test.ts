import { describe, expect, it } from "vitest";
import { calculateReductionPercent, formatBytes } from "@/lib/files/formatBytes";
import { buildOutputFilename, sanitizeFilename } from "@/lib/files/sanitizeFilename";

describe("formatBytes and reduction calculation", () => {
  it("formats byte sizes cleanly", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(1024)).toBe("1.0 KB");
    expect(formatBytes(1024 * 1024 * 2.5)).toBe("2.5 MB");
    expect(formatBytes(-10)).toBe("0 B");
  });

  it("never reports negative or fake positive savings when output >= input", () => {
    expect(calculateReductionPercent(1000, 400)).toBe(60);
    expect(calculateReductionPercent(1000, 1000)).toBe(0);
    expect(calculateReductionPercent(1000, 1200)).toBe(0);
    expect(calculateReductionPercent(0, 500)).toBe(0);
  });
});

describe("sanitizeFilename", () => {
  it("strips path traversal, control characters, and Windows reserved names", () => {
    expect(sanitizeFilename("../../etc/passwd.pdf")).toBe("passwd.pdf");
    expect(sanitizeFilename("C:\\Users\\test\\my<doc>:1?.pdf")).toBe("my-doc-1.pdf");
    expect(sanitizeFilename("CON.pdf", "fallback")).toBe("fallback.pdf");
    expect(buildOutputFilename("Report Final.pdf", "merged", "pdf")).toBe("Report-Final-merged.pdf");
  });
});
