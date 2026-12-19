import { describe, expect, it } from "vitest";
import { parseImageMetadataFromBytes } from "@/lib/image/exif";
import {
  computeCenteredRatioCrop,
  computePixelsFromMillimeters,
  getPassportPresetById,
} from "@/lib/image/passportPresets";
import { compressImageToTargetBytes, computeStartingTargetDimensions } from "@/lib/image/targetSize";
import type { ImageRendererFn } from "@/lib/image/operations";
import { ImageProcessingError } from "@/lib/image/errors";

function buildTestJpegWithExif(): Uint8Array {
  // Build minimal little-endian TIFF IFD0 (Make="Canon", GPS pointer) + GPS IFD (Lat 37 deg N)
  const makeStr = "Canon\0";
  const ifd0Offset = 8;
  const ifd0Size = 2 + 2 * 12 + 4; // 2 entries
  const makeDataOffset = ifd0Offset + ifd0Size; // 8 + 30 = 38
  const gpsIfdOffset = makeDataOffset + makeStr.length; // 44
  const gpsSize = 2 + 2 * 12 + 4; // 30
  const latValsOffset = gpsIfdOffset + gpsSize; // 74 (3 rationals = 24 bytes -> 98)

  const tiff = new Uint8Array(98);
  const view = new DataView(tiff.buffer);
  // "II" + 0x002A + offset 8
  tiff[0] = 0x49;
  tiff[1] = 0x49;
  view.setUint16(2, 0x002a, true);
  view.setUint32(4, ifd0Offset, true);

  // IFD0 count = 2
  view.setUint16(ifd0Offset, 2, true);
  // Entry 0: Make (0x010F), ASCII (2), count 6, offset makeDataOffset
  view.setUint16(ifd0Offset + 2, 0x010f, true);
  view.setUint16(ifd0Offset + 4, 2, true);
  view.setUint32(ifd0Offset + 6, 6, true);
  view.setUint32(ifd0Offset + 10, makeDataOffset, true);
  // Entry 1: GPS IFD pointer (0x8825), LONG (4), count 1, offset gpsIfdOffset
  view.setUint16(ifd0Offset + 14, 0x8825, true);
  view.setUint16(ifd0Offset + 16, 4, true);
  view.setUint32(ifd0Offset + 18, 1, true);
  view.setUint32(ifd0Offset + 22, gpsIfdOffset, true);

  for (let i = 0; i < makeStr.length; i += 1) {
    tiff[makeDataOffset + i] = makeStr.charCodeAt(i);
  }

  // GPS IFD count = 2
  view.setUint16(gpsIfdOffset, 2, true);
  // Tag 1: GPSLatitudeRef ("N\0") inline
  view.setUint16(gpsIfdOffset + 2, 1, true);
  view.setUint16(gpsIfdOffset + 4, 2, true);
  view.setUint32(gpsIfdOffset + 6, 2, true);
  tiff[gpsIfdOffset + 10] = 0x4e; // 'N'
  tiff[gpsIfdOffset + 11] = 0x00;
  // Tag 2: GPSLatitude (3 rationals -> latValsOffset)
  view.setUint16(gpsIfdOffset + 14, 2, true);
  view.setUint16(gpsIfdOffset + 16, 5, true);
  view.setUint32(gpsIfdOffset + 18, 3, true);
  view.setUint32(gpsIfdOffset + 22, latValsOffset, true);

  // 37 deg 46 min 30 sec
  view.setUint32(latValsOffset, 37, true);
  view.setUint32(latValsOffset + 4, 1, true);
  view.setUint32(latValsOffset + 8, 46, true);
  view.setUint32(latValsOffset + 12, 1, true);
  view.setUint32(latValsOffset + 16, 30, true);
  view.setUint32(latValsOffset + 20, 1, true);

  // Wrap in JPEG SOI + APP1 ("Exif\0\0" + tiff) + EOI
  const segLen = 2 + 6 + tiff.length;
  const jpeg = new Uint8Array(2 + 2 + segLen + 2);
  jpeg[0] = 0xff;
  jpeg[1] = 0xd8;
  jpeg[2] = 0xff;
  jpeg[3] = 0xe1;
  jpeg[4] = (segLen >> 8) & 0xff;
  jpeg[5] = segLen & 0xff;
  jpeg[6] = 0x45; // E
  jpeg[7] = 0x78; // x
  jpeg[8] = 0x69; // i
  jpeg[9] = 0x66; // f
  jpeg[10] = 0x00;
  jpeg[11] = 0x00;
  jpeg.set(tiff, 12);
  jpeg[jpeg.length - 2] = 0xff;
  jpeg[jpeg.length - 1] = 0xd9;
  return jpeg;
}

