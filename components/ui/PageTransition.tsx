"use client";
import { usePathname } from "next/navigation";
import { useRef, type ReactNode } from "react";

/**
 * Łagodne pojawienie się treści przy przejściu między stronami.
 *
 * Tylko przy nawigacji w przeglądarce: pierwszy render (HTML z serwera) jest bez animacji,
 * bo `opacity: 0` na całej stronie opóźniało LCP o czas animacji (raport SEO T3).
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const initialPath = useRef(pathname);
  const navigated = useRef(false);
  if (pathname !== initialPath.current) navigated.current = true;

  return (
    <div key={pathname} className={navigated.current ? "animate-fade-in" : undefined}>
      {children}
    </div>
  );
}
