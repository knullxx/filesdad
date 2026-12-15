import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { JsonLd } from "@/components/seo/JsonLd";
import { buildBreadcrumbJsonLd } from "@/lib/seo/jsonLd";

export interface BreadcrumbItem {
  readonly label: string;
  readonly href?: string;
}

export function Breadcrumbs({
  items,
  currentPath,
}: {
  readonly items: readonly BreadcrumbItem[];
  readonly currentPath?: string;
}) {
  const lastItem = items[items.length - 1];
  const jsonLdItems =
    currentPath && lastItem
      ? [
          { name: "Home", path: "/" },
          ...items.map((item, idx) => ({
            name: item.label,
            path: item.href ?? (idx === items.length - 1 ? currentPath : "/"),
          })),
        ]
      : null;

  return (
    <>
      {jsonLdItems && <JsonLd data={buildBreadcrumbJsonLd(jsonLdItems)} />}
      <nav
        aria-label="Breadcrumb"
        className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-slate-600"
      >
        <Link href="/" className="hover:text-slate-900">
          Home
        </Link>
        {items.map((item) => (
          <span key={item.label} className="inline-flex items-center gap-1.5">
            <ChevronRight className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            {item.href ? (
              <Link href={item.href} className="hover:text-slate-900">
                {item.label}
              </Link>
            ) : (
              <span className="font-medium text-slate-900" aria-current="page">
                {item.label}
              </span>
            )}
          </span>
        ))}
      </nav>
    </>
  );
}
