import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, MapPin } from "lucide-react";
import { createMetadata } from "@/lib/seo";
import { getAllListings } from "@/lib/db";
import { COMPANY } from "@/lib/constants";

// 6 h = LISTINGS_REVALIDATE (lib/db.ts); nowe oferty pojawiają się od razu po /api/sync (revalidateTag "listings").
export const revalidate = 21600;

export const metadata: Metadata = createMetadata(
  "Działki pod Olsztynem — Barczewo i okolice",
  "Działki na sprzedaż w gminie Barczewo i okolicach Olsztyna. Sprawdź, co musisz wiedzieć o warunkach zabudowy, dojeździe i mediach przed zakupem.",
  "/dzialki"
);

// Stan prawny na 28.12.2026: ustawa o planowaniu i zagospodarowaniu przestrzennym
// (Dz.U. 2026 poz. 538 i 781). Przy zmianie przepisów popraw też content/blog.
const checks = [
  {
    title: "Plan miejscowy albo warunki zabudowy",
    text: "To one mówią, co wolno zbudować. Sprawdź dokument, a nie tylko słowo „budowlana” w ogłoszeniu.",
  },
  {
    title: "Data warunków zabudowy",
    text: "Decyzja prawomocna przed 2026 rokiem nie ma terminu ważności. Nowe co do zasady wygasają po 5 latach.",
  },
  {
    title: "Plan ogólny gminy",
    text: "Nowe warunki zabudowy na dom można dostać co do zasady tylko w obszarze uzupełnienia zabudowy.",
  },
  {
    title: "Dojazd",
    text: "Działka musi mieć dostęp do drogi publicznej, bezpośrednio albo przez drogę wewnętrzną lub służebność.",
  },
  {
    title: "Prąd, woda i ścieki",
    text: "Poproś o warunki przyłączenia. Odległość od sieci potrafi mocno zmienić koszt budowy.",
  },
  {
    title: "Las, klasa gruntu i kształt",
    text: "Mogą ograniczyć miejsce pod dom albo wymagać dodatkowych zgód. Porównaj wymiary z mapą.",
  },
];

// FAQ — widoczne na stronie i jako FAQPage (Google, asystenci AI). Odpowiedzi tylko z faktów
// już na tej stronie (lista `checks`, stan prawny grudzień 2026) i z COMPANY. Bez nowych twierdzeń.
const faq = [
  {
    q: "Jak sprawdzić, czy na działce można zbudować dom?",
    a: "Rozstrzyga plan miejscowy, a jeśli go nie ma, decyzja o warunkach zabudowy. Słowo „budowlana” w ogłoszeniu to za mało. Sprawdź też plan ogólny gminy: nowe warunki zabudowy na dom można dostać co do zasady tylko w obszarze uzupełnienia zabudowy.",
  },
  {
    q: "Czy warunki zabudowy mają termin ważności?",
    a: "Decyzja, która stała się prawomocna przed 2026 rokiem, nie ma terminu ważności. Nowe decyzje co do zasady wygasają po 5 latach.",
  },
  {
    q: "Co jeszcze sprawdzić przed zakupem działki?",
    a: "Dostęp do drogi publicznej (bezpośrednio albo przez drogę wewnętrzną lub służebność), warunki przyłączenia prądu, wody i kanalizacji, a także las, klasę gruntu i kształt działki, bo mogą ograniczyć miejsce pod dom.",
  },
  {
    q: "Gdzie sprzedajecie działki?",
    a: `W gminie Barczewo i okolicach Olsztyna. Działamy w Barczewie, Olsztynie i powiecie olsztyńskim od ${COMPANY.foundingYear} roku.`,
  },
  {
    q: "Mam działkę. Jak zacząć jej sprzedaż?",
    a: `Wpisz miejscowość i numer działki w formularzu „Sprawdź swoją działkę” (marzdom.pl/dzialki/sprawdz) albo zadzwoń: ${COMPANY.phoneDisplay}. Od razu pokażemy dane z rejestru GUGiK, a po krótkiej rozmowie bezpłatnie przygotujemy paszport działki: co wynika z planów gminy i orientacyjny przedział ceny (to nie jest operat szacunkowy). Prowizję ustalamy indywidualnie, zwykle to 3%.`,
  },
];

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faq.map(({ q, a }) => ({
    "@type": "Question",
    name: q,
    acceptedAnswer: { "@type": "Answer", text: a },
  })),
};

const formatNumber = (value: number) => value.toLocaleString("pl-PL");

