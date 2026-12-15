/**
 * Tracks browser Object URLs created during file previews and downloads
 * so every allocation can be deterministically revoked on removal, reset, or unmount.
 */
export class ObjectUrlRegistry {
  private readonly activeUrls = new Set<string>();
  private createdCount = 0;
  private revokedCount = 0;

  create(blob: Blob): string {
    const url = URL.createObjectURL(blob);
    this.activeUrls.add(url);
    this.createdCount += 1;
    return url;
  }

  revoke(url: string | null | undefined): boolean {
    if (!url || !this.activeUrls.has(url)) {
      return false;
    }
    URL.revokeObjectURL(url);
    this.activeUrls.delete(url);
    this.revokedCount += 1;
    return true;
  }

  revokeAll(): number {
    let count = 0;
    for (const url of this.activeUrls) {
      URL.revokeObjectURL(url);
      this.revokedCount += 1;
      count += 1;
    }
    this.activeUrls.clear();
    return count;
  }

  get size(): number {
    return this.activeUrls.size;
  }

  getStats(): { readonly active: number; readonly created: number; readonly revoked: number } {
    return {
      active: this.activeUrls.size,
      created: this.createdCount,
      revoked: this.revokedCount,
    };
  }
}
