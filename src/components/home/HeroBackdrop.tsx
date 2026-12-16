/**
 * Full-bleed layered gradient wave & dot-grid backdrop reproducing the reference
 * atmospheric composition on desktop while preserving high contrast on mobile/tablet.
 */
export function HeroBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      {/* Base wash */}
      <div className="absolute inset-0 bg-gradient-to-br from-[#f6f6ff] via-[#ecebff] to-[#dfe1ff] dark:from-[#161722] dark:via-[#181a2c] dark:to-[#1e1d3b]" />

      {/* Mobile / narrow viewport backdrop: keeps text zone cleanly light & transitions dark wave behind lower visual stage */}
      <svg
        viewBox="0 0 430 900"
        preserveAspectRatio="none"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="absolute inset-0 h-full w-full md:hidden"
      >
        <defs>
          <linearGradient id="m-wave-dark" x1="215" y1="320" x2="430" y2="760" gradientUnits="userSpaceOnUse">
            <stop stopColor="#262869" />
            <stop offset="0.55" stopColor="#141638" />
            <stop offset="1" stopColor="#0D0F24" />
          </linearGradient>
        </defs>
        <path
          d="M0 370 C120 340, 290 385, 430 330 L430 780 L0 780 Z"
          fill="url(#m-wave-dark)"
          opacity="0.95"
        />
        <path
          d="M0 645 C140 605, 290 635, 430 595 L430 900 L0 900 Z"
          fill="#E5E4FF"
          className="dark:fill-[#191919]"
        />
        <path
          d="M0 735 C140 705, 300 725, 430 700 L430 900 L0 900 Z"
          fill="#FFFFFF"
          className="dark:fill-[#191919]"
        />
      </svg>

      {/* Desktop sweeping wave composition matching reference proportions */}
      <svg
        viewBox="0 0 1440 760"
        preserveAspectRatio="none"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="absolute inset-0 hidden h-full w-full md:block"
      >
        <defs>
          <linearGradient id="wave-back-dark" x1="660" y1="0" x2="1440" y2="560" gradientUnits="userSpaceOnUse">
            <stop stopColor="#282A6E" />
            <stop offset="0.45" stopColor="#141638" />
            <stop offset="1" stopColor="#0C0E22" />
          </linearGradient>
          <linearGradient id="wave-mid-violet" x1="800" y1="80" x2="1320" y2="620" gradientUnits="userSpaceOnUse">
            <stop stopColor="#6D63FF" stopOpacity="0.68" />
            <stop offset="0.5" stopColor="#3B3A94" stopOpacity="0.82" />
            <stop offset="1" stopColor="#1A1B48" stopOpacity="0.95" />
          </linearGradient>
          <radialGradient id="wave-glow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(1080 270) rotate(20) scale(430 250)">
            <stop stopColor="#8A7BFF" stopOpacity="0.5" />
            <stop offset="0.55" stopColor="#4F46E5" stopOpacity="0.22" />
            <stop offset="1" stopColor="#1E1B4B" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Left soft luminous highlight */}
        <ellipse cx="180" cy="230" rx="360" ry="270" fill="#FFFFFF" fillOpacity="0.72" className="dark:opacity-5" />

        {/* Deep sweeping obsidian/indigo wave entering safely past top nav */}
        <path
          d="M735 0 C675 155, 795 275, 650 415 C505 555, 200 540, 0 650 L0 760 L1440 760 L1440 0 Z"
          fill="url(#wave-back-dark)"
          opacity="0.95"
        />

        {/* Secondary translucent violet/cobalt wave ribbon */}
        <path
          d="M1440 115 C1235 165, 1140 310, 925 352 C695 395, 560 492, 380 558 C195 626, 75 685, 0 725 L0 760 L1440 760 Z"
          fill="url(#wave-mid-violet)"
          opacity="0.72"
        />

        {/* Luminous bottom sweeping light lavender ribbon */}
        <path
          d="M0 570 C210 475, 420 455, 650 470 C890 485, 1150 405, 1440 305 L1440 760 L0 760 Z"
          fill="#E5E4FF"
          fillOpacity="0.92"
          className="dark:fill-[#191919] dark:fill-opacity-95"
        />

        {/* Clean transition into page surface */}
        <path
          d="M0 680 C340 620, 740 650, 1440 600 L1440 760 L0 760 Z"
          fill="#FFFFFF"
          fillOpacity="0.97"
          className="dark:fill-[#191919] dark:fill-opacity-100"
        />

        {/* Ambient glow over right illustration stage */}
        <ellipse cx="1080" cy="270" rx="430" ry="250" fill="url(#wave-glow)" />
      </svg>

      {/* Subtle dot textures on left & right margins */}
      <div className="dot-texture absolute top-24 left-5 h-28 w-24 opacity-60" />
      <div className="dot-texture absolute right-8 bottom-32 h-24 w-24 opacity-50" />

      {/* Translucent floating ambient blur shapes (bottom-left & bottom-right) */}
      <div className="absolute bottom-24 -left-6 h-18 w-24 -rotate-18 rounded-2xl border border-white/40 bg-indigo-400/25 blur-[1px] backdrop-blur-xs" />
      <div className="absolute -right-5 bottom-20 h-24 w-22 rotate-16 rounded-2xl border border-indigo-200/30 bg-indigo-500/30 blur-[1px] backdrop-blur-xs" />
    </div>
  );
}
