import type { ImageFormatKind } from "@/lib/image/types";

export interface ImageMetadataTag {
  readonly group: "Camera & Image" | "Capture Settings" | "Location (GPS)" | "Container & Text";
  readonly tag: string;
  readonly value: string;
}

export interface ParsedImageMetadata {
  readonly format: ImageFormatKind;
  readonly hasExif: boolean;
  readonly hasGps: boolean;
  readonly hasXmpOrIptc: boolean;
  readonly hasIccProfile: boolean;
  readonly tags: readonly ImageMetadataTag[];
  readonly summaryNote: string;
}

const MAX_CHUNKS = 512;
const MAX_IFD_ENTRIES = 128;

const IFD0_TAGS: Record<number, string> = {
  0x010e: "Image Description",
  0x010f: "Camera Make",
  0x0110: "Camera Model",
  0x0112: "EXIF Orientation",
  0x011a: "X Resolution",
  0x011b: "Y Resolution",
  0x0128: "Resolution Unit",
  0x0131: "Software",
  0x0132: "Date/Time Modified",
  0x013b: "Artist / Author",
  0x8298: "Copyright",
};

const EXIF_SUBIFD_TAGS: Record<number, string> = {
  0x829a: "Exposure Time",
  0x829d: "Aperture (F-Number)",
  0x8827: "ISO Speed",
  0x9003: "Date/Time Original",
  0x9004: "Date/Time Digitized",
  0x920a: "Focal Length",
  0xa433: "Lens Make",
  0xa434: "Lens Model",
};

function readAscii(view: DataView, start: number, maxLen: number): string {
  const bytes: number[] = [];
  const limit = Math.min(view.byteLength, start + maxLen);
  for (let i = start; i < limit; i += 1) {
    const b = view.getUint8(i);
    if (b === 0) break;
    if (b >= 32 && b <= 126) {
      bytes.push(b);
    }
  }
  return String.fromCharCode(...bytes).trim();
}

function typeByteSize(typeId: number): number {
  switch (typeId) {
    case 1: // BYTE
    case 2: // ASCII
    case 7: // UNDEFINED
      return 1;
    case 3: // SHORT
      return 2;
    case 4: // LONG
    case 9: // SLONG
      return 4;
    case 5: // RATIONAL
    case 10: // SRATIONAL
      return 8;
    default:
      return 0;
  }
}

function readRational(
  view: DataView,
  offset: number,
  littleEndian: boolean,
  signed: boolean,
): number | null {
  if (offset < 0 || offset + 8 > view.byteLength) return null;
  const num = signed ? view.getInt32(offset, littleEndian) : view.getUint32(offset, littleEndian);
  const den = signed ? view.getInt32(offset + 4, littleEndian) : view.getUint32(offset + 4, littleEndian);
  if (den === 0) return null;
  return num / den;
}

function readTagNumbers(
  view: DataView,
  tiffStart: number,
  typeId: number,
  count: number,
  valueOrOffset: number,
  valueFieldPos: number,
  littleEndian: boolean,
): number[] {
  const unitSize = typeByteSize(typeId);
  const totalBytes = unitSize * count;
  if (unitSize === 0 || count <= 0 || count > 16) return [];

  const dataPos = totalBytes <= 4 ? valueFieldPos : tiffStart + valueOrOffset;
  if (dataPos < tiffStart || dataPos + totalBytes > view.byteLength) return [];

  const out: number[] = [];
  for (let i = 0; i < count; i += 1) {
    const pos = dataPos + i * unitSize;
    if (typeId === 1) {
      out.push(view.getUint8(pos));
    } else if (typeId === 3) {
      out.push(view.getUint16(pos, littleEndian));
    } else if (typeId === 4) {
      out.push(view.getUint32(pos, littleEndian));
    } else if (typeId === 9) {
      out.push(view.getInt32(pos, littleEndian));
    } else if (typeId === 5 || typeId === 10) {
      const val = readRational(view, pos, littleEndian, typeId === 10);
      if (val !== null) out.push(val);
    }
  }
  return out;
}

