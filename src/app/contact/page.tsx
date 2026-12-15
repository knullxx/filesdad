import { Mail } from "lucide-react";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { siteConfig } from "@/config/site";
import { createPageMetadata } from "@/lib/seo/metadata";

export const metadata = createPageMetadata({
  title: "Contact",
  description: `Contact ${siteConfig.name} for bug reports, feature requests, or privacy inquiries.`,
  path: "/contact/",
});

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 rounded-lg border border-slate-200 bg-white p-6 sm:p-8">
      <Breadcrumbs items={[{ label: "Contact" }]} currentPath="/contact/" />
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">Contact {siteConfig.name}</h1>
      <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
        Report a rendering bug, suggest a PDF workflow improvement, or ask a question about local
        browser processing.
      </p>

      <div className="rounded-md border border-slate-200 bg-slate-50/70 p-5">
        <div className="flex items-center gap-2.5 text-sm font-semibold text-slate-900">
          <Mail className="h-4 w-4 text-blue-700" aria-hidden="true" />
          <span>Email Support</span>
        </div>
        <p className="mt-2 text-sm text-slate-600">
          Reach us directly at{" "}
          <a
            href={`mailto:${siteConfig.contactEmail}`}
            className="font-mono font-medium text-blue-700 hover:underline"
          >
            {siteConfig.contactEmail}
          </a>
          . Please do not email sensitive PDFs or personal identity documents unless specifically
          requested for debugging.
        </p>
      </div>
    </div>
  );
}
