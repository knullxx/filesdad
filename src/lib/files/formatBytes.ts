/**
 * Format a non-negative byte count into a concise human-readable string.
 */
export function formatBytes(bytes: number, decimals = 1): string {
  if (!Number.isFinite(bytes) || bytes < 0) {
    return "0 B";
  }

  if (bytes === 0) {
    return "0 B";
  }

  const units = ["B", "KB", "MB", "GB"] as const;
  const base = 1024;
  const safeDecimals = Math.max(0, Math.min(3, decimals));
  const unitIndex = Math.min(
    units.length - 1,
    Math.floor(Math.log(bytes) / Math.log(base)),
  );

  const value = bytes / Math.pow(base, unitIndex);
  if (unitIndex === 0) {
    return `${Math.round(bytes)} B`;
  }

  return `${value.toFixed(safeDecimals)} ${units[unitIndex]}`;
}

/**
 * Compute percentage reduction between original and output sizes.
 * Returns 0 if original is 0 or output is larger than original (never fakes positive savings).
 */
export function calculateReductionPercent(originalBytes: number, outputBytes: number): number {
  if (!Number.isFinite(originalBytes) || !Number.isFinite(outputBytes) || originalBytes <= 0) {
    return 0;
  }
  if (outputBytes >= originalBytes) {
    return 0;
  }
  return Math.round(((originalBytes - outputBytes) / originalBytes) * 100);
}
