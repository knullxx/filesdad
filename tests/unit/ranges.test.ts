import { describe, expect, it } from "vitest";
import { formatPageSelection, parsePageSelection, parseSplitGroups } from "@/lib/pdf/ranges";

describe("PDF page range parsing", () => {
  it("parses single pages and ascending ranges into sorted unique numbers", () => {
    expect(parsePageSelection("3, 1-2, 5, 2", 6)).toEqual([1, 2, 3, 5]);
    expect(formatPageSelection([5, 1, 2, 3])).toBe("1-3, 5");
  });

  it("splits comma-separated range groups cleanly", () => {
    expect(parseSplitGroups("1-2, 4-5, 3", 5)).toEqual([[1, 2], [4, 5], [3]]);
  });

  it("throws descriptive errors on invalid, descending, or out-of-bounds ranges", () => {
    expect(() => parsePageSelection("", 5)).toThrow(/at least one/i);
    expect(() => parsePageSelection("0-2", 5)).toThrow(/invalid range/i);
    expect(() => parsePageSelection("4-2", 5)).toThrow(/invalid range/i);
    expect(() => parsePageSelection("6", 5)).toThrow(/out of range/i);
    expect(() => parsePageSelection("abc", 5)).toThrow(/unrecognized/i);
  });
});
