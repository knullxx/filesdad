import { formatBytes } from "@/lib/files/formatBytes";

export interface DeviceProfile {
  readonly isConstrained: boolean;
  readonly deviceMemoryGb: number | null;
  readonly maxSingleFileBytes: number;
  readonly softWarnFileBytes: number;
  readonly maxBatchFiles: number;
  readonly maxBatchTotalBytes: number;
  readonly softWarnPages: number;
  readonly maxThumbnailBatch: number;
  readonly maxCanvasPixels: number;
  readonly maxRenderDpr: number;
}

const MB = 1024 * 1024;

export const DESKTOP_LIMITS: DeviceProfile = {
  isConstrained: false,
  deviceMemoryGb: null,
  maxSingleFileBytes: 100 * MB,
  softWarnFileBytes: 50 * MB,
  maxBatchFiles: 25,
  maxBatchTotalBytes: 150 * MB,
  softWarnPages: 100,
  maxThumbnailBatch: 20,
  maxCanvasPixels: 16_000_000,
  maxRenderDpr: 2,
};

export const MOBILE_LIMITS: DeviceProfile = {
  isConstrained: true,
  deviceMemoryGb: null,
  maxSingleFileBytes: 50 * MB,
  softWarnFileBytes: 25 * MB,
  maxBatchFiles: 12,
  maxBatchTotalBytes: 75 * MB,
  softWarnPages: 40,
  maxThumbnailBatch: 12,
  maxCanvasPixels: 12_000_000,
  maxRenderDpr: 1.5,
};

/**
 * Determine whether the current browser environment is memory-constrained
 * (coarse touch pointer, narrow mobile viewport, or low navigator.deviceMemory).
 */
export function detectDeviceProfile(): DeviceProfile {
  if (typeof window === "undefined") {
    return DESKTOP_LIMITS;
  }

  const nav = navigator as Navigator & { deviceMemory?: number };
  const deviceMemoryGb = typeof nav.deviceMemory === "number" ? nav.deviceMemory : null;
  const coarsePointer =
    typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
  const narrowScreen = window.innerWidth > 0 && window.innerWidth < 768;
  const lowMemory = deviceMemoryGb !== null && deviceMemoryGb <= 4;

  const isConstrained = coarsePointer || narrowScreen || lowMemory;
  const base = isConstrained ? MOBILE_LIMITS : DESKTOP_LIMITS;

  return {
    ...base,
    deviceMemoryGb,
  };
}

export interface LimitValidationResult {
  readonly allowed: boolean;
  readonly warning?: string;
  readonly error?: string;
}

export function validateBatchLimits(
  files: ReadonlyArray<Pick<File, "name" | "size">>,
  profile: DeviceProfile,
  options?: { readonly maxFilesOverride?: number },
): LimitValidationResult {
  const maxFiles = options?.maxFilesOverride ?? profile.maxBatchFiles;

  if (files.length === 0) {
    return { allowed: false, error: "Select at least one file to continue." };
  }

  if (files.length > maxFiles) {
    return {
      allowed: false,
      error: `Too many files selected (${files.length}). Limit is ${maxFiles} files per batch on this device.`,
    };
  }

  let totalBytes = 0;
  let hasSoftWarning = false;

  for (const file of files) {
    if (file.size > profile.maxSingleFileBytes) {
      return {
        allowed: false,
        error: `"${file.name}" (${formatBytes(file.size)}) exceeds the ${formatBytes(profile.maxSingleFileBytes)} per-file limit for local browser processing on this device.`,
      };
    }
    if (file.size >= profile.softWarnFileBytes) {
      hasSoftWarning = true;
    }
    totalBytes += file.size;
  }

  if (totalBytes > profile.maxBatchTotalBytes) {
    return {
      allowed: false,
      error: `Combined file size (${formatBytes(totalBytes)}) exceeds the ${formatBytes(profile.maxBatchTotalBytes)} batch limit for this device.`,
    };
  }

  if (hasSoftWarning) {
    return {
      allowed: true,
      warning: `Large file detected. Processing runs locally in your browser and may take longer or use extra memory on ${profile.isConstrained ? "mobile" : "this"} device.`,
    };
  }

  return { allowed: true };
}

/**
 * Clamp rendering scale so single-canvas allocations never exceed maxCanvasPixels
 * (critical for preventing WebKit/Mobile Safari canvas memory limit crashes).
 */
export function clampRenderScale(
  pageWidthPt: number,
  pageHeightPt: number,
  desiredScale: number,
  profile: DeviceProfile,
): number {
  if (pageWidthPt <= 0 || pageHeightPt <= 0 || desiredScale <= 0) {
    return 1;
  }
  const safeDprCapped = Math.min(desiredScale, profile.maxRenderDpr * 2);
  const pixelArea = pageWidthPt * safeDprCapped * (pageHeightPt * safeDprCapped);
  if (pixelArea <= profile.maxCanvasPixels) {
    return safeDprCapped;
  }
  const ratio = Math.sqrt(profile.maxCanvasPixels / (pageWidthPt * pageHeightPt));
  return Math.max(0.25, Number(ratio.toFixed(3)));
}

/**
 * Force WebKit / Mobile Safari and Chromium to release canvas backing-store GPU memory.
 */
export function purgeCanvas(canvas: HTMLCanvasElement | null | undefined): void {
  if (!canvas) {
    return;
  }
  try {
    const ctx = canvas.getContext("2d");
    if (ctx && canvas.width > 0 && canvas.height > 0) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  } catch {
    // Ignore context retrieval errors during teardown
  }
  canvas.width = 0;
  canvas.height = 0;
}
