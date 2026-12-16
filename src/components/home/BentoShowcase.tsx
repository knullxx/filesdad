import Link from "next/link";
import { Cpu, FileCode2, Lock, Minimize2, ShieldCheck, Smartphone } from "lucide-react";
import { RevealOnScroll } from "@/components/motion/RevealOnScroll";

/**
 * Bento-style architecture showcase combining privacy highlights,
 * custom format pipeline illustrations, and transparent workflow steps.
 */
export function BentoShowcase() {
  return (
    <section id="how-it-works" className="scroll-mt-20 space-y-6">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-xs font-semibold tracking-wider text-[var(--accent)] uppercase">
            How It Works
          </p>
          <h2 className="mt-1 text-2xl font-bold tracking-[-0.02em] text-[var(--ink-primary)] sm:text-3xl">
            Built for private, browser-native document work
          </h2>
        </div>
        <Link
          href="/about/"
          className="text-sm font-medium text-[var(--accent)] transition-colors hover:text-[var(--accent-hover)] hover:underline"
        >
          Read engineering principles →
        </Link>
      </div>

      <RevealOnScroll>
        <div className="grid gap-4 md:grid-cols-12">
          {/* Bento 1: Local Processing Privacy Vault (7 cols) */}
          <div className="surface-elevated relative overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-7 md:col-span-7">
            <div className="dot-texture pointer-events-none absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_at_top_right,black_30%,transparent_75%)]" />
            <div className="relative flex h-full flex-col justify-between gap-6">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-2.5 py-1 text-xs font-medium text-[var(--status-success-ink)]">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Zero Server Uploads
                </span>
                <h3 className="mt-3 text-lg font-semibold text-[var(--ink-primary)]">
                  Files remain inside your browser memory from start to download
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
                  Documents never touch an external queue or object bucket. Magic-byte headers are
                  verified locally, processing happens inside browser memory using our self-hosted
                  PDF.js worker, and temporary object URLs are revoked immediately on reset.
                </p>
              </div>

              {/* Clean mini local pipeline diagram */}
              <div
                aria-hidden="true"
                className="grid gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 sm:grid-cols-3"
              >
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                  <span className="font-mono text-[10px] font-semibold text-[var(--accent-blue)]">
                    01 · VALIDATE
                  </span>
                  <p className="mt-1 text-xs font-semibold text-[var(--ink-primary)]">
                    Header Check
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                    Rejects malformed or encrypted files early
                  </p>
                </div>
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                  <span className="font-mono text-[10px] font-semibold text-[var(--accent-indigo)]">
                    02 · EXECUTE
                  </span>
                  <p className="mt-1 text-xs font-semibold text-[var(--ink-primary)]">
                    Local Engine
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                    Sequential page handling + cancel anytime
                  </p>
                </div>
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                  <span className="font-mono text-[10px] font-semibold text-[var(--accent-violet)]">
                    03 · RELEASE
                  </span>
                  <p className="mt-1 text-xs font-semibold text-[var(--ink-primary)]">
                    Blob Cleanup
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                    Object URLs revoked cleanly after use
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Bento 2: Dark Contrasting Compression Modes Card (5 cols) */}
          <div className="surface-elevated flex flex-col justify-between rounded-2xl border border-[var(--spotlight-card-border)] bg-[var(--spotlight-card-bg)] p-6 text-[var(--spotlight-card-ink)] sm:p-7 md:col-span-5">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-md border border-indigo-400/30 bg-indigo-500/15 px-2.5 py-1 text-xs font-medium text-indigo-300">
                <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                Honest Compression
              </span>
              <h3 className="mt-3 text-lg font-semibold">
                Mode A (Structural) vs Mode B (Raster)
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--spotlight-card-muted)]">
                Never lose selectable text silently. Pick structural optimization to keep vectors
                crisp, or confirm lossy rasterization explicitly for heavy scans.
              </p>
            </div>

            <div className="mt-6 space-y-3 rounded-xl border border-white/10 bg-white/5 p-4 text-xs">
              <div>
                <div className="flex items-center justify-between font-medium">
                  <span>Mode A · Structural</span>
                  <span className="font-mono text-sky-300">Text preserved</span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div className="h-full w-3/4 rounded-full bg-gradient-to-r from-blue-400 to-indigo-400" />
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between font-medium">
                  <span>Mode B · Rasterize</span>
                  <span className="font-mono text-violet-300">Scan reduction</span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div className="h-full w-11/12 rounded-full bg-gradient-to-r from-indigo-400 to-violet-400" />
                </div>
              </div>
              <p className="border-t border-white/10 pt-2.5 text-[11px] text-[var(--spotlight-card-muted)]">
                Real before/after byte sizes shown after every run—zero fake targets.
              </p>
            </div>
          </div>

          {/* Bento 3: Custom Format Illustrations (5 cols) */}
          <div className="surface-elevated rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-6 sm:p-7 md:col-span-5">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-[var(--accent-indigo)] uppercase">
              <FileCode2 className="h-4 w-4" aria-hidden="true" />
              Format Architecture
            </div>
            <h3 className="mt-2 text-lg font-semibold text-[var(--ink-primary)]">
              Clean conversions across PDF, JPG, PNG &amp; ZIP
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-muted)]">
              Multi-page exports and splits bundle cleanly into valid archives right in your
              browser with collision-safe filenames.
            </p>

            {/* Custom File Format Badges */}
            <div aria-hidden="true" className="mt-5 grid grid-cols-3 gap-2.5">
              <div className="flex flex-col items-center rounded-xl border border-blue-200/80 bg-[var(--bg-surface)] p-3 text-center dark:border-blue-500/30">
                <span className="rounded bg-blue-50 px-2 py-0.5 font-mono text-xs font-bold text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
                  .PDF
                </span>
                <span className="mt-2 text-[11px] font-medium text-[var(--ink-muted)]">
                  Vector &amp; Pages
                </span>
              </div>
              <div className="flex flex-col items-center rounded-xl border border-indigo-200/80 bg-[var(--bg-surface)] p-3 text-center dark:border-indigo-500/30">
                <span className="rounded bg-indigo-50 px-2 py-0.5 font-mono text-xs font-bold text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
                  .JPG
                </span>
                <span className="mt-2 text-[11px] font-medium text-[var(--ink-muted)]">
                  DPI &amp; Quality
                </span>
              </div>
              <div className="flex flex-col items-center rounded-xl border border-violet-200/80 bg-[var(--bg-surface)] p-3 text-center dark:border-violet-500/30">
                <span className="rounded bg-violet-50 px-2 py-0.5 font-mono text-xs font-bold text-violet-700 dark:bg-violet-950/70 dark:text-violet-300">
                  .ZIP
                </span>
                <span className="mt-2 text-[11px] font-medium text-[var(--ink-muted)]">
                  Batch Bundle
                </span>
              </div>
            </div>
          </div>

          {/* Bento 4: Mobile Memory Guardrails & Privacy Standards (7 cols) */}
          <div className="surface-elevated flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-7 md:col-span-7">
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/70 dark:text-blue-300">
                  <Smartphone className="h-4 w-4" aria-hidden="true" />
                </div>
                <h3 className="mt-3 text-sm font-semibold text-[var(--ink-primary)]">
                  Mobile Memory Guardrails
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-muted)]">
                  Paginated 20-page thumbnail slices and sequential recycled canvas rendering protect
                  phones and tablets from tab crashes on 50+ page PDFs.
                </p>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-50 text-violet-600 dark:bg-violet-950/70 dark:text-violet-300">
                  <Lock className="h-4 w-4" aria-hidden="true" />
                </div>
                <h3 className="mt-3 text-sm font-semibold text-[var(--ink-primary)]">
                  Strict CSP &amp; Zero Trackers
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-muted)]">
                  Self-hosted worker scripts, zero third-party analytics calls, and free essential
                  access with no registration or daily task counters.
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4 text-xs text-[var(--ink-muted)]">
              <span className="inline-flex items-center gap-1.5 font-medium text-[var(--ink-secondary)]">
                <Cpu className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                Static edge delivery paired with local browser execution
              </span>
              <Link
                href="/privacy-policy/"
                className="font-semibold text-[var(--accent)] hover:underline"
              >
                Privacy Policy →
              </Link>
            </div>
          </div>
        </div>
      </RevealOnScroll>
    </section>
  );
}
