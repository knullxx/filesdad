import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const outDir = path.join(__dirname, "generated");

fs.mkdirSync(outDir, { recursive: true });

function buildValidPdf(pageCount, options = {}) {
  const { encrypted = false, padBytes = 0 } = options;
  const objects = [];

  const pageObjectIds = [];
  let nextObjId = 3;
  for (let i = 0; i < pageCount; i += 1) {
    const pageId = nextObjId;
    const contentId = nextObjId + 1;
    pageObjectIds.push({ pageId, contentId });
    nextObjId += 2;
  }

  const fontId = nextObjId;
  nextObjId += 1;

  objects.push({
    id: 1,
    body: `<< /Type /Catalog /Pages 2 0 R >>`,
  });
  objects.push({
    id: 2,
    body: `<< /Type /Pages /Kids [${pageObjectIds.map((p) => `${p.pageId} 0 R`).join(" ")}] /Count ${pageCount} >>`,
  });

  for (let i = 0; i < pageCount; i += 1) {
    const { pageId, contentId } = pageObjectIds[i];
    const paddingComment = padBytes > 0 && i === 0 ? `\n% ${"P".repeat(padBytes)}` : "";
    const streamData = `BT /F1 18 Tf 72 720 Td (FilesDad Fixture Page ${i + 1}) Tj ET${paddingComment}`;
    objects.push({
      id: pageId,
      body: `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${contentId} 0 R >>`,
    });
    objects.push({
      id: contentId,
      body: `<< /Length ${Buffer.byteLength(streamData, "latin1")} >>\nstream\n${streamData}\nendstream`,
    });
  }

  objects.push({
    id: fontId,
    body: `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>`,
  });

  let encryptId = null;
  if (encrypted) {
    encryptId = nextObjId;
    objects.push({
      id: encryptId,
      body: `<< /Filter /Standard /V 2 /R 3 /O <00000000000000000000000000000000> /U <00000000000000000000000000000000> /P -4 >>`,
    });
  }

  let pdf = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n";
  const offsets = [0];

  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "latin1"));
    pdf += `${obj.id} 0 obj\n${obj.body}\nendobj\n`;
  }

  const xrefOffset = Buffer.byteLength(pdf, "latin1");
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += `0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }

  const encryptRef = encryptId ? ` /Encrypt ${encryptId} 0 R` : "";
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R${encryptRef} >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, "latin1");
}

/**
 * Generate a valid, spec-compliant high-bitrate Baseline RGB JPEG (width x height, multiples of 8)
 * with fine quantization (DQT=1) and alternating AC coefficients so it produces a realistic
 * ~40-60 KB embedded JPEG for testing Mode A recompression cleanly.
 */
function buildLargeBaselineJpeg(width = 512, height = 512) {
  const bytes = [];
  const push16 = (val) => bytes.push((val >> 8) & 0xff, val & 0xff);

  // SOI
  bytes.push(0xff, 0xd8);
  // APP0 JFIF
  bytes.push(0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x01, 0x00, 0x48, 0x00, 0x48, 0x00, 0x00);

  // DQT (table 0, all 1s = near-lossless / large JPEG)
  bytes.push(0xff, 0xdb, 0x00, 0x43, 0x00);
  for (let i = 0; i < 64; i += 1) bytes.push(1);

  // SOF0: 8-bit, height x width, 3 components (Y, Cb, Cr) 1x1 sampling
  bytes.push(0xff, 0xc0, 0x00, 0x11, 0x08);
  push16(height);
  push16(width);
  bytes.push(0x03, 0x01, 0x11, 0x00, 0x02, 0x11, 0x00, 0x03, 0x11, 0x00);

  // DHT DC table 0:
  // Symbol 0 (0 bits diff) -> code 0 (len 1)
  // Symbol 4 (4 bits diff) -> code 10 (len 2)
  bytes.push(0xff, 0xc4, 0x00, 0x15, 0x00);
  bytes.push(1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
  bytes.push(0x00, 0x04);

  // DHT AC table 0:
  // Symbol 0x00 (EOB) -> code 0 (len 1)
  // Symbol 0x04 (run 0, size 4) -> code 10 (len 2)
  bytes.push(0xff, 0xc4, 0x00, 0x15, 0x10);
  bytes.push(1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
  bytes.push(0x00, 0x04);

  // SOS
  bytes.push(0xff, 0xda, 0x00, 0x0c, 0x03, 0x01, 0x00, 0x02, 0x00, 0x03, 0x00, 0x00, 0x3f, 0x00);

  // Bit writer with JPEG byte stuffing (0xff -> 0xff 0x00)
  let bitBuf = 0;
  let bitCount = 0;
  const writeBits = (code, len) => {
    for (let i = len - 1; i >= 0; i -= 1) {
      bitBuf = (bitBuf << 1) | ((code >> i) & 1);
      bitCount += 1;
      if (bitCount === 8) {
        bytes.push(bitBuf);
        if (bitBuf === 0xff) bytes.push(0x00);
        bitBuf = 0;
        bitCount = 0;
      }
    }
  };

  const blocksX = width / 8;
  const blocksY = height / 8;
  for (let by = 0; by < blocksY; by += 1) {
    for (let bx = 0; bx < blocksX; bx += 1) {
      for (let comp = 0; comp < 3; comp += 1) {
        // DC diff: alternate small positive/negative pattern using symbol 4 (code 0b10, 2 bits) + 4-bit amplitude
        const parity = (bx + by + comp) % 2 === 0;
        writeBits(0b10, 2);
        writeBits(parity ? 0b1010 : 0b0101, 4);
        // Write 8 AC coefficients (symbol 0x04 = code 0b10 + 4-bit value) to add real high-frequency size, then EOB (0b0)
        for (let k = 0; k < 8; k += 1) {
          writeBits(0b10, 2);
          writeBits(((bx + k) % 7) + 8, 4);
        }
        writeBits(0b0, 1); // EOB
      }
    }
  }

  if (bitCount > 0) {
    bitBuf = (bitBuf << (8 - bitCount)) | ((1 << (8 - bitCount)) - 1);
    bytes.push(bitBuf);
    if (bitBuf === 0xff) bytes.push(0x00);
  }

  // EOI
  bytes.push(0xff, 0xd9);
  return Buffer.from(bytes);
}

const MINIMAL_VALID_JPG = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x01, 0x00, 0x48,
  0x00, 0x48, 0x00, 0x00, 0xff, 0xdb, 0x00, 0x43, 0x00, 0x03, 0x02, 0x02, 0x03, 0x02, 0x02, 0x03,
  0x03, 0x03, 0x03, 0x04, 0x03, 0x03, 0x04, 0x05, 0x08, 0x05, 0x05, 0x04, 0x04, 0x05, 0x0a, 0x07,
  0x07, 0x06, 0x08, 0x0c, 0x0a, 0x0c, 0x0c, 0x0b, 0x0a, 0x0b, 0x0b, 0x0d, 0x0e, 0x12, 0x10, 0x0d,
  0x0e, 0x11, 0x0e, 0x0b, 0x0b, 0x10, 0x16, 0x10, 0x11, 0x13, 0x14, 0x15, 0x15, 0x15, 0x0c, 0x0f,
  0x17, 0x18, 0x16, 0x14, 0x18, 0x12, 0x14, 0x15, 0x14, 0xff, 0xc0, 0x00, 0x0b, 0x08, 0x00, 0x01,
  0x00, 0x01, 0x01, 0x01, 0x11, 0x00, 0xff, 0xc4, 0x00, 0x14, 0x00, 0x01, 0x00, 0x00, 0x00, 0x00,
  0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x08, 0xff, 0xc4, 0x00, 0x14,
  0x10, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
  0x00, 0x00, 0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, 0x37, 0xff, 0xd9,
]);

const MINIMAL_VALID_PNG = Buffer.from(
  "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082",
  "hex",
);

const MINIMAL_WEBP_HEADER = Buffer.from([
  0x52, 0x49, 0x46, 0x46, 0x1a, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x4c,
  0x0d, 0x00, 0x00, 0x00, 0x2f, 0x00, 0x00, 0x00, 0x10, 0x07, 0x10, 0x11, 0x11, 0x88, 0x88, 0xfe,
  0x07, 0x00,
]);

async function buildPhase4PdfFixtures() {
  // 1. Photo-heavy RGB JPEG PDF + selectable vector text
  const largeJpg = buildLargeBaselineJpeg(512, 512);
  const photoDoc = await PDFDocument.create();
  const font = await photoDoc.embedFont(StandardFonts.Helvetica);
  const embeddedJpg = await photoDoc.embedJpg(largeJpg);
  const page = photoDoc.addPage([612, 792]);
  page.drawText("FilesDad Selectable Text Preserved", {
    x: 48,
    y: 740,
    size: 16,
    font,
    color: rgb(0.1, 0.1, 0.1),
  });
  page.drawImage(embeddedJpg, { x: 48, y: 200, width: 500, height: 500 });
  const photoPdfBytes = Buffer.from(await photoDoc.save({ useObjectStreams: false }));

  // 2. Unsupported image stream PDF (RGBA PNG -> FlateDecode + SMask) + selectable text
  const flateDoc = await PDFDocument.create();
  const flateFont = await flateDoc.embedFont(StandardFonts.Helvetica);
  const embeddedPng = await flateDoc.embedPng(MINIMAL_VALID_PNG);
  const flatePage = flateDoc.addPage([612, 792]);
  flatePage.drawText("Unsupported Alpha PNG Stream Fixture", {
    x: 48,
    y: 740,
    size: 16,
    font: flateFont,
  });
  flatePage.drawImage(embeddedPng, { x: 48, y: 500, width: 120, height: 120 });
  const flatePdfBytes = Buffer.from(await flateDoc.save());

  return { photoPdfBytes, flatePdfBytes };
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i];
    for (let k = 0; k < 8; k += 1) {
      c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

/**
 * Generate a real RGBA PNG (width x height) whose outer 20px margin is fully transparent (alpha=0)
 * and inner box is opaque indigo (alpha=255) for real alpha preservation E2E assertions.
 */
function buildTransparentRgbaPng(width = 160, height = 120) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = 1 + width * 4;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * stride;
    raw[rowStart] = 0; // filter None
    for (let x = 0; x < width; x += 1) {
      const px = rowStart + 1 + x * 4;
      const inCenter = x >= 24 && x < width - 24 && y >= 24 && y < height - 24;
      raw[px] = inCenter ? 79 : 0;
      raw[px + 1] = inCenter ? 70 : 0;
      raw[px + 2] = inCenter ? 229 : 0;
      raw[px + 3] = inCenter ? 255 : 0;
    }
  }

  const idat = zlib.deflateSync(raw);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

const { photoPdfBytes, flatePdfBytes } = await buildPhase4PdfFixtures();
const largeTestJpg = Buffer.from(buildLargeBaselineJpeg(512, 512));
const transparentTestPng = buildTransparentRgbaPng(160, 120);

const fixtures = {
  "valid-single.pdf": buildValidPdf(1),
  "valid-multipage-5.pdf": buildValidPdf(5),
  "valid-large-50p.pdf": buildValidPdf(50, { padBytes: 60000 }),
  "photo-heavy-rgb.pdf": photoPdfBytes,
  "unsupported-flate-alpha.pdf": flatePdfBytes,
  "encrypted-mock.pdf": buildValidPdf(1, { encrypted: true }),
  "truncated.pdf": Buffer.from("%PDF-1.4\n1 0 obj\n<< /Type /Catalog", "latin1"),
  "corrupted-header.pdf": Buffer.from("NOT_A_PDF_HEADER_CORRUPTED_BYTES\n%%EOF", "latin1"),
  "disguised-exe.pdf": Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]),
  "empty.pdf": Buffer.alloc(0),
  "unsupported.txt": Buffer.from("Plain text file that should never pass PDF validation.\n", "utf8"),
  "valid-sample.jpg": MINIMAL_VALID_JPG,
  "valid-sample.png": MINIMAL_VALID_PNG,
  "valid-sample.webp": MINIMAL_WEBP_HEADER,
  "valid-photo-512.jpg": largeTestJpg,
  "valid-transparent-160x120.png": transparentTestPng,
  "corrupted.jpg": Buffer.from([0x00, 0x11, 0x22, 0x33, 0x44, 0x55]),
};

for (const [name, content] of Object.entries(fixtures)) {
  fs.writeFileSync(path.join(outDir, name), content);
}

console.log(`Generated ${Object.keys(fixtures).length} test fixtures in ${outDir}`);
console.log(`photo-heavy-rgb.pdf: ${photoPdfBytes.length} bytes`);
console.log(`unsupported-flate-alpha.pdf: ${flatePdfBytes.length} bytes`);
