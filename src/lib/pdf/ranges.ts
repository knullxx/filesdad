import { PdfProcessingError } from "@/lib/pdf/errors";

/**
 * Parse a 1-based page selection expression like "1-3, 5, 7-9" into sorted unique
 * 1-based page numbers, validating against totalPages.
 */
export function parsePageSelection(input: string, totalPages: number): number[] {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new PdfProcessingError("INVALID_RANGE", "Enter at least one page number or range (e.g. 1-3, 5).");
  }
  if (totalPages <= 0) {
    throw new PdfProcessingError("EMPTY", "This PDF has no pages.");
  }

  const parts = trimmed.split(",").map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) {
    throw new PdfProcessingError("INVALID_RANGE", "Enter at least one valid page number or range.");
  }

  const selected = new Set<number>();

  for (const part of parts) {
    const singleMatch = /^(\d+)$/.exec(part);
    if (singleMatch) {
      const page = Number(singleMatch[1]);
      if (page < 1 || page > totalPages) {
        throw new PdfProcessingError(
          "INVALID_RANGE",
          `Page ${page} is out of range (document has ${totalPages} ${totalPages === 1 ? "page" : "pages"}).`,
        );
      }
      selected.add(page);
      continue;
    }

    const rangeMatch = /^(\d+)\s*-\s*(\d+)$/.exec(part);
    if (rangeMatch) {
      const start = Number(rangeMatch[1]);
      const end = Number(rangeMatch[2]);
      if (start < 1 || end > totalPages || start > end) {
        throw new PdfProcessingError(
          "INVALID_RANGE",
          `Invalid range "${part}". Ranges must be ascending within 1-${totalPages}.`,
        );
      }
      for (let p = start; p <= end; p += 1) {
        selected.add(p);
      }
      continue;
    }

    throw new PdfProcessingError(
      "INVALID_RANGE",
      `Unrecognized page expression "${part}". Use numbers and ranges like "1-3, 5".`,
    );
  }

  return Array.from(selected).sort((a, b) => a - b);
}

/**
 * Parse comma-separated ranges into distinct output page groups for multi-file PDF splitting.
 * Example: "1-2, 3-5" -> [[1, 2], [3, 4, 5]]
 */
export function parseSplitGroups(input: string, totalPages: number): number[][] {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new PdfProcessingError(
      "INVALID_RANGE",
      "Enter comma-separated ranges to split into multiple PDFs (e.g. 1-2, 3-5).",
    );
  }

  const parts = trimmed.split(",").map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) {
    throw new PdfProcessingError("INVALID_RANGE", "Enter at least one valid range.");
  }

  return parts.map((part) => parsePageSelection(part, totalPages));
}

/**
 * Format sorted 1-based page numbers back into compact range syntax (e.g. [1,2,3,5] -> "1-3, 5").
 */
export function formatPageSelection(pages: readonly number[]): string {
  if (pages.length === 0) return "";
  const sorted = Array.from(new Set(pages)).sort((a, b) => a - b);
  const segments: string[] = [];
  let start = sorted[0]!;
  let prev = sorted[0]!;

  for (let i = 1; i < sorted.length; i += 1) {
    const current = sorted[i]!;
    if (current === prev + 1) {
      prev = current;
    } else {
      segments.push(start === prev ? `${start}` : `${start}-${prev}`);
      start = current;
      prev = current;
    }
  }
  segments.push(start === prev ? `${start}` : `${start}-${prev}`);
  return segments.join(", ");
}
