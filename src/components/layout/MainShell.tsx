"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

export function MainShell({ children }: { readonly children: ReactNode }) {
  const pathname = usePathname();
  const isHome = pathname === "/";

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className={
        isHome
          ? "w-full flex-1 focus:outline-none"
          : "mx-auto w-full max-w-7xl flex-1 px-4 py-8 focus:outline-none sm:px-6 sm:py-10"
      }
    >
      {children}
    </main>
  );
}
