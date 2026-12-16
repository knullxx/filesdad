export type ToolCategory = "pdf" | "image" | "media" | "developer";

export type ToolStatus = "ready" | "scheduled" | "roadmap";

export interface ToolDefinition {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly shortDescription: string;
  readonly category: ToolCategory;
  readonly status: ToolStatus;
  readonly releasePhase: string;
  readonly iconName:
    | "combine"
    | "scissors"
    | "minimize"
    | "image-plus"
    | "images"
    | "rotate-cw"
    | "image-to-png"
    | "compress-image"
    | "resize-image"
    | "crop-image"
    | "image-to-webp"
    | "flip-rotate"
    | "info"
    | "sliders"
    | "film"
    | "code";
  readonly keywords: readonly string[];
  readonly popular?: boolean;
}

export const toolCategories: Record<
  ToolCategory,
  {
    readonly id: ToolCategory;
    readonly label: string;
    readonly href: string;
    readonly description: string;
    readonly activeInV1: boolean;
  }
> = {
  pdf: {
    id: "pdf",
    label: "PDF Tools",
    href: "/pdf-tools/",
    description: "Merge, split, compress, rotate, and convert PDF documents locally in your browser.",
    activeInV1: true,
  },
  image: {
    id: "image",
    label: "Image Tools",
    href: "/image-tools/",
    description: "Convert JPG/PNG/WebP, compress, resize, crop, and flip or rotate images locally in your browser.",
    activeInV1: true,
  },
  media: {
    id: "media",
    label: "Audio & Video",
    href: "/about/#roadmap",
    description: "Future phase: browser media utilities pending WebAssembly performance & memory evaluation.",
    activeInV1: false,
  },
  developer: {
    id: "developer",
    label: "Developer Utilities",
    href: "/about/#roadmap",
    description: "Future phase: local formatters, encoders, and document inspection utilities.",
    activeInV1: false,
  },
};

