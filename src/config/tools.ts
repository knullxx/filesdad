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
    href: "/about/#roadmap",
    description: "Planned for v1.1: client-side image compression, resizing, cropping, conversion, and EXIF removal.",
    activeInV1: false,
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

/**
 * Tool registry for the PDF-first v1.0 architecture.
 * During Phase 2 foundation, core PDF tools are explicitly marked "scheduled" (Phases 3–4)
 * so no unfinished tool page is presented as completed.
 */
export const toolsRegistry: readonly ToolDefinition[] = [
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
  {
    id: "pdf-info",
    slug: "/about/#roadmap",
    name: "PDF Information",
    shortDescription:
      "Inspect page count, file size, page dimensions, and document metadata (post-launch addition).",
    category: "pdf",
    status: "roadmap",
    releasePhase: "Post-Launch",
    iconName: "info",
    keywords: ["pdf info", "pdf metadata", "pdf page count"],
    popular: false,
  },
  {
    id: "image-tools-roadmap",
    slug: "/about/#roadmap",
    name: "Image Tools Suite",
    shortDescription:
      "Compressor, Resizer, Converter, Cropper, Rotator, Metadata Viewer, and Passport Resizer.",
    category: "image",
    status: "roadmap",
    releasePhase: "v1.1",
    iconName: "sliders",
    keywords: ["image compressor", "resize image", "png to jpg"],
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

export function getRoadmapItems(): readonly ToolDefinition[] {
  return toolsRegistry.filter((tool) => tool.status === "roadmap");
}