function readTagAscii(
  view: DataView,
  tiffStart: number,
  count: number,
  valueOrOffset: number,
  valueFieldPos: number,
): string {
  if (count <= 0 || count > 4096) return "";
  const dataPos = count <= 4 ? valueFieldPos : tiffStart + valueOrOffset;
  if (dataPos < tiffStart || dataPos + count > view.byteLength) return "";
  return readAscii(view, dataPos, count);
}

function formatExifNumericValue(tagId: number, values: readonly number[]): string | null {
  if (values.length === 0) return null;
  const first = values[0]!;
  if (tagId === 0x0112) {
    const labels: Record<number, string> = {
      1: "1 (Normal)",
      2: "2 (Flipped horizontal)",
      3: "3 (Rotated 180°)",
      4: "4 (Flipped vertical)",
      5: "5 (Transposed)",
      6: "6 (Rotated 90° CW)",
      7: "7 (Transverse)",
      8: "8 (Rotated 270° CW)",
    };
    return labels[first] ?? String(first);
  }
  if (tagId === 0x0128) {
    return first === 2 ? "Inches (DPI)" : first === 3 ? "Centimeters" : String(first);
  }
  if (tagId === 0x829a) {
    if (first > 0 && first < 1) {
      return `1/${Math.round(1 / first)} s`;
    }
    return `${Number(first.toFixed(3))} s`;
  }
  if (tagId === 0x829d) {
    return `f/${Number(first.toFixed(1))}`;
  }
  if (tagId === 0x920a) {
    return `${Number(first.toFixed(1))} mm`;
  }
  return String(Number(first.toFixed(2)));
}

function parseIfd(
  view: DataView,
  tiffStart: number,
  ifdOffsetFromTiff: number,
  littleEndian: boolean,
  tagMap: Record<number, string>,
  group: ImageMetadataTag["group"],
  tagsOut: ImageMetadataTag[],
): { exifOffset: number | null; gpsOffset: number | null; rawGps: Record<number, string | number[]> } {
  const ifdPos = tiffStart + ifdOffsetFromTiff;
  if (ifdOffsetFromTiff < 8 || ifdPos + 2 > view.byteLength) {
    return { exifOffset: null, gpsOffset: null, rawGps: {} };
  }

  const count = Math.min(MAX_IFD_ENTRIES, view.getUint16(ifdPos, littleEndian));
  let exifOffset: number | null = null;
  let gpsOffset: number | null = null;
  const rawGps: Record<number, string | number[]> = {};

  for (let i = 0; i < count; i += 1) {
    const entryPos = ifdPos + 2 + i * 12;
    if (entryPos + 12 > view.byteLength) break;

    const tagId = view.getUint16(entryPos, littleEndian);
    const typeId = view.getUint16(entryPos + 2, littleEndian);
    const valCount = view.getUint32(entryPos + 4, littleEndian);
    const valueFieldPos = entryPos + 8;
    const valueOrOffset = view.getUint32(valueFieldPos, littleEndian);

    if (tagId === 0x8769) {
      exifOffset = valueOrOffset;
      continue;
    }
    if (tagId === 0x8825) {
      gpsOffset = valueOrOffset;
      continue;
    }

    if (group === "Location (GPS)") {
      if (typeId === 2) {
        rawGps[tagId] = readTagAscii(view, tiffStart, valCount, valueOrOffset, valueFieldPos);
      } else {
        rawGps[tagId] = readTagNumbers(
          view,
          tiffStart,
          typeId,
          valCount,
          valueOrOffset,
          valueFieldPos,
          littleEndian,
        );
      }
      continue;
    }

    const label = tagMap[tagId];
    if (!label) continue;

    if (typeId === 2) {
      const str = readTagAscii(view, tiffStart, valCount, valueOrOffset, valueFieldPos);
      if (str) tagsOut.push({ group, tag: label, value: str });
    } else {
      const nums = readTagNumbers(
        view,
        tiffStart,
        typeId,
        valCount,
        valueOrOffset,
        valueFieldPos,
        littleEndian,
      );
      const formatted = formatExifNumericValue(tagId, nums);
      if (formatted) tagsOut.push({ group, tag: label, value: formatted });
    }
  }

  return { exifOffset, gpsOffset, rawGps };
}

