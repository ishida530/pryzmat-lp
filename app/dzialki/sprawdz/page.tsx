import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { createMetadata } from "@/lib/seo";
import { COMPANY } from "@/lib/constants";
import { ParcelCheckForm } from "@/components/forms/ParcelCheckForm";

export const metadata: Metadata = createMetadata(
  "Sprawdź swoją działkę — paszport działki Barczewo i okolice",
  "Wpisz miejscowość i numer działki. Od razu zobaczysz zarys i powierzchnię z rejestru GUGiK oraz status planu gminy. Właścicielom pośrednik przygotuje bezpłatny paszport działki z orientacyjnym przedziałem ceny.",
  "/dzialki/sprawdz"
);

const steps = [
  { title: "Od razu", text: "Zarys i powierzchnia działki z rejestru GUGiK, status planu ogólnego gminy i informacja o planie miejscowym." },
  { title: "Po rozmowie", text: "Pośrednik dopyta o dojazd, media i dokumenty. To ok. 10 minut przez telefon." },
  { title: "Paszport działki", text: "Dla właścicieli: co wynika z planów gminy, co podnosi wartość działki i orientacyjny przedział ceny. Bezpłatnie i bez zobowiązań." },
];

export default function SprawdzDzialkePage() {
  return (
    <div className="bg-gray-50">
      <section className="bg-brand-dark-navy">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <Link href="/dzialki" className="inline-flex items-center gap-1.5 text-gray-300 text-sm hover:text-white">
            <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Działki
          </Link>
          <h1 className="text-3xl lg:text-5xl font-extrabold text-white mt-4 max-w-3xl leading-tight">
            Sprawdź swoją działkę
          </h1>
          <p className="text-gray-300 text-lg mt-4 max-w-2xl">
            Plan ogólny gminy Barczewo obowiązuje od 27 maja 2026. Zmienia zasady wydawania warunków zabudowy.
            Sprawdź, co to znaczy dla Twojej działki.
          </p>
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14 grid lg:grid-cols-[1fr_280px] gap-10">
        <ParcelCheckForm />

        <aside className="space-y-6">
          <ol className="space-y-5">
            {steps.map(({ title, text }, i) => (
              <li key={title} className="flex gap-3">
                <span className="w-7 h-7 rounded-full bg-brand-navy text-white text-sm font-bold flex items-center justify-center shrink-0" aria-hidden="true">
                  {i + 1}
                </span>
                <div>
                  <p className="font-bold text-brand-navy">{title}</p>
                  <p className="text-gray-600 text-sm mt-0.5">{text}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="border-t border-gray-200 pt-5 text-sm text-gray-600">
            <p>Wolisz zadzwonić?</p>
            <a href={`tel:${COMPANY.phone}`} className="font-bold text-brand-navy text-lg hover:text-brand-blue">
              {COMPANY.phoneDisplay}
            </a>
            <p className="text-xs text-gray-500 mt-1">{COMPANY.hours.weekdays}</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
