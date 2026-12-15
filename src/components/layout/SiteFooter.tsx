import Link from "next/link";
import { siteConfig } from "@/config/site";

export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-1">
            <Link href="/" className="text-base font-semibold text-slate-900">
              {siteConfig.name}
            </Link>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Browser-first PDF utility platform. Designed to process files locally on your device
              without registration or server retention.
            </p>
          </div>

          <div>
            <h2 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
              Platform
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link href="/pdf-tools/" className="text-slate-600 hover:text-slate-900">
                  PDF Tools Hub
                </Link>
              </li>
              <li>
                <Link href="/about/" className="text-slate-600 hover:text-slate-900">
                  About & Roadmap
                </Link>
              </li>
              <li>
                <Link href="/contact/" className="text-slate-600 hover:text-slate-900">
                  Contact
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
              Privacy & Legal
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link href="/privacy-policy/" className="text-slate-600 hover:text-slate-900">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms-of-service/" className="text-slate-600 hover:text-slate-900">
                  Terms of Service
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
              Architecture
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Static edge delivery with local browser execution. No files are uploaded or stored on
              application servers.
            </p>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-3 border-t border-slate-200 pt-6 text-xs text-slate-600 sm:flex-row sm:items-center">
          <p>
            © {year} {siteConfig.name}. All rights reserved.
          </p>
          <p>Static-first utility architecture · Zero registration required</p>
        </div>
      </div>
    </footer>
  );
}