function parseTiffExifBlock(bytes: Uint8Array, tiffStart: number, blockEnd: number): {
  readonly tags: ImageMetadataTag[];
  readonly hasGps: boolean;
} {
  const tags: ImageMetadataTag[] = [];
  if (tiffStart + 8 > blockEnd || blockEnd > bytes.byteLength) {
    return { tags, hasGps: false };
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, blockEnd);
  const byteOrder0 = view.getUint8(tiffStart);
  const byteOrder1 = view.getUint8(tiffStart + 1);
  let littleEndian: boolean;
  if (byteOrder0 === 0x49 && byteOrder1 === 0x49) {
    littleEndian = true;
  } else if (byteOrder0 === 0x4d && byteOrder1 === 0x4d) {
    littleEndian = false;
  } else {
    return { tags, hasGps: false };
  }

  if (view.getUint16(tiffStart + 2, littleEndian) !== 0x002a) {
    return { tags, hasGps: false };
  }

  const ifd0Offset = view.getUint32(tiffStart + 4, littleEndian);
  const ifd0 = parseIfd(
    view,
    tiffStart,
    ifd0Offset,
    littleEndian,
    IFD0_TAGS,
    "Camera & Image",
    tags,
  );

  if (ifd0.exifOffset !== null) {
    parseIfd(
      view,
      tiffStart,
      ifd0.exifOffset,
      littleEndian,
      EXIF_SUBIFD_TAGS,
      "Capture Settings",
      tags,
    );
  }

  let hasGps = false;
  if (ifd0.gpsOffset !== null) {
    hasGps = true;
    const gps = parseIfd(view, tiffStart, ifd0.gpsOffset, littleEndian, {}, "Location (GPS)", tags);
    const latVals = Array.isArray(gps.rawGps[2]) ? gps.rawGps[2] : null;
    const latRef = typeof gps.rawGps[1] === "string" ? gps.rawGps[1] : "";
    const lonVals = Array.isArray(gps.rawGps[4]) ? gps.rawGps[4] : null;
    const lonRef = typeof gps.rawGps[3] === "string" ? gps.rawGps[3] : "";
    const altVals = Array.isArray(gps.rawGps[6]) ? gps.rawGps[6] : null;

    if (latVals && latVals.length >= 3) {
      const deg = latVals[0]! + latVals[1]! / 60 + latVals[2]! / 3600;
      tags.push({
        group: "Location (GPS)",
        tag: "GPS Latitude",
        value: `${deg.toFixed(5)}° ${latRef || ""}`.trim(),
      });
    }
    if (lonVals && lonVals.length >= 3) {
      const deg = lonVals[0]! + lonVals[1]! / 60 + lonVals[2]! / 3600;
      tags.push({
        group: "Location (GPS)",
        tag: "GPS Longitude",
        value: `${deg.toFixed(5)}° ${lonRef || ""}`.trim(),
      });
    }
    if (altVals && altVals.length >= 1) {
      tags.push({
        group: "Location (GPS)",
        tag: "GPS Altitude",
        value: `${Number(altVals[0]!.toFixed(1))} m`,
      });
    }
  }

  return { tags, hasGps };
}

