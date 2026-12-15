export interface ZipEntryInput {
  readonly filename: string;
  readonly bytes: Uint8Array;
}

export async function buildZipBlob(entries: readonly ZipEntryInput[]): Promise<Blob> {
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  for (const entry of entries) {
    zip.file(entry.filename, entry.bytes);
  }
  return zip.generateAsync({ type: "blob", compression: "DEFLATE" });
}
