import { CloudUpload, FileText, Image as ImageIcon } from "lucide-react";

/**
 * Recreates the tilted frosted-glass visual, glowing orbital light streaks,
 * and floating PDF / Image / Document cards from the reference screenshot.
 * Purely decorative (`aria-hidden="true"`, non-interactive, zero file inputs).
 */
export function HeroIllustrations() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative mx-auto flex min-h-[260px] w-full max-w-[500px] items-center justify-center select-none sm:min-h-[295px]"
    >
      {/* Glowing blue/lavender orbital swooshes behind the tilted glass frame */}
      <svg
        viewBox="0 0 500 310"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="absolute inset-0 h-full w-full"
      >
        <defs>
          <filter id="orbit-bloom" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <linearGradient id="orbit-glow-1" x1="55" y1="220" x2="460" y2="75" gradientUnits="userSpaceOnUse">
            <stop stopColor="#60A5FA" stopOpacity="0" />
            <stop offset="0.3" stopColor="#818CF8" stopOpacity="0.95" />
            <stop offset="0.65" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="1" stopColor="#A78BFA" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="orbit-glow-2" x1="85" y1="70" x2="435" y2="250" gradientUnits="userSpaceOnUse">
            <stop stopColor="#38BDF8" stopOpacity="0" />
            <stop offset="0.5" stopColor="#A5B4FC" stopOpacity="0.85" />
            <stop offset="1" stopColor="#6366F1" stopOpacity="0" />
          </linearGradient>
        </defs>
        <ellipse
          cx="255"
          cy="158"
          rx="208"
          ry="74"
          transform="rotate(-13 255 158)"
          stroke="url(#orbit-glow-1)"
          strokeWidth="2.6"
          filter="url(#orbit-bloom)"
        />
        <ellipse
          cx="250"
          cy="162"
          rx="184"
          ry="58"
          transform="rotate(9 250 162)"
          stroke="url(#orbit-glow-2)"
          strokeWidth="1.6"
        />
      </svg>

      {/* Tilted Frosted Glass Card */}
      <div
        style={{ transform: "perspective(900px) rotateY(-14deg) rotateX(6deg) rotateZ(-3deg)" }}
        className="relative z-10 w-[250px] rounded-2xl border border-white/65 bg-gradient-to-br from-white/80 via-[#eef0ff]/76 to-[#dcd9ff]/70 p-4.5 shadow-[0_24px_60px_-14px_rgba(30,27,75,0.52),0_0_28px_-6px_rgba(129,140,248,0.45),inset_0_1px_1px_rgba(255,255,255,0.9)] backdrop-blur-md dark:border-indigo-300/35 dark:from-[#262845]/92 dark:via-[#1e2038]/90 dark:to-[#181a30]/90 sm:w-[290px] sm:p-5"
      >
        <div className="flex flex-col items-center justify-center rounded-xl border border-indigo-200/55 bg-white/45 px-4 py-4 text-center dark:border-indigo-400/20 dark:bg-white/5">
          <div className="flex h-11 w-11 items-center justify-center rounded-full border border-indigo-300/75 bg-white/85 text-indigo-600 shadow-xs dark:border-indigo-400/35 dark:bg-indigo-950/60 dark:text-indigo-300">
            <CloudUpload className="h-5.5 w-5.5" />
          </div>

          <p className="mt-2.5 text-sm font-semibold text-[#181930] dark:text-slate-100">
            Browser PDF Workspace
          </p>
          <p className="mt-0.5 text-[11px] font-medium text-[#4f5475] dark:text-slate-300">
            Select a tool below to start
          </p>

          <div className="mt-3.5 flex items-center justify-center gap-2">
            <span className="inline-flex h-5.5 items-center justify-center rounded bg-[#e12d39] px-1.5 font-mono text-[9px] font-bold text-white shadow-2xs">
              PDF
            </span>
            <span className="inline-flex h-5.5 items-center justify-center rounded bg-[#2563eb] px-1.5 font-mono text-[9px] font-bold text-white shadow-2xs">
              JPG
            </span>
            <span className="inline-flex h-5.5 items-center justify-center rounded bg-[#16a34a] px-1.5 font-mono text-[9px] font-bold text-white shadow-2xs">
              PNG
            </span>
            <span className="inline-flex h-5.5 items-center justify-center rounded bg-[#6d28d9] px-1.5 font-mono text-[9px] font-bold text-white shadow-2xs">
              ZIP
            </span>
          </div>
        </div>
      </div>

      {/* Top-left floating PDF sheet icon */}
      <div className="animate-float-slow absolute top-3 left-6 z-20 flex h-15 w-13 -rotate-12 flex-col items-center justify-between rounded-xl border border-white/80 bg-gradient-to-b from-white to-[#eaeafd] p-2 shadow-[0_14px_28px_-8px_rgba(20,18,56,0.42)] dark:border-indigo-300/30 dark:from-[#2c2e4e] dark:to-[#1f213b] sm:top-2 sm:left-12">
        <div className="w-full space-y-1">
          <div className="h-1 w-6 rounded-full bg-slate-300 dark:bg-slate-500" />
          <div className="h-1 w-full rounded-full bg-slate-200 dark:bg-slate-600" />
        </div>
        <span className="w-full rounded bg-[#dc2626] py-0.5 text-center font-mono text-[10px] font-bold text-white">
          PDF
        </span>
      </div>

      {/* Bottom-left floating Landscape Image tile */}
      <div className="animate-float-reverse absolute bottom-8 left-2 z-20 flex h-13 w-13 -rotate-12 items-center justify-center rounded-xl border border-white/80 bg-gradient-to-br from-[#e0e7ff] to-[#c7d2fe] p-2 shadow-[0_14px_28px_-8px_rgba(20,18,56,0.42)] dark:border-indigo-300/30 dark:from-[#2d325a] dark:to-[#1f2242] sm:left-6">
        <div className="flex h-full w-full items-center justify-center rounded-lg bg-[#6366f1]/25 text-[#3b5bdb] dark:text-indigo-200">
          <ImageIcon className="h-5.5 w-5.5" />
        </div>
      </div>

      {/* Right floating Document card */}
      <div className="animate-float-slow absolute right-2 bottom-12 z-20 flex h-15 w-13 rotate-12 flex-col items-center justify-between rounded-xl border border-white/80 bg-gradient-to-b from-white to-[#e6e7fd] p-2 shadow-[0_14px_28px_-8px_rgba(20,18,56,0.42)] dark:border-indigo-300/30 dark:from-[#2c2e4e] dark:to-[#1f213b] sm:right-4">
        <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#2563eb] text-xs font-extrabold text-white shadow-2xs">
          <FileText className="h-3.5 w-3.5" />
        </span>
        <div className="w-full space-y-1">
          <div className="h-1 w-full rounded-full bg-slate-300 dark:bg-slate-500" />
        </div>
      </div>
    </div>
  );
}