export const toolsRegistry: readonly ToolDefinition[] = [
  // PDF Suite (Phases 3–4)
  {
    id: "merge-pdf",
    slug: "/merge-pdf/",
    name: "Merge PDF",
    shortDescription: "Combine multiple PDF documents into a single file in your preferred page order.",
    category: "pdf",
    status: "ready",
    releasePhase: "Phase 3",
    iconName: "combine",
    keywords: ["merge pdf", "combine pdf", "join pdf files"],
    popular: true,
  },
  {
    id: "split-pdf",
    slug: "/split-pdf/",
    name: "Split PDF",
    shortDescription: "Extract specific pages or split a PDF into separate documents by page ranges.",
    category: "pdf",
    status: "ready",
    releasePhase: "Phase 3",
    iconName: "scissors",
    keywords: ["split pdf", "extract pdf pages", "separate pdf"],
    popular: true,
  },
  {
    id: "compress-pdf",
    slug: "/compress-pdf/",
    name: "Compress PDF",
    shortDescription:
      "Reduce PDF file size using structural optimization or page rasterization, with clear trade-off controls.",
    category: "pdf",
    status: "ready",
    releasePhase: "Phase 4",
    iconName: "minimize",
    keywords: ["compress pdf", "reduce pdf size", "shrink pdf"],
    popular: true,
  },
  {
    id: "jpg-to-pdf",
    slug: "/jpg-to-pdf/",
    name: "JPG to PDF",
    shortDescription: "Turn JPG and PNG images into a clean, ordered PDF with page size and margin options.",
    category: "pdf",
    status: "ready",
    releasePhase: "Phase 3",
    iconName: "image-plus",
    keywords: ["jpg to pdf", "image to pdf", "png to pdf"],
    popular: true,
  },
  {
    id: "pdf-to-jpg",
    slug: "/pdf-to-jpg/",
    name: "PDF to JPG",
    shortDescription: "Render individual or all PDF pages into JPG images directly on your device.",
    category: "pdf",
    status: "ready",
    releasePhase: "Phase 4",
    iconName: "images",
    keywords: ["pdf to jpg", "convert pdf to image", "extract pdf images"],
    popular: true,
  },
  {
    id: "rotate-pdf",
    slug: "/rotate-pdf/",
    name: "Rotate PDF",
    shortDescription: "Fix upside-down or sideways scans by rotating all or selected PDF pages.",
    category: "pdf",
    status: "ready",
    releasePhase: "Phase 3",
    iconName: "rotate-cw",
    keywords: ["rotate pdf", "turn pdf pages", "fix pdf orientation"],
    popular: true,
  },

  // Image Suite (Phase 8)
  {
    id: "jpg-to-png",
    slug: "/jpg-to-png/",
    name: "JPG to PNG",
    shortDescription: "Convert JPG and JPEG images to lossless PNG files while preserving exact pixel dimensions.",
    category: "image",
    status: "ready",
    releasePhase: "Phase 8",
    iconName: "image-to-png",
    keywords: ["jpg to png", "jpeg to png", "convert jpg to png"],
    popular: true,
  },
  {
    id: "compress-image",
    slug: "/compress-image/",
    name: "Compress Image",
    shortDescription: "Compress JPEG, PNG, and WebP images locally with quality controls and real byte comparisons.",
    category: "image",
    status: "ready",
    releasePhase: "Phase 8",
    iconName: "compress-image",
    keywords: ["compress image", "reduce image size", "compress jpg", "compress webp"],
    popular: true,
  },
  {
    id: "resize-image",
    slug: "/resize-image/",
    name: "Resize Image",
    shortDescription: "Resize images to exact pixel dimensions or presets with aspect ratio lock and format options.",
    category: "image",
    status: "ready",
    releasePhase: "Phase 8",
    iconName: "resize-image",
    keywords: ["resize image", "change image dimensions", "scale photo"],
    popular: true,
  },
  {
    id: "crop-image",
    slug: "/crop-image/",
    name: "Crop Image",
    shortDescription: "Trim photos interactively with Free, 1:1, 4:3, and 16:9 aspect presets right in your browser.",
    category: "image",
    status: "ready",
    releasePhase: "Phase 8",
    iconName: "crop-image",
    keywords: ["crop image", "trim photo", "crop png transparency"],
    popular: true,
  },
  {
    id: "png-jpg-to-webp",
    slug: "/png-jpg-to-webp/",
    name: "PNG/JPG to WebP",
    shortDescription: "Convert PNG and JPG/JPEG images to compact WebP while preserving PNG transparency.",
    category: "image",
    status: "ready",
    releasePhase: "Phase 8",
    iconName: "image-to-webp",
    keywords: ["png to webp", "jpg to webp", "convert to webp"],
    popular: true,
  },
  {
    id: "flip-rotate-image",
    slug: "/flip-rotate-image/",
    name: "Flip & Rotate",
    shortDescription: "Rotate images left or right and flip horizontally or vertically with live preview.",
    category: "image",
    status: "ready",
    releasePhase: "Phase 8",
    iconName: "flip-rotate",
    keywords: ["rotate image", "flip image", "mirror photo"],
    popular: true,
  },

  // Upcoming Roadmap
  {
    id: "pdf-info",
    slug: "/about/#roadmap",
    name: "PDF Information",
    shortDescription: "Inspect page count, file size, page dimensions, and document metadata (upcoming).",
    category: "pdf",
    status: "roadmap",
    releasePhase: "Next",
    iconName: "info",
    keywords: ["pdf info", "pdf metadata", "pdf page count"],
    popular: false,
  },
  {
    id: "media-tools-roadmap",
    slug: "/about/#roadmap",
    name: "Audio & Video Utilities",
    shortDescription: "Trimming and format conversion planned after WebAssembly memory benchmarking.",
    category: "media",
    status: "roadmap",
    releasePhase: "Future",
    iconName: "film",
    keywords: ["video converter", "audio compressor"],
  },
  {
    id: "developer-tools-roadmap",
    slug: "/about/#roadmap",
    name: "Developer & Document Utilities",
    shortDescription: "Local document inspection and structured data formatters for future expansion.",
    category: "developer",
    status: "roadmap",
    releasePhase: "Future",
    iconName: "code",
    keywords: ["json formatter", "document inspector"],
  },
];

export function getPdfLaunchTools(): readonly ToolDefinition[] {
  return toolsRegistry.filter((tool) => tool.category === "pdf" && tool.status === "ready");
}

export function getImageLaunchTools(): readonly ToolDefinition[] {
  return toolsRegistry.filter((tool) => tool.category === "image" && tool.status === "ready");
}

export function getAllReadyTools(): readonly ToolDefinition[] {
  return toolsRegistry.filter((tool) => tool.status === "ready");
}

export function getRoadmapItems(): readonly ToolDefinition[] {
  return toolsRegistry.filter((tool) => tool.status === "roadmap");
}
