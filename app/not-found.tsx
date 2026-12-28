import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Phone } from "lucide-react";
import { COMPANY } from "@/lib/constants";

// Własna strona 404 (raport SEO T7): jeden tytuł i tylko `noindex`
// (wcześniej domyślna strona Next miała dwa <title> i sprzeczne meta robots).
export const metadata: Metadata = {
  title: { absolute: `Nie znaleziono strony | ${COMPANY.shortName}` },
  description: "Ta strona nie istnieje lub oferta została już zakończona.",
  robots: { index: false, follow: true },
};

const links = [
  { href: "/oferty", label: "Aktualne oferty", hint: "Mieszkania, domy i działki" },
  { href: "/dzialki", label: "Działki", hint: "Barczewo, Olsztyn i okolice" },
  { href: "/dzialki/sprawdz", label: "Paszport działki", hint: "Sprawdź działkę przed zakupem" },
  { href: "/poradnik", label: "Poradnik", hint: "Kupno i sprzedaż krok po kroku" },
  { href: "/kontakt", label: "Kontakt", hint: "Napisz lub zadzwoń do biura" },
];

export default function NotFound() {
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="relative overflow-hidden py-14 lg:py-20 bg-brand-dark-navy">
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "radial-gradient(ellipse 60% 80% at 80% 50%, rgba(46,110,197,0.22) 0%, transparent 70%)",
          }}
        />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-brand-red text-xs font-bold tracking-widest uppercase mb-3">
            BŁĄD 404
          </p>
          <h1 className="text-3xl lg:text-4xl font-extrabold text-white mb-3">
            Nie znaleźliśmy <span className="text-blue-300">tej strony</span>
          </h1>
          <p className="text-gray-300 text-base max-w-xl">
            Adres mógł się zmienić, a oferta mogła zostać już sprzedana lub wynajęta.
            Zobacz aktualne oferty albo skontaktuj się z biurem.
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {links.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                className="group flex items-center justify-between gap-4 h-full bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow p-6"
              >
                <span>
                  <span className="block font-extrabold text-brand-navy">{link.label}</span>
                  <span className="block text-sm text-gray-500 mt-1">{link.hint}</span>
                </span>
                <ArrowRight className="w-5 h-5 text-brand-blue shrink-0 transition-transform group-hover:translate-x-1" />
              </Link>
            </li>
          ))}
        </ul>

        <div className="mt-12 text-center">
          <a
            href={`tel:${COMPANY.phone}`}
            className="inline-flex items-center gap-2 bg-brand-navy text-white px-8 py-3 rounded-lg font-semibold hover:bg-blue-900 transition-colors"
          >
            <Phone className="w-4 h-4" />
            Zadzwoń: {COMPANY.phoneDisplay}
          </a>
        </div>
      </div>
    </div>
  );
}