async function LotList() {
  const offers = await getAllListings().catch((error: unknown) => {
    console.error("[dzialki] Nie udało się pobrać ofert:", error);
    return null;
  });

  if (!offers) {
    return <p className="text-gray-600">Oferty są chwilowo niedostępne. Zadzwoń: {COMPANY.phoneDisplay}.</p>;
  }

  const lots = offers.filter(
    (offer) => offer.type === "Działka" && offer.purpose === "sprzedaz" && offer.status === "Active"
  );

  if (lots.length === 0) {
    return <p className="text-gray-600">Nie mamy teraz działek na sprzedaż. Napisz, czego szukasz, a odezwiemy się.</p>;
  }

  return (
    <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
      {lots.map((lot) => (
        <li key={lot.id}>
          <Link
            href={`/oferty/${lot.slug}`}
            className="block h-full bg-white rounded-xl border border-gray-200 overflow-hidden hover:border-brand-blue transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-blue"
          >
            <div className="relative h-48 bg-brand-light-blue">
              {lot.imageUrl && (
                <Image
                  src={lot.imageUrl}
                  alt={lot.title}
                  fill
                  className="object-cover"
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                />
              )}
            </div>
            <div className="p-5">
              <h3 className="font-bold text-brand-navy leading-snug mb-2">{lot.title}</h3>
              <p className="flex items-center gap-1.5 text-sm text-gray-600 mb-4">
                <MapPin className="w-4 h-4" aria-hidden="true" />
                {lot.location}, {formatNumber(lot.area)} m²
              </p>
              <p className="text-xl font-extrabold text-brand-navy">
                {lot.price > 0 ? `${formatNumber(lot.price)} zł` : "Cena do negocjacji"}
              </p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function DzialkiPage() {
  return (
    <div className="bg-white">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />
      <section className="bg-brand-dark-navy">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
          <h1 className="text-4xl lg:text-5xl font-extrabold text-white max-w-3xl leading-tight">
            Działki pod Olsztynem. Sprawdź, co można zbudować, zanim kupisz.
          </h1>
          <p className="text-gray-300 text-lg mt-5 max-w-2xl">
            Sprzedajemy działki w gminie Barczewo i okolicach. Pomagamy też właścicielom ustalić, co wolno na ich gruncie.
          </p>
          <div className="flex flex-wrap gap-4 mt-8">
            <a href="#oferty" className="bg-brand-red hover:bg-red-700 text-white font-semibold px-6 py-3 rounded-lg transition-colors">
              Zobacz działki
            </a>
            <Link
              href="/dzialki/sprawdz"
              className="border border-white/50 hover:bg-white/10 text-white font-semibold px-6 py-3 rounded-lg transition-colors"
            >
              Sprawdź moją działkę
            </Link>
          </div>
        </div>
      </section>

      <section id="oferty" className="bg-gray-50 scroll-mt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <h2 className="text-3xl font-extrabold text-brand-navy mb-8">Działki na sprzedaż</h2>
          <Suspense fallback={<p className="text-gray-600">Ładujemy oferty…</p>}>
            <LotList />
          </Suspense>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <h2 className="text-3xl font-extrabold text-brand-navy max-w-2xl">Co sprawdzić przed zakupem działki</h2>
        <dl className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-8 mt-10">
          {checks.map(({ title, text }) => (
            <div key={title} className="border-t border-gray-200 pt-5">
              <dt className="font-bold text-brand-navy text-lg">{title}</dt>
              <dd className="text-gray-600 mt-2 leading-relaxed">{text}</dd>
            </div>
          ))}
        </dl>
        <p className="text-sm text-gray-500 mt-10 max-w-2xl">
          Stan prawny: grudzień 2026. To informacja ogólna, a nie porada prawna. Wiążącą odpowiedź daje urząd gminy.
        </p>
        <Link
          href="/poradnik/czy-mozna-budowac-dzialka-gmina-barczewo"
          className="inline-flex items-center gap-2 text-brand-blue font-semibold mt-6 hover:underline"
        >
          Czy na działce w gminie Barczewo można budować?
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Link>
      </section>

      <section className="bg-gray-50">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <h2 className="text-3xl font-extrabold text-brand-navy">Najczęstsze pytania o działki</h2>
          <div className="mt-8 divide-y divide-gray-200 border-y border-gray-200">
            {faq.map(({ q, a }) => (
              <details key={q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-bold text-brand-navy text-lg">
                  {q}
                  <span className="text-brand-blue transition-transform group-open:rotate-45" aria-hidden="true">+</span>
                </summary>
                <p className="text-gray-600 mt-3 leading-relaxed">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-brand-light-blue">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <h2 className="text-3xl font-extrabold text-brand-navy">Masz działkę i myślisz o sprzedaży?</h2>
          <p className="text-gray-600 text-lg mt-4 max-w-2xl">
            Wpisz miejscowość i numer działki. Od razu zobaczysz dane z rejestru, a po krótkiej rozmowie przygotujemy bezpłatny paszport działki: co wynika z planów gminy i orientacyjny przedział ceny.
          </p>
          <div className="flex flex-wrap items-center gap-6 mt-8">
            <Link
              href="/dzialki/sprawdz"
              className="bg-brand-navy hover:bg-brand-dark-navy text-white font-semibold px-6 py-3 rounded-lg transition-colors"
            >
              Sprawdź swoją działkę
            </Link>
            <a href={`tel:${COMPANY.phone}`} className="text-brand-navy font-semibold hover:underline">
              {COMPANY.phoneDisplay}
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