function parseJpegMetadata(bytes: Uint8Array): ParsedImageMetadata {
  const tags: ImageMetadataTag[] = [];
  let hasExif = false;
  let hasGps = false;
  let hasXmpOrIptc = false;
  let hasIccProfile = false;

  let offset = 2; // skip FF D8
  let segments = 0;

  while (offset + 4 <= bytes.length && segments < MAX_CHUNKS) {
    segments += 1;
    if (bytes[offset] !== 0xff) break;
    while (offset < bytes.length && bytes[offset] === 0xff) {
      offset += 1;
    }
    if (offset >= bytes.length) break;
    const marker = bytes[offset]!;
    offset += 1;

    if (marker === 0xd9 || marker === 0xda) break; // EOI or SOS
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue; // standalone markers
    if (offset + 2 > bytes.length) break;

    const segLength = (bytes[offset]! << 8) | bytes[offset + 1]!;
    if (segLength < 2 || offset + segLength > bytes.length) break;
    const payloadStart = offset + 2;
    const payloadEnd = offset + segLength;

    if (marker === 0xe1) {
      // APP1: check Exif\0\0 or XMP
      const view = new DataView(bytes.buffer, bytes.byteOffset, payloadEnd);
      const header6 = readAscii(view, payloadStart, 6);
      if (
        payloadStart + 6 <= payloadEnd &&
        bytes[payloadStart] === 0x45 &&
        bytes[payloadStart + 1] === 0x78 &&
        bytes[payloadStart + 2] === 0x69 &&
        bytes[payloadStart + 3] === 0x66 &&
        bytes[payloadStart + 4] === 0x00 &&
        bytes[payloadStart + 5] === 0x00
      ) {
        hasExif = true;
        const parsed = parseTiffExifBlock(bytes, payloadStart + 6, payloadEnd);
        if (parsed.hasGps) hasGps = true;
        tags.push(...parsed.tags);
      } else if (header6.startsWith("http:") || readAscii(view, payloadStart, 28).includes("ns.adobe.com/xap")) {
        hasXmpOrIptc = true;
        tags.push({ group: "Container & Text", tag: "XMP Packet", value: "Present (APP1 XMP)" });
      }
    } else if (marker === 0xed) {
      hasXmpOrIptc = true;
      tags.push({ group: "Container & Text", tag: "IPTC / Photoshop", value: "Present (APP13)" });
    } else if (marker === 0xe2) {
      const view = new DataView(bytes.buffer, bytes.byteOffset, payloadEnd);
      if (readAscii(view, payloadStart, 11) === "ICC_PROFILE") {
        hasIccProfile = true;
      }
    }

    offset = payloadEnd;
  }

  return {
    format: "jpg",
    hasExif,
    hasGps,
    hasXmpOrIptc,
    hasIccProfile,
    tags,
    summaryNote:
      tags.length > 0
        ? `Detected ${tags.length} embedded metadata entry/entries in JPEG segments.`
        : "No EXIF, GPS, or XMP metadata blocks detected in this JPEG.",
  };
}

function parsePngMetadata(bytes: Uint8Array): ParsedImageMetadata {
  const tags: ImageMetadataTag[] = [];
  let hasExif = false;
  let hasGps = false;
  let hasXmpOrIptc = false;
  let hasIccProfile = false;

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 8; // skip 8-byte PNG signature
  let chunks = 0;

  while (offset + 12 <= bytes.length && chunks < MAX_CHUNKS) {
    chunks += 1;
    const chunkLen = view.getUint32(offset, false);
    const chunkType = String.fromCharCode(
      bytes[offset + 4]!,
      bytes[offset + 5]!,
      bytes[offset + 6]!,
      bytes[offset + 7]!,
    );
    const dataStart = offset + 8;
    const dataEnd = dataStart + chunkLen;
    if (dataEnd + 4 > bytes.length) break;

    if (chunkType === "eXIf") {
      hasExif = true;
      const parsed = parseTiffExifBlock(bytes, dataStart, dataEnd);
      if (parsed.hasGps) hasGps = true;
      tags.push(...parsed.tags);
    } else if (chunkType === "tEXt") {
      const slice = bytes.subarray(dataStart, dataEnd);
      const sep = slice.indexOf(0);
      if (sep > 0) {
        const key = new TextDecoder("latin1").decode(slice.subarray(0, sep)).trim();
        const val = new TextDecoder("latin1").decode(slice.subarray(sep + 1)).trim();
        if (key && val) {
          hasXmpOrIptc = true;
          tags.push({
            group: "Container & Text",
            tag: key,
            value: val.length > 140 ? `${val.slice(0, 140)}...` : val,
          });
        }
      }
    } else if (chunkType === "iTXt") {
      const slice = bytes.subarray(dataStart, dataEnd);
      const sep = slice.indexOf(0);
      if (sep > 0) {
        const key = new TextDecoder("latin1").decode(slice.subarray(0, sep)).trim();
        hasXmpOrIptc = true;
        tags.push({
          group: "Container & Text",
          tag: `PNG iTXt (${key || "text"})`,
          value: "Present",
        });
      }
    } else if (chunkType === "zTXt") {
      hasXmpOrIptc = true;
      tags.push({ group: "Container & Text", tag: "Compressed PNG zTXt", value: "Present" });
    } else if (chunkType === "iCCP") {
      hasIccProfile = true;
    } else if (chunkType === "pHYs" && chunkLen === 9) {
      const ppuX = view.getUint32(dataStart, false);
      const ppuY = view.getUint32(dataStart + 4, false);
      const unit = bytes[dataStart + 8];
      if (unit === 1 && ppuX > 0 && ppuY > 0) {
        const dpiX = Math.round(ppuX * 0.0254);
        const dpiY = Math.round(ppuY * 0.0254);
        tags.push({
          group: "Camera & Image",
          tag: "Physical Density (pHYs)",
          value: `${dpiX} × ${dpiY} DPI`,
        });
      }
    }

    if (chunkType === "IEND") break;
    offset = dataEnd + 4;
  }

  return {
    format: "png",
    hasExif,
    hasGps,
    hasXmpOrIptc,
    hasIccProfile,
    tags,
    summaryNote:
      tags.length > 0
        ? `Detected ${tags.length} embedded PNG metadata/text chunk(s).`
        : "No EXIF or text metadata chunks detected in this PNG.",
  };
}

