export interface GuideSection {
  readonly heading: string;
  readonly paragraphs: readonly string[];
  readonly bullets?: readonly string[];
  readonly toolLink?: {
    readonly label: string;
    readonly href: string;
  };
}

export interface GuideDefinition {
  readonly slug: string;
  readonly path: string;
  readonly title: string;
  readonly seoTitle: string;
  readonly description: string;
  readonly category: "PDF Optimization" | "Formatting & Sizing" | "Image Formats" | "Privacy & Security";
  readonly readingTime: string;
  readonly datePublished: string;
  readonly dateModified: string;
  readonly keyTakeaways: readonly string[];
  readonly sections: readonly GuideSection[];
  readonly relatedToolLinks: ReadonlyArray<{
    readonly name: string;
    readonly href: string;
    readonly description: string;
  }>;
  readonly relatedGuideSlugs: readonly string[];
}

export const GUIDES: readonly GuideDefinition[] = [
  {
    slug: "compress-scanned-pdfs-without-losing-quality",
    path: "/guides/compress-scanned-pdfs-without-losing-quality/",
    title: "How to Compress Scanned PDFs Without Losing Too Much Quality",
    seoTitle: "Compress Scanned PDFs Without Blur",
    description:
      "Learn practical DPI, grayscale, and mode choices to shrink scanned PDFs for US, UK, and Canadian portals while keeping signatures and small text legible.",
    category: "PDF Optimization",
    readingTime: "5 min read",
    datePublished: "2026-12-19",
    dateModified: "2026-12-19",
    keyTakeaways: [
      "Scanned PDFs are essentially wrapped bitmap images, so raster DPI and JPEG quality drive almost all of their file size.",
      "Text-preserving Mode A shrinks PDFs that wrap uncompressed RGB scans, whereas stubborn multi-megabyte scans respond best to Mode B at 110-150 DPI.",
      "Removing blank cover sheets or unnecessary appendix pages before compressing often cuts file size more than aggressive quality drops.",
    ],
    sections: [
      {
        heading: "Why Scanned PDFs Are Often 5 to 20 Times Larger Than Digital PDFs",
        paragraphs: [
          "When you export a tax return or contract straight from a word processor, the PDF stores font glyphs and drawing instructions that occupy only a few dozen kilobytes. When you scan paper on an office copier or phone camera app, every page is saved as a grid of pixels—frequently at 300 or 600 DPI in full 24-bit color.",
          "A single uncompressed A4 or US Letter scan at 300 DPI contains roughly 8.4 million pixels. Across a 10-page mortgage disclosure, employment packet, or university transcript, that easily swells past 15 MB, causing upload timeouts on portals in the US, UK, and Canada.",
        ],
      },
      {
        heading: "Step 1: Inspect Page Count and Dimensions Before Shrinking",
        paragraphs: [
          "Before crushing image quality, check whether your scanner saved oversized dimensions (for example, 24 × 36 inch canvas boxes or duplicated blank reverse sides) or unnecessary multi-page appendices. Checking page sizes first prevents blurry text later.",
        ],
        bullets: [
          "Use PDF Information to confirm whether every page actually matches standard Letter (8.5 × 11 in) or A4 (210 × 297 mm).",
          "Use Split PDF to drop blank separator sheets, instruction pages, or receipts that the recipient portal does not ask for.",
          "Rotate sideways pages cleanly beforehand so reviewers can read signatures without zooming.",
        ],
        toolLink: {
          label: "Inspect PDF page dimensions locally",
          href: "/pdf-info/",
        },
      },
      {
        heading: "Step 2: Choose Between Structural Mode A and Raster Mode B",
        paragraphs: [
          "Pure browser compression handles scanned documents differently depending on how the scanner built the PDF:",
          "Mode A (Structural Optimization) inspects embedded RGB/Grayscale JPEG streams inside the PDF and re-encodes large image objects while preserving any OCR text layer sitting invisibly above the scan. Start here whenever your scanner created bulky JPEGs or you must keep searchable text.",
          "Mode B (Sequential Page Rasterization) renders each page to a clean canvas and writes compact JPEG pages at a predictable DPI preset. If your scanner used raw uncompressed streams, unusual color wrappers, or 600 DPI bitmaps that Mode A leaves untouched, Mode B reliably breaks through the bottleneck.",
        ],
        toolLink: {
          label: "Try Compress PDF (Mode A & Mode B)",
          href: "/compress-pdf/",
        },
      },
      {
        heading: "Practical DPI & Quality Targets That Keep Fine Print Readable",
        paragraphs: [
          "Aggressive '72 DPI' settings make tiny 8-point footnotes on bank statements, W-2 forms, P60 certificates, or Canadian Notice of Assessment letters smudge into unreadable blocks. Use the lightest step that satisfies the upload portal:",
        ],
        bullets: [
          "150 DPI (Standard Web): Crisp enough for passports, leases, contracts, and signatures on desktop monitors while shrinking 300 DPI scans dramatically.",
          "110 DPI (Compact Scan): Good middle ground for multi-page typed forms when hitting strict 2 MB or 4 MB government upload caps.",
          "72 DPI (Maximum Shrink): Reserve for large-print proofs or last-resort emergency reductions, and always zoom in to verify numbers before submitting.",
        ],
      },
    ],
    relatedToolLinks: [
      {
        name: "Compress PDF",
        href: "/compress-pdf/",
        description: "Test Mode A structural optimization or Mode B DPI presets locally.",
      },
      {
        name: "Split PDF",
        href: "/split-pdf/",
        description: "Remove extra pages or break a large packet into separate uploads.",
      },
      {
        name: "PDF Information",
        href: "/pdf-info/",
        description: "Check total pages, dimensions, and encryption status first.",
      },
    ],
    relatedGuideSlugs: ["pdf-file-size-limits-500kb-2mb", "us-letter-vs-a4-pdf-page-size"],
  },
  {
    slug: "pdf-file-size-limits-500kb-2mb",
    path: "/guides/pdf-file-size-limits-500kb-2mb/",
    title: "PDF File Size Limits: 500 KB and 2 MB Explained",
    seoTitle: "PDF Size Limits: 500 KB & 2 MB Guide",
    description:
      "Understand why job, visa, and university portals enforce 500 KB or 2 MB PDF caps and how to hit strict targets honestly without corrupting pages.",
    category: "PDF Optimization",
    readingTime: "5 min read",
    datePublished: "2026-12-19",
    dateModified: "2026-12-19",
    keyTakeaways: [
      "500 KB and 2 MB caps are common across applicant tracking systems, visa portals, and university admissions forms in the US, UK, and Canada.",
      "How many pages fit cleanly inside 500 KB depends on whether the PDF contains native vector text or scanned photos.",
      "Splitting a 20-page packet into labeled sections often preserves far better legibility than cramming all 20 scans under 500 KB.",
    ],
    sections: [
      {
        heading: "Why Portals Still Enforce 500 KB and 2 MB Caps",
        paragraphs: [
          "Even though modern broadband connections handle large files easily, legacy HR systems, immigration gateways (such as IRCC and consulate portals), court e-filing rules, and municipal permit forms set strict 500 KB, 2 MB, or 4 MB ceilings per upload slot. Tight caps prevent database bloat, speed up automated virus scanning, and ensure examiners can open attachments smoothly over congested networks.",
          "Remember also how file sizes are measured: operating systems like macOS and Windows sometimes report slightly different numbers because of binary KiB/MiB (1,024-byte steps) versus decimal KB/MB (1,000-byte steps). Always leave a 5–10% safety buffer below a strict upload ceiling (for example, aim for ~460 KB when a portal says 500 KB).",
        ],
      },
      {
        heading: "Realistic Expectations: Text PDFs vs. Image-Heavy Scans",
        paragraphs: [
          "One misleading claim online is that any PDF can magically shrink to 200 KB or 500 KB with zero visual loss. In reality, your achievable floor depends on page count and page content:",
        ],
        bullets: [
          "Native digital resumes, cover letters, and invoices (1–5 pages): Usually 40 KB to 250 KB already; structural optimization strips bloat cleanly.",
          "Scanned 1–2 page ID or certificate: Fits comfortably under 500 KB at 110–150 DPI without blurring stamps or passport numbers.",
          "Multi-page 15+ page bank statements or leases: Cramming 15 scanned photos into 500 KB forces ~30 KB per page, which ruins small digits. Aim for 2 MB or split by statement date when allowed.",
        ],
      },
      {
        heading: "Three Reliable Ways to Pass a 500 KB or 2 MB Check",
        paragraphs: [
          "Instead of blindly running an already blurred scan through a compressor five times, apply changes in order:",
        ],
        bullets: [
          "Trim unused pages first with Split PDF—dropping 4 blank or instruction pages cuts weight instantly with zero quality loss.",
          "If uploading phone photos assembled into a PDF, shrink the source JPGs to 100 KB–150 KB each with Compress Image to KB before building the PDF via JPG to PDF.",
          "Run Compress PDF Mode A first to keep crisp text; switch to Mode B Compact Scan if Mode A reports minimal savings on scanned images.",
        ],
        toolLink: {
          label: "Compress PDF locally now",
          href: "/compress-pdf/",
        },
      },
    ],
    relatedToolLinks: [
      {
        name: "Compress PDF",
        href: "/compress-pdf/",
        description: "Shrink scanned or bloated PDFs with real before/after byte metrics.",
      },
      {
        name: "Compress Image to KB",
        href: "/compress-image-to-kb/",
        description: "Cap source photos to 100 KB or 200 KB before assembling into PDF.",
      },
      {
        name: "Split PDF",
        href: "/split-pdf/",
        description: "Divide oversized packets into smaller per-section PDFs.",
      },
    ],
    relatedGuideSlugs: ["compress-scanned-pdfs-without-losing-quality", "browser-based-pdf-tools-privacy"],
  },
  {
    slug: "us-letter-vs-a4-pdf-page-size",
    path: "/guides/us-letter-vs-a4-pdf-page-size/",
    title: "US Letter vs A4: Choosing the Correct PDF Page Size",
    seoTitle: "US Letter vs A4 PDF Page Size Guide",
    description:
      "Compare exact US Letter (8.5 × 11 in) and A4 (210 × 297 mm) PDF dimensions, and pick the right layout for US, UK, and Canadian applications.",
    category: "Formatting & Sizing",
    readingTime: "4 min read",
    datePublished: "2026-12-19",
    dateModified: "2026-12-19",
    keyTakeaways: [
      "US Letter (612 × 792 pt / 8.5 × 11 in) is slightly shorter and wider than international A4 (595 × 842 pt / 210 × 297 mm).",
      "United States and Canadian organizations typically print on US Letter, while the United Kingdom and most international agencies expect A4.",
      "Setting the target page size when converting JPGs to PDF prevents clipped headers or awkward scaling on physical printers.",
    ],
    sections: [
      {
        heading: "Exact Dimensions Compared: Inches, Millimeters & PDF Points",
        paragraphs: [
          "PDF layouts measure pages in typographic points, where 72 points equals 1 inch. Because North American and ISO paper standards grew from different historical conventions, US Letter and A4 are close enough to look identical at a glance on screen—yet different enough to clip top or bottom margins when printed without 'Fit to Page'.",
        ],
        bullets: [
          "US Letter: 8.5 × 11 inches | 215.9 × 279.4 mm | 612 × 792 pt (aspect ratio ~1:1.294).",
          "ISO A4: 8.27 × 11.69 inches | 210 × 297 mm | 595.28 × 841.89 pt (aspect ratio 1:1.414).",
          "US Legal (common for US/Canadian contracts): 8.5 × 14 inches | 215.9 × 355.6 mm | 612 × 1008 pt.",
        ],
      },
      {
        heading: "Which Page Size Should You Use in the US, UK, and Canada?",
        paragraphs: [
          "Choosing the matching paper size keeps resumes, legal packets, and visa uploads formatted cleanly on the recipient's printer:",
          "United States: Always default to US Letter unless a specific international consulate explicitly requests A4.",
          "Canada: Almost all federal, provincial, corporate, and university offices print on US Letter (8.5 × 11 in), though some metric technical drawings use ISO sizes. For standard resumes and Service Canada/IRCC supporting PDFs, US Letter is standard.",
          "United Kingdom: Use A4 (210 × 297 mm) for UK employers, GOV.UK supporting evidence, HMRC correspondence, and UK university applications.",
        ],
        toolLink: {
          label: "Check an existing PDF's paper size",
          href: "/pdf-info/",
        },
      },
      {
        heading: "Converting Photos into Uniform A4 or US Letter PDFs",
        paragraphs: [
          "A common mistake when photographing receipts or ID pages on a smartphone is exporting raw 'Fit to Image' PDFs. Phone sensors shoot at 4:3 or 16:9, creating wildly uneven pages (`3024 × 4032 pt`) that print poorly alongside standard documents.",
          "When combining photos with FilesDad's JPG to PDF tool, choose A4 or US Letter with a clean margin rather than Fit—your images are centered proportionally on consistent printable sheets without cropping.",
        ],
        toolLink: {
          label: "Convert JPG/PNG images to A4 or Letter PDF",
          href: "/jpg-to-pdf/",
        },
      },
    ],
    relatedToolLinks: [
      {
        name: "JPG to PDF",
        href: "/jpg-to-pdf/",
        description: "Package photos onto standardized US Letter, A4, or Fit pages.",
      },
      {
        name: "PDF Information",
        href: "/pdf-info/",
        description: "Inspect every page in pt, inches, and mm with US Letter/A4 matching.",
      },
      {
        name: "Merge PDF",
        href: "/merge-pdf/",
        description: "Combine PDF documents into one ordered submission packet.",
      },
    ],
    relatedGuideSlugs: ["compress-scanned-pdfs-without-losing-quality", "pdf-file-size-limits-500kb-2mb"],
  },
  {
    slug: "webp-vs-png-vs-jpg",
    path: "/guides/webp-vs-png-vs-jpg/",
    title: "WebP vs PNG vs JPG: Which Image Format Should You Use?",
    seoTitle: "WebP vs PNG vs JPG Format Comparison",
    description:
      "Decide between WebP, PNG, and JPG for websites, e-commerce, Core Web Vitals, and online forms based on compression, transparency, and compatibility.",
    category: "Image Formats",
    readingTime: "5 min read",
    datePublished: "2026-12-19",
    dateModified: "2026-12-19",
    keyTakeaways: [
      "Use JPG for photographs and official upload portals that explicitly reject newer formats.",
      "Use PNG for sharp UI screenshots, logos, diagrams, and transparent graphics when universal offline editing compatibility matters.",
      "Use WebP on websites and online stores to shrink both photos and transparent graphics dramatically while improving Largest Contentful Paint (LCP).",
    ],
    sections: [
      {
        heading: "How the Three Core Web & Document Formats Differ",
        paragraphs: [
          "Every image format makes a specific engineering trade-off between byte size, compression artifacts, and alpha transparency:",
        ],
        bullets: [
          "JPG (JPEG): Lossy compression designed for continuous-tone photographs. Small files for camera shots, zero transparency support (transparent pixels flatten to a solid color), universal support across every legacy form and printer.",
          "PNG: Lossless compression with full 8-bit alpha transparency. Razor-sharp text, UI icons, and line drawings with zero compression mosquito noise, at the cost of much larger files for real-world photography.",
          "WebP: Modern format supporting both lossy and lossless modes plus alpha transparency. Typically 25–35% smaller than equivalent JPGs and far smaller than transparent PNGs for web delivery.",
        ],
      },
      {
        heading: "Real-World Decision Matrix: Web Performance vs. Portal Rules",
        paragraphs: [
          "If you run an online shop, blog, or portfolio in the US, UK, or Canada, converting bulky hero PNGs and camera JPGs to WebP directly speeds up mobile page loads and Core Web Vitals (LCP).",
          "Conversely, when uploading passport photos, tax proofs, or PDF-builder assets to government and HR portals, check the portal's accepted list first—many older submission forms strictly require `.jpg`/`.jpeg` or `.png` and reject `.webp` uploads.",
        ],
        toolLink: {
          label: "Convert PNG & JPG images to WebP locally",
          href: "/png-jpg-to-webp/",
        },
      },
      {
        heading: "Why Lossless PNGs Don't Shrink With a Quality Slider",
        paragraphs: [
          "Users are often surprised when a 'PNG compressor' using standard browser Canvas leaves a 2 MB PNG photo at nearly the same size. By specification, browser Canvas PNG encoding is strictly lossless—there is no quality slider for standard Canvas PNG output.",
          "If your PNG needs to drop under 100 KB or 500 KB, either convert it to WebP (which keeps transparent edges intact while shrinking bytes), convert an opaque screenshot/photo to JPG, or resize oversized pixel dimensions down first.",
        ],
        toolLink: {
          label: "Compress images toward an exact KB target",
          href: "/compress-image-to-kb/",
        },
      },
    ],
    relatedToolLinks: [
      {
        name: "PNG/JPG to WebP",
        href: "/png-jpg-to-webp/",
        description: "Convert PNG and JPG files to compact WebP while preserving transparency.",
      },
      {
        name: "JPG to PNG",
        href: "/jpg-to-png/",
        description: "Convert JPEG photos to lossless PNG files in your browser.",
      },
      {
        name: "Compress Image to KB",
        href: "/compress-image-to-kb/",
        description: "Hit 20 KB, 50 KB, 100 KB, or 500 KB targets in JPG or WebP.",
      },
    ],
    relatedGuideSlugs: ["pdf-file-size-limits-500kb-2mb", "browser-based-pdf-tools-privacy"],
  },
  {
    slug: "browser-based-pdf-tools-privacy",
    path: "/guides/browser-based-pdf-tools-privacy/",
    title: "How Browser-Based PDF Tools Protect Your Privacy",
    seoTitle: "How Browser PDF Tools Protect Privacy",
    description:
      "Learn the technical difference between server-upload PDF websites and browser-local WebAssembly/Canvas processing—and how to verify zero uploads yourself.",
    category: "Privacy & Security",
    readingTime: "5 min read",
    datePublished: "2026-12-19",
    dateModified: "2026-12-19",
    keyTakeaways: [
      "Traditional online PDF utilities upload your document to a remote cloud server, queue it for processing, and store a temporary output link.",
      "Browser-local tools execute JavaScript and Canvas pipelines directly inside your own device's RAM—the file bytes never cross the network.",
      "You can verify zero-upload behavior in seconds using your browser's built-in DevTools Network tab or Airplane Mode.",
    ],
    sections: [
      {
        heading: "What Happens Behind the Scenes on Typical Cloud PDF Sites",
        paragraphs: [
          "When you drop a bank statement, medical bill, tax return, or passport scan onto a conventional free file converter, your browser sends a `POST` request transmitting every byte of that file over the internet to a third-party server. Even when providers promise 'auto-deletion after 1 hour', your sensitive document touches remote disks, memory caches, CDN edge logs, or third-party processing queues.",
          "For individuals handling SSN/EIN forms in the US, National Insurance / P45 records in the UK, or SIN/CRA tax slips in Canada, avoiding remote file retention eliminates an entire category of exposure.",
        ],
      },
      {
        heading: "How Local Browser Processing Works Without Uploads",
        paragraphs: [
          "Modern browsers ship standardized File, ArrayBuffer, Web Worker, and HTML5 Canvas APIs directly inside the browser sandbox:",
        ],
        bullets: [
          "File Selection (`File` / `Blob`): Your browser reads bytes directly from local storage into tab memory without uploading.",
          "Local PDF Engines (`pdf-lib` + local PDF.js worker): Merging, splitting, rotating, inspecting metadata, and rendering thumbnails happen exclusively on your CPU.",
          "Strict Content Security Policy (CSP): FilesDad configures `connect-src 'self'` and `object-src 'none'`, blocking outbound third-party file transmissions by browser enforcement.",
          "Blob Download & Memory Cleanup: Finished files download straight from an in-memory `blob:` URL, and temporary object URLs and canvas buffers are explicitly revoked and zeroed afterward.",
        ],
        toolLink: {
          label: "Strip EXIF camera & GPS metadata from photos locally",
          href: "/image-metadata/",
        },
      },
      {
        heading: "How Anyone Can Verify Zero File Uploads in 15 Seconds",
        paragraphs: [
          "You never have to take a privacy badge on faith—any desktop user can test a local tool directly:",
        ],
        bullets: [
          "Open Browser DevTools (`F12` or `Cmd+Option+I`) and select the **Network** tab.",
          "Upload a PDF or image in FilesDad and run Merge, Compress, or Strip EXIF.",
          "Confirm that zero network requests carry your file or fire while processing—even if you disconnect Wi-Fi after loading the page, tools continue working locally.",
        ],
      },
    ],
    relatedToolLinks: [
      {
        name: "Image Metadata & EXIF",
        href: "/image-metadata/",
        description: "Inspect embedded EXIF tags and export a clean photo stripped of metadata.",
      },
      {
        name: "PDF Information",
        href: "/pdf-info/",
        description: "Check hidden PDF Author, Creator, and Producer metadata fields locally.",
      },
      {
        name: "Merge PDF",
        href: "/merge-pdf/",
        description: "Combine sensitive documents offline inside browser memory.",
      },
    ],
    relatedGuideSlugs: ["compress-scanned-pdfs-without-losing-quality", "webp-vs-png-vs-jpg"],
  },
];

export function getGuideBySlug(slug: string): GuideDefinition | undefined {
  return GUIDES.find((guide) => guide.slug === slug);
}

export function getRelatedGuides(guide: GuideDefinition): readonly GuideDefinition[] {
  return guide.relatedGuideSlugs
    .map((slug) => getGuideBySlug(slug))
    .filter((item): item is GuideDefinition => Boolean(item));
}
