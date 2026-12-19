import Link from "next/link";
import { ToolDirectoryClient } from "@/components/home/ToolDirectoryClient";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { siteConfig } from "@/config/site";
import { getImageLaunchTools } from "@/config/tools";
import { buildCollectionPageJsonLd } from "@/lib/seo/jsonLd";
import { createPageMetadata } from "@/lib/seo/metadata";

const HUB_DESCRIPTION = `Browse free browser-based image tools on ${siteConfig.name}. Convert JPG to PNG or WebP, compress, resize, crop, and rotate images locally with zero uploads.`;

export const metadata = createPageMetadata({
  title: "Image Tools — Convert, Compress, Resize & Crop",
  description: HUB_DESCRIPTION,
  path: "/image-tools/",
});

const IMAGE_TOOL_COMPARISON = [
  {
    name: "JPG to PNG",
    href: "/jpg-to-png/",
    bestFor: "Converting photos to lossless PNG while keeping exact dimensions",
    transparency: "RGB (no alpha added)",
    output: ".png or .zip",
  },
  {
    name: "Compress Image",
    href: "/compress-image/",
    bestFor: "Shrinking JPG, WebP, or re-encoding PNGs with clear size savings",
    transparency: "Preserved on WebP/PNG",
    output: ".jpg / .webp / .png / .zip",
  },
  {
    name: "Resize Image",
    href: "/resize-image/",
    bestFor: "Custom pixel widths/heights, 1080×1080, 1920×1080, or aspect lock",
    transparency: "Preserved unless JPG",
    output: "Match or PNG/JPG/WebP",
  },
  {
    name: "Crop Image",
    href: "/crop-image/",
    bestFor: "Trimming photos with Free, 1:1, 4:3, or 16:9 aspect selection",
    transparency: "Preserved unless JPG",
    output: "Cropped image",
  },
  {
    name: "PNG/JPG to WebP",
    href: "/png-jpg-to-webp/",
    bestFor: "Lightweight web images with adjustable quality and alpha support",
    transparency: "Preserved from PNG",
    output: ".webp or .zip",
  },
  {
    name: "Flip & Rotate",
    href: "/flip-rotate-image/",
    bestFor: "90° left/right rotation and horizontal or vertical mirroring",
    transparency: "Preserved unless JPG",
    output: "Transformed image(s)",
  },
  {
    name: "Image Metadata & EXIF",
    href: "/image-metadata/",
    bestFor: "Inspecting EXIF/GPS tags and exporting a metadata-stripped image",
    transparency: "Preserved unless JPG",
    output: "Clean .jpg/.png/.webp",
  },
  {
    name: "Compress Image to KB",
    href: "/compress-image-to-kb/",
    bestFor: "Hitting 20 KB, 50 KB, 100 KB, 500 KB, or custom portal size limits",
    transparency: "Preserved on WebP",
    output: "Target .jpg or .webp",
  },
  {
    name: "Passport Photo Resizer",
    href: "/passport-photo-resizer/",
    bestFor: "Cropping ID photos using US, UK, Canada, Schengen, and custom sizes",
    transparency: "Preserved unless JPG",
    output: ".jpg / .png / .webp",
  },
] as const;

export default function ImageToolsPage() {
  const imageTools = getImageLaunchTools();

  return (
    <div className="space-y-10">
      <JsonLd
        data={buildCollectionPageJsonLd({
          name: `Image Tools — ${siteConfig.name}`,
          description: HUB_DESCRIPTION,
          path: "/image-tools/",
          items: imageTools.map((t) => ({ name: t.name, path: t.slug })),
        })}
      />
      <div>
        <Breadcrumbs items={[{ label: "Image Tools" }]} currentPath="/image-tools/" />
        <h1 className="text-3xl font-bold tracking-[-0.025em] text-[var(--ink-primary)] sm:text-4xl">
          Image Tools
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--ink-muted)] sm:text-base">
          Client-side image utilities executed inside your browser tab: convert, compress, compress
          to exact KB, resize, crop, flip &amp; rotate, inspect/strip EXIF, and size passport photos.
        </p>
      </div>

      <ToolDirectoryClient
        tools={imageTools}
        searchPlaceholder="Search image tools (e.g. jpg to png, compress, resize, crop, webp, rotate)..."
      />

      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
        <h2 className="text-base font-semibold tracking-tight text-[var(--ink-primary)]">
          Quick Tool Comparison
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-xs font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                <th className="py-2.5 pr-4">Tool</th>
                <th className="py-2.5 pr-4">Best For</th>
                <th className="py-2.5 pr-4">Transparency</th>
                <th className="py-2.5">Output</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] text-[var(--ink-secondary)]">
              {IMAGE_TOOL_COMPARISON.map((row) => (
                <tr key={row.href}>
                  <td className="py-3 pr-4 font-semibold">
                    <Link href={row.href} className="text-[var(--accent)] hover:underline">
                      {row.name}
                    </Link>
                  </td>
                  <td className="py-3 pr-4">{row.bestFor}</td>
                  <td className="py-3 pr-4">{row.transparency}</td>
                  <td className="py-3 font-mono text-xs">{row.output}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
        <h2 className="text-base font-semibold tracking-tight text-[var(--ink-primary)]">
          Browser Canvas Architecture &amp; Transparency Safeguards
        </h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-[var(--ink-muted)]">
          <li>
            <strong>Magic-byte inspection:</strong> Images are verified from binary JPEG, PNG, and
            WebP file signatures rather than trusting filename extensions alone.
          </li>
          <li>
            <strong>Transparency preservation:</strong> PNG and WebP outputs preserve transparent
            pixels cleanly. Conversion to JPG is never done silently—when chosen explicitly, transparent
            areas fill with a solid backdrop and a clear warning is shown.
          </li>
          <li>
            <strong>Mobile memory protection:</strong> Batch images run sequentially, bitmaps are
            closed immediately, and canvas buffers are purged to prevent tab crashes.
          </li>
        </ul>
        <div className="mt-4 flex flex-wrap gap-4 text-xs font-medium">
          <Link href="/pdf-tools/" className="text-[var(--accent)] hover:underline">
            Explore PDF Tools →
          </Link>
          <Link href="/guides/webp-vs-png-vs-jpg/" className="text-[var(--accent-blue)] hover:underline">
            Read WebP vs PNG vs JPG Guide →
          </Link>
        </div>
      </section>
    </div>
  );
}