function parseWebpMetadata(bytes: Uint8Array): ParsedImageMetadata {
  const tags: ImageMetadataTag[] = [];
  let hasExif = false;
  let hasGps = false;
  let hasXmpOrIptc = false;
  let hasIccProfile = false;

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 12; // skip RIFF....WEBP
  let chunks = 0;

  while (offset + 8 <= bytes.length && chunks < MAX_CHUNKS) {
    chunks += 1;
    const chunkId = String.fromCharCode(
      bytes[offset]!,
      bytes[offset + 1]!,
      bytes[offset + 2]!,
      bytes[offset + 3]!,
    );
    const chunkSize = view.getUint32(offset + 4, true);
    const dataStart = offset + 8;
    const dataEnd = dataStart + chunkSize;
    if (dataEnd > bytes.length) break;

    if (chunkId === "EXIF") {
      hasExif = true;
      const exifStart =
        bytes[dataStart] === 0x45 && bytes[dataStart + 1] === 0x78 ? dataStart + 6 : dataStart;
      const parsed = parseTiffExifBlock(bytes, exifStart, dataEnd);
      if (parsed.hasGps) hasGps = true;
      tags.push(...parsed.tags);
    } else if (chunkId === "XMP ") {
      hasXmpOrIptc = true;
      tags.push({ group: "Container & Text", tag: "WebP XMP Chunk", value: "Present" });
    } else if (chunkId === "ICCP") {
      hasIccProfile = true;
    }

    offset = dataEnd + (chunkSize % 2);
  }

  return {
    format: "webp",
    hasExif,
    hasGps,
    hasXmpOrIptc,
    hasIccProfile,
    tags,
    summaryNote:
      tags.length > 0
        ? `Detected ${tags.length} embedded WebP metadata tag(s).`
        : "No EXIF or XMP chunks detected in this WebP.",
  };
}

/**
 * Parse embedded EXIF, GPS, XMP/IPTC, and PNG text metadata directly from raw image bytes.
 * Never uploads files or trusts file extensions.
 */
export function parseImageMetadataFromBytes(
  bytes: Uint8Array,
  format: ImageFormatKind,
): ParsedImageMetadata {
  if (format === "jpg") {
    return parseJpegMetadata(bytes);
  }
  if (format === "png") {
    return parsePngMetadata(bytes);
  }
  return parseWebpMetadata(bytes);
}