function buildTestPngWithTextChunk(): Uint8Array {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  const textPayload = new TextEncoder().encode("Software\0Adobe Photoshop");
  const textChunk = new Uint8Array(12 + textPayload.length);
  const tv = new DataView(textChunk.buffer);
  tv.setUint32(0, textPayload.length, false);
  textChunk.set([0x74, 0x45, 0x58, 0x74], 4); // tEXt
  textChunk.set(textPayload, 8);

  const iendChunk = new Uint8Array([0, 0, 0, 0, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82]);
  const out = new Uint8Array(sig.length + textChunk.length + iendChunk.length);
  out.set(sig, 0);
  out.set(textChunk, sig.length);
  out.set(iendChunk, sig.length + textChunk.length);
  return out;
}

describe("EXIF & Image Metadata Parser", () => {
  it("parses JPEG EXIF camera and GPS tags accurately", () => {
    const jpeg = buildTestJpegWithExif();
    const parsed = parseImageMetadataFromBytes(jpeg, "jpg");
    expect(parsed.hasExif).toBe(true);
    expect(parsed.hasGps).toBe(true);
    expect(parsed.tags.some((t) => t.tag === "Camera Make" && t.value === "Canon")).toBe(true);
    expect(parsed.tags.some((t) => t.tag === "GPS Latitude" && t.value.includes("37.775"))).toBe(
      true,
    );
  });

  it("parses PNG tEXt chunks and reports empty metadata cleanly on stripped buffers", () => {
    const png = buildTestPngWithTextChunk();
    const parsed = parseImageMetadataFromBytes(png, "png");
    expect(parsed.hasXmpOrIptc).toBe(true);
    expect(
      parsed.tags.some((t) => t.tag === "Software" && t.value === "Adobe Photoshop"),
    ).toBe(true);

    const strippedJpg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
    const clean = parseImageMetadataFromBytes(strippedJpg, "jpg");
    expect(clean.hasExif).toBe(false);
    expect(clean.hasGps).toBe(false);
    expect(clean.tags).toHaveLength(0);
  });
});

