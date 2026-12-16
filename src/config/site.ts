export interface SiteConfig {
  readonly name: string;
  readonly shortName: string;
  readonly tagline: string;
  readonly description: string;
  readonly url: string;
  readonly contactEmail: string;
  readonly locale: string;
  readonly monetization: {
    readonly adsEnabled: boolean;
    readonly reserveAdSlots: boolean;
  };
  readonly architecture: {
    readonly processingMode: "client-side";
    readonly retainsUserFiles: false;
    readonly requiresAccount: false;
  };
}

const rawUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://filesdad.com";
const normalizedUrl = rawUrl.endsWith("/") ? rawUrl.slice(0, -1) : rawUrl;

export const siteConfig: SiteConfig = {
  name: process.env.NEXT_PUBLIC_SITE_NAME?.trim() || "FilesDad",
  shortName: process.env.NEXT_PUBLIC_SITE_NAME?.trim() || "FilesDad",
  tagline: "Everything you need to work with files.",
  description:
    "Everything you need to work with files. Fast, simple, and private browser-based PDF and Image tools to merge, split, compress, rotate, resize, crop, and convert files directly in your browser without server uploads.",
  url: normalizedUrl,
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || "pawnedlol@proton.me",
  locale: "en_US",
  monetization: {
    adsEnabled: false,
    reserveAdSlots: false,
  },
  architecture: {
    processingMode: "client-side",
    retainsUserFiles: false,
    requiresAccount: false,
  },
};
