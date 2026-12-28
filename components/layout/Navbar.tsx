"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Menu, X, Phone } from "lucide-react";
import { COMPANY } from "@/lib/constants";

const navLinks = [
  { href: "/oferty", label: "Oferty" },
  { href: "/dzialki", label: "Działki" },
  { href: "/#uslugi", label: "Usługi" },
  { href: "/zarzadzanie-najmem", label: "Zarządzanie najmem" },
  { href: "/poradnik", label: "Poradnik" },
  { href: "/o-nas", label: "O nas" },
  { href: "/kontakt", label: "Kontakt" },
];

/* Logo: lekka wersja WebP (420 px, ok. 24 KB zamiast 450 KB PNG). Bez `priority` — logo
   nie jest elementem LCP, a wysoki priorytet odbierał pasmo zdjęciu głównemu. */
function LogoMark() {
  return (
    <Image
      src="/logo.webp"
      alt="PRYZMAT biuro nieruchomości — logo"
      width={140}
      height={60}
      loading="eager"
    />
  );
}

export function Navbar() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <nav className="sticky top-0 z-50 bg-brand-navy shadow-lg">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 lg:h-20">

          {/* Logo */}
          <Link href="/" className="flex items-center gap-3 group shrink-0">
            {/* REPLACE LogoMark with next/image using /public/logo.png when available */}
            <LogoMark />
          </Link>

          {/* Desktop navigation */}
          <div className="hidden lg:flex items-center gap-4 xl:gap-7">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-gray-300 hover:text-white text-sm font-medium transition-colors duration-150 whitespace-nowrap"
              >
                {link.label}
              </Link>
            ))}
          </div>

          {/* Right side — phone + CTA + hamburger */}
          <div className="flex items-center gap-3 shrink-0">
            <a
              href={`tel:${COMPANY.phone}`}
              className="hidden md:flex items-center gap-2 text-gray-300 hover:text-white text-sm transition-colors"
            >
              <Phone className="w-4 h-4" aria-hidden="true" />
              <span className="font-medium">{COMPANY.phoneDisplay}</span>
            </a>

            <Link
              href="/kontakt?wycena=1"
              className="hidden sm:inline-flex items-center bg-brand-red text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-red-700 transition-colors whitespace-nowrap"
            >
              Bezpłatna konsultacja
            </Link>

            <button
              onClick={() => setIsOpen(!isOpen)}
              className="lg:hidden text-white p-1"
              aria-label={isOpen ? "Zamknij menu" : "Otwórz menu"}
              aria-expanded={isOpen}
              aria-controls="mobile-menu"
            >
              {isOpen ? (
                <X className="w-6 h-6" aria-hidden="true" />
              ) : (
                <Menu className="w-6 h-6" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile drawer */}
      {isOpen && (
        <div id="mobile-menu" role="navigation" aria-label="Menu mobilne" className="lg:hidden bg-brand-navy border-t border-blue-900/60">
          <div className="px-4 py-5 space-y-1">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setIsOpen(false)}
                className="block text-gray-300 hover:text-white py-2.5 text-base font-medium border-b border-blue-900/40 transition-colors"
              >
                {link.label}
              </Link>
            ))}
            <div className="pt-4 space-y-3">
              <a
                href={`tel:${COMPANY.phone}`}
                className="flex items-center gap-2 text-gray-300 hover:text-white text-base"
              >
                <Phone className="w-4 h-4" aria-hidden="true" />
                {COMPANY.phoneDisplay}
              </a>
              <Link
                href="/kontakt?wycena=1"
                onClick={() => setIsOpen(false)}
                className="block bg-brand-red text-white text-center px-4 py-3 rounded-lg font-bold hover:bg-red-700 transition-colors"
              >
                Bezpłatna konsultacja
              </Link>
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}
