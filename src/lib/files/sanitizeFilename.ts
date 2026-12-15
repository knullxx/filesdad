const WINDOWS_RESERVED_NAMES = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

/**
 * Sanitize user-supplied filenames before using them in client download attributes.
 * Strips directory traversal segments, control characters, and unsafe filesystem symbols.
 */
export function sanitizeFilename(
  rawName: string,
  fallbackBase = "document",
  forcedExtension?: string,
): string {
  const leaf = rawName.split(/[\\/]/).pop() ?? "";
  // Remove control characters, null bytes, and filesystem-unsafe symbols
  const cleaned = leaf
    .replace(/[\u0000-\u001f\u007f<>:"/\\|?*]/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^\.+|\.+$/g, "")
    .trim();

  const lastDot = cleaned.lastIndexOf(".");
  let base = lastDot > 0 ? cleaned.slice(0, lastDot) : cleaned;
  const ext = lastDot > 0 ? cleaned.slice(lastDot + 1).toLowerCase() : "";

  base = base.replace(/^[-.]+|[-.]+$/g, "");
  if (!base || WINDOWS_RESERVED_NAMES.test(base)) {
    base = fallbackBase;
  }

  // Cap length to keep downloads safe across Windows/macOS/mobile
  if (base.length > 96) {
    base = base.slice(0, 96).replace(/-+$/g, "");
  }

  const normalizedExt = forcedExtension
    ? forcedExtension.replace(/^\.+/, "").toLowerCase()
    : ext.replace(/[^a-z0-9]/g, "");

  return normalizedExt ? `${base}.${normalizedExt}` : base;
}

/**
 * Build an output filename by appending a clean suffix before the extension.
 */
export function buildOutputFilename(
  originalName: string,
  suffix: string,
  forcedExtension?: string,
): string {
  const safe = sanitizeFilename(originalName, "file", forcedExtension);
  const dot = safe.lastIndexOf(".");
  if (dot <= 0) {
    return `${safe}-${suffix}`;
  }
  const base = safe.slice(0, dot);
  const ext = safe.slice(dot + 1);
  return `${base}-${suffix}.${ext}`;
}
