"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CheckCircle2, ChevronDown, Menu, X } from "lucide-react";
import { FilesDadMark } from "@/components/brand/FilesDadMark";
import { renderToolIcon } from "@/components/home/ToolDirectoryClient";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { siteConfig } from "@/config/site";
import { getImageLaunchTools, getPdfLaunchTools } from "@/config/tools";

const NAV_LINKS = [
  { href: "/guides/", label: "Guides" },
  { href: "/about/", label: "About" },
  { href: "/privacy-policy/", label: "Privacy" },
  { href: "/contact/", label: "Contact" },
] as const;

export function SiteHeader() {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<"pdf" | "image" | null>(null);
  const navDropdownsRef = useRef<HTMLDivElement | null>(null);
  const pdfTools = getPdfLaunchTools();
  const imageTools = getImageLaunchTools();

  useEffect(() => {
    function handleScroll() {
      setScrolled(window.scrollY > 18);
    }
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (navDropdownsRef.current && !navDropdownsRef.current.contains(event.target as Node)) {
        setOpenMenu(null);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpenMenu(null);
        setMobileMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const headerSurfaceClass =
    isHome && !scrolled
      ? "border-transparent bg-transparent"
      : "border-b border-[var(--border-subtle)] bg-[var(--bg-page)]/90 backdrop-blur-md";

  return (
    <header className={`sticky top-0 z-40 transition-colors duration-200 ${headerSurfaceClass}`}>
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-5 lg:gap-7">
          <Link
            href="/"
            className="group flex items-center gap-2.5 text-[var(--ink-primary)] transition-opacity hover:opacity-90"
          >
            <FilesDadMark className="h-8 w-8" />
            <span className="text-[17px] font-bold tracking-tight">{siteConfig.name}</span>
          </Link>

          <nav
            ref={navDropdownsRef}
            aria-label="Primary navigation"
            className="hidden items-center gap-1 md:flex"
          >
            {/* PDF Tools Dropdown */}
            <div className="relative">
              <button
                type="button"
                aria-expanded={openMenu === "pdf"}
                aria-haspopup="true"
                onClick={() => setOpenMenu((prev) => (prev === "pdf" ? null : "pdf"))}
                className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-sm font-medium text-[var(--ink-secondary)] transition-colors hover:bg-white/60 hover:text-[var(--ink-primary)] dark:hover:bg-white/10"
              >
                PDF Tools
                <ChevronDown
                  className={`h-3.5 w-3.5 text-[var(--ink-muted)] transition-transform duration-150 ${
                    openMenu === "pdf" ? "rotate-180 text-[var(--accent)]" : ""
                  }`}
                  aria-hidden="true"
                />
              </button>

              {openMenu === "pdf" && (
                <div className="surface-elevated animate-enter absolute top-full left-0 mt-2 w-84 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2">
                  <div className="px-2.5 py-1.5 text-[11px] font-semibold tracking-wider text-[var(--accent)] uppercase">
                    PDF Tools
                  </div>
                  <ul className="space-y-0.5">
                    {pdfTools.map((tool) => (
                      <li key={tool.id}>
                        <Link
                          href={tool.slug}
                          onClick={() => setOpenMenu(null)}
                          className="group flex items-start gap-2.5 rounded-lg px-2.5 py-2 transition-colors hover:bg-[var(--bg-hover)]"
                        >
                          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--accent-soft)] text-[var(--accent)] transition-transform group-hover:scale-105">
                            {renderToolIcon(tool.iconName, "h-3.5 w-3.5")}
                          </span>
                          <span className="min-w-0">
                            <span className="block text-sm font-medium text-[var(--ink-primary)]">
                              {tool.name}
                            </span>
                            <span className="block truncate text-xs text-[var(--ink-muted)]">
                              {tool.shortDescription}
                            </span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-1.5 border-t border-[var(--border-subtle)] pt-1.5">
                    <Link
                      href="/pdf-tools/"
                      onClick={() => setOpenMenu(null)}
                      className="block rounded-lg px-2.5 py-2 text-xs font-semibold text-[var(--accent)] transition-colors hover:bg-[var(--accent-soft)]"
                    >
                      Explore all PDF tools →
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* Image Tools Dropdown */}
            <div className="relative">
              <button
                type="button"
                aria-expanded={openMenu === "image"}
                aria-haspopup="true"
                onClick={() => setOpenMenu((prev) => (prev === "image" ? null : "image"))}
                className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-sm font-medium text-[var(--ink-secondary)] transition-colors hover:bg-white/60 hover:text-[var(--ink-primary)] dark:hover:bg-white/10"
              >
                Image Tools
                <ChevronDown
                  className={`h-3.5 w-3.5 text-[var(--ink-muted)] transition-transform duration-150 ${
                    openMenu === "image" ? "rotate-180 text-[var(--accent-blue)]" : ""
                  }`}
                  aria-hidden="true"
                />
              </button>

              {openMenu === "image" && (
                <div className="surface-elevated animate-enter absolute top-full left-0 mt-2 w-84 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2">
                  <div className="px-2.5 py-1.5 text-[11px] font-semibold tracking-wider text-[var(--accent-blue)] uppercase">
                    Image Tools
                  </div>
                  <ul className="space-y-0.5">
                    {imageTools.map((tool) => (
                      <li key={tool.id}>
                        <Link
                          href={tool.slug}
                          onClick={() => setOpenMenu(null)}
                          className="group flex items-start gap-2.5 rounded-lg px-2.5 py-2 transition-colors hover:bg-[var(--bg-hover)]"
                        >
                          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-blue-500/10 text-[var(--accent-blue)] transition-transform group-hover:scale-105">
                            {renderToolIcon(tool.iconName, "h-3.5 w-3.5")}
                          </span>
                          <span className="min-w-0">
                            <span className="block text-sm font-medium text-[var(--ink-primary)]">
                              {tool.name}
                            </span>
                            <span className="block truncate text-xs text-[var(--ink-muted)]">
                              {tool.shortDescription}
                            </span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-1.5 border-t border-[var(--border-subtle)] pt-1.5">
                    <Link
                      href="/image-tools/"
                      onClick={() => setOpenMenu(null)}
                      className="block rounded-lg px-2.5 py-2 text-xs font-semibold text-[var(--accent-blue)] transition-colors hover:bg-blue-500/10"
                    >
                      Explore all Image tools →
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-md px-2.5 py-1.5 text-sm font-medium text-[var(--ink-secondary)] transition-colors hover:bg-white/60 hover:text-[var(--ink-primary)] dark:hover:bg-white/10"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          <ThemeToggle />

          <span
            title="All PDF and Image tools execute inside your browser tab with zero server uploads"
            className="hidden items-center gap-2 rounded-full border border-white/20 bg-[#14162c]/85 px-3.5 py-1.5 text-xs font-medium text-white shadow-xs backdrop-blur-md sm:inline-flex"
          >
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            100% Local Processing
          </span>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-[#14162c]/85 text-white shadow-xs backdrop-blur-md transition-colors hover:bg-[#1e2140] md:hidden"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-panel"
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
          >
            {mobileMenuOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div
          id="mobile-nav-panel"
          className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-4 md:hidden"
        >
          <nav aria-label="Mobile navigation" className="space-y-4">
            <div className="flex flex-col gap-0.5">
              <Link
                href="/pdf-tools/"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
              >
                PDF Tools
              </Link>
              <Link
                href="/image-tools/"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
              >
                Image Tools
              </Link>
              {NAV_LINKS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
                >
                  {item.label}
                </Link>
              ))}
            </div>

            <div className="border-t border-[var(--border-subtle)] pt-3">
              <p className="px-3 pb-2 text-[11px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                PDF Tools
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {pdfTools.map((tool) => (
                  <Link
                    key={tool.id}
                    href={tool.slug}
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
                  >
                    {tool.name}
                  </Link>
                ))}
              </div>
            </div>

            <div className="border-t border-[var(--border-subtle)] pt-3">
              <p className="px-3 pb-2 text-[11px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                Image Tools
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {imageTools.map((tool) => (
                  <Link
                    key={tool.id}
                    href={tool.slug}
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
                  >
                    {tool.name}
                  </Link>
                ))}
              </div>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
