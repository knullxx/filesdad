import { describe, expect, it } from "vitest";
import {
  clampRenderScale,
  DESKTOP_LIMITS,
  MOBILE_LIMITS,
  purgeCanvas,
  validateBatchLimits,
} from "@/lib/pdf/limits";

describe("PDF device limits and memory safeguards", () => {
  it("enforces stricter per-file and batch limits on mobile vs desktop", () => {
    const file60Mb = { name: "scan-60mb.pdf", size: 60 * 1024 * 1024 };

    const desktopResult = validateBatchLimits([file60Mb], DESKTOP_LIMITS);
    expect(desktopResult.allowed).toBe(true);
    expect(desktopResult.warning).toContain("Large file");

    const mobileResult = validateBatchLimits([file60Mb], MOBILE_LIMITS);
    expect(mobileResult.allowed).toBe(false);
    expect(mobileResult.error).toContain("exceeds");
  });

  it("clamps oversized canvas dimensions within maxCanvasPixels", () => {
    // Huge A0-like page (2384 x 3370 pt) at scale 3 would be > 72 MP without clamping
    const clamped = clampRenderScale(2384, 3370, 3, MOBILE_LIMITS);
    expect(2384 * clamped * (3370 * clamped)).toBeLessThanOrEqual(MOBILE_LIMITS.maxCanvasPixels + 5000);
    expect(clamped).toBeLessThan(3);
  });

  it("resets canvas dimensions to 0x0 on purgeCanvas", () => {
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 1600;
    purgeCanvas(canvas);
    expect(canvas.width).toBe(0);
    expect(canvas.height).toBe(0);
  });
});
