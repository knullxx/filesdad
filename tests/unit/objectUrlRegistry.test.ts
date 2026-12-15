import { describe, expect, it, vi } from "vitest";
import { ObjectUrlRegistry } from "@/lib/files/objectUrlRegistry";

describe("ObjectUrlRegistry", () => {
  it("creates, tracks, and revokes every ObjectURL without leaks", () => {
    let counter = 0;
    const createSpy = vi
      .spyOn(URL, "createObjectURL")
      .mockImplementation(() => `blob:mock-${++counter}`);
    const revokeSpy = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});

    const registry = new ObjectUrlRegistry();
    const u1 = registry.create(new Blob(["a"]));
    const u2 = registry.create(new Blob(["b"]));
    expect(registry.size).toBe(2);

    expect(registry.revoke(u1)).toBe(true);
    expect(registry.revoke(u1)).toBe(false);
    expect(registry.size).toBe(1);

    const remaining = registry.revokeAll();
    expect(remaining).toBe(1);
    expect(registry.size).toBe(0);

    const stats = registry.getStats();
    expect(stats.created).toBe(2);
    expect(stats.revoked).toBe(2);
    expect(stats.active).toBe(0);
    expect(revokeSpy).toHaveBeenCalledWith(u1);
    expect(revokeSpy).toHaveBeenCalledWith(u2);

    createSpy.mockRestore();
    revokeSpy.mockRestore();
  });
});