describe("Target-KB Image Compression Solver", () => {
  const proportionalRenderer: ImageRendererFn = async (req) => {
    const w = req.targetWidth ?? 2000;
    const h = req.targetHeight ?? 1500;
    const q = req.quality ?? 0.92;
    const areaRatio = (w * h) / (2000 * 1500);
    // Ranges roughly from ~18 KB (q=0.12, full) down to ~4 KB (scaled) and ~250 KB (q=0.92, full)
    const size = Math.max(4096, Math.round((15000 + q * 240000) * areaRatio));
    return {
      blob: new Blob([new Uint8Array(size)], { type: req.outputMime }),
      width: w,
      height: h,
      sourceWidth: 2000,
      sourceHeight: 1500,
      sourceHadTransparency: false,
      flattenedTransparency: false,
    };
  };

  it("hits 100 KB target without downscaling when quality binary search suffices", async () => {
    const input = new Blob([new Uint8Array(400_000)], { type: "image/jpeg" });
    const out = await compressImageToTargetBytes({
      file: input,
      filename: "photo.jpg",
      sourceKind: "jpg",
      sourceWidth: 2000,
      sourceHeight: 1500,
      targetBytes: 100 * 1024,
      outputMime: "image/jpeg",
      allowDownscale: true,
      renderer: proportionalRenderer,
    });

    expect(out.achievedTarget).toBe(true);
    expect(out.outputBytes).toBeLessThanOrEqual(100 * 1024);
    expect(out.didDownscale).toBe(false);
    expect(out.width).toBe(2000);
  });

  it("uses progressive dimension scaling when full-size lowest quality still exceeds 20 KB", async () => {
    const input = new Blob([new Uint8Array(400_000)], { type: "image/jpeg" });
    const out = await compressImageToTargetBytes({
      file: input,
      filename: "photo.jpg",
      sourceKind: "jpg",
      sourceWidth: 2000,
      sourceHeight: 1500,
      targetBytes: 20 * 1024,
      outputMime: "image/jpeg",
      allowDownscale: true,
      renderer: proportionalRenderer,
    });

    expect(out.achievedTarget).toBe(true);
    expect(out.didDownscale).toBe(true);
    expect(out.outputBytes).toBeLessThanOrEqual(20 * 1024);
    expect(out.width).toBeLessThan(2000);
  });

  it("honestly reports achievedTarget=false when impossible without scaling", async () => {
    const input = new Blob([new Uint8Array(400_000)], { type: "image/jpeg" });
    const out = await compressImageToTargetBytes({
      file: input,
      filename: "photo.jpg",
      sourceKind: "jpg",
      sourceWidth: 2000,
      sourceHeight: 1500,
      targetBytes: 10 * 1024,
      outputMime: "image/jpeg",
      allowDownscale: false,
      renderer: proportionalRenderer,
    });

    expect(out.achievedTarget).toBe(false);
    expect(out.outputBytes).toBeGreaterThan(10 * 1024);
    expect(out.summaryNote).toContain("could not be reached");
  });

  it("validates invalid KB targets and computes starting dimensions cleanly", async () => {
    expect(computeStartingTargetDimensions(2000, 1000, 1000)).toEqual({
      width: 1000,
      height: 500,
    });
    const input = new Blob([new Uint8Array(1000)], { type: "image/jpeg" });
    await expect(
      compressImageToTargetBytes({
        file: input,
        filename: "tiny.jpg",
        sourceKind: "jpg",
        sourceWidth: 100,
        sourceHeight: 100,
        targetBytes: 200,
        outputMime: "image/jpeg",
        allowDownscale: true,
        renderer: proportionalRenderer,
      }),
    ).rejects.toBeInstanceOf(ImageProcessingError);
  });
});

describe("Passport Photo Presets & Dimension Calculations", () => {
  it("converts physical mm + DPI to accurate integer pixels for US, UK, and Canada presets", () => {
    const us = getPassportPresetById("us-2x2");
    expect(computePixelsFromMillimeters(us.printWidthMm, us.printHeightMm, 300)).toEqual({
      width: 600,
      height: 600,
    });

    const uk = getPassportPresetById("uk-35x45");
    expect(computePixelsFromMillimeters(uk.printWidthMm, uk.printHeightMm, 300)).toEqual({
      width: 413,
      height: 531,
    });

    const ca = getPassportPresetById("ca-50x70");
    expect(computePixelsFromMillimeters(ca.printWidthMm, ca.printHeightMm, 300)).toEqual({
      width: 591,
      height: 827,
    });
  });

  it("computes centered ratio-locked crop boxes cleanly", () => {
    const crop = computeCenteredRatioCrop(1600, 1200, 35, 45);
    expect(crop.height).toBe(1200);
    expect(crop.width).toBe(Math.round(1200 * (35 / 45)));
    expect(crop.x).toBe(Math.round((1600 - crop.width) / 2));
    expect(crop.y).toBe(0);
  });
});
