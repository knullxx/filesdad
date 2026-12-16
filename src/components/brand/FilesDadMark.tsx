export function FilesDadMark({ className = "h-8 w-8" }: { readonly className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-lg bg-[#11121e] text-xs font-extrabold tracking-tight text-white shadow-xs dark:border dark:border-indigo-400/35 dark:bg-[#1e2138] ${className}`}
    >
      FD
    </span>
  );
}
