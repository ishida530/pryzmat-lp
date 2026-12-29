import type { Metadata } from "next";
import Link from "next/link";
import { Phone } from "lucide-react";
import { SellForm } from "@/components/forms/SellForm";
import { Testimonials } from "@/components/sections/Testimonials";
import { COMPANY } from "@/lib/constants";
import { createMetadata } from "@/lib/seo";

export const metadata: Metadata = createMetadata(
  "Sprzedaj dom, mieszkanie lub działkę — Barczewo i Olsztyn",
  "Chcesz sprzedać nieruchomość w Barczewie, Olsztynie lub okolicy? Zobacz, jak wygląda współpraca, jakie dokumenty przygotować i jak ustalamy prowizję.",
  "/sprzedaj"
);

// Tylko fakty z COMPANY/SERVICES i ustaleń z właścicielem. Bez „wyceny” (czynność rzeczoznawcy),
// bez obietnic ceny i terminu. Prowizja: podstawa, VAT, kto płaci i kiedy — do
// potwierdzenia przez właściciela; do tego czasu mówimy tylko, że klient pozna to przed podpisaniem umowy.
const steps = [
  { title: "Rozmowa", text: "Pytamy o nieruchomość, Twój termin i oczekiwania. Mówimy, jakie dokumenty będą potrzebne. Zasady współpracy zapisujemy w umowie pośrednictwa." },
  { title: "Cena ofertowa", text: "Porównujemy podobne oferty z okolicy i proponujemy cenę, od której warto zacząć. Decyzja należy do Ciebie." },
  { title: "Ogłoszenie i prezentacje", text: "Przygotowujemy i publikujemy ofertę, rozmawiamy z zainteresowanymi i pokazujemy im nieruchomość." },
  { title: "Umowa i notariusz", text: "Pomagamy ustalić warunki, skompletować dokumenty i przejść przez umowę przedwstępną aż do aktu notarialnego." },
];

const documents = [
  {
    title: "Dom lub mieszkanie",
    items: [
      "numer księgi wieczystej",
      "dokument nabycia, np. akt notarialny, postanowienie o nabyciu spadku albo akt poświadczenia dziedziczenia",
      "przy spadku lub darowiźnie: zaświadczenie z urzędu skarbowego, jeśli jest wymagane",
      "świadectwo charakterystyki energetycznej (są wyjątki, np. dla zabytków)",
      "przy mieszkaniu: zaświadczenie o braku zaległości, a przy spółdzielczym prawie także zaświadczenie o tym prawie",
    ],
  },
  {
    title: "Działka",
    items: [
      "numer księgi wieczystej i numer działki",
      "dokument nabycia, np. akt notarialny, postanowienie o nabyciu spadku albo akt poświadczenia dziedziczenia",
      "przy spadku lub darowiźnie: zaświadczenie z urzędu skarbowego, jeśli jest wymagane",
      "wypis z rejestru gruntów",
      "zaświadczenie, czy działkę obejmuje uproszczony plan urządzenia lasu",
      "informacja o planie miejscowym albo decyzja o warunkach zabudowy, jeśli została wydana",
    ],
  },
];

// Widoczne na stronie i jako FAQPage.
const faq = [
  {
    q: "Jak ustalacie prowizję?",
    a: "Stawkę ustalamy indywidualnie. Pełną kwotę z podatkiem oraz to, kto i kiedy płaci, poznasz przed podpisaniem umowy z biurem.",
  },
  {
    q: "Nie mam wszystkich dokumentów. Czy mogę zadzwonić?",
    a: "Tak. Na pierwszą rozmowę wystarczy adres albo numer działki. Powiemy, czego brakuje i gdzie to uzyskać.",
  },
  {
    q: "Dom jest po spadku. Od czego zacząć?",
    a: "Zadzwoń, nawet jeśli sprawy spadkowe nie są zakończone. Do sprzedaży potrzebne będzie postanowienie sądu o nabyciu spadku albo akt poświadczenia dziedziczenia od notariusza. Jeśli spadkobierców jest kilku, powiedz nam o tym na początku.",
  },
  {
    q: "Czy mogę sprzedać nieruchomość z kredytem hipotecznym?",
    a: "Zwykle tak. Bank wydaje zaświadczenie o kwocie do spłaty, a sposób rozliczenia zapisuje się w umowie u notariusza. Po spłacie bank wydaje dokument potrzebny do wykreślenia hipoteki. Powiedz nam o kredycie na początku rozmowy.",
  },
  {
    q: "Czy pomożecie sprzedać ziemię rolną?",
    a: "Tak. Przy gruntach rolnych przepisy mogą ograniczać, kto może je kupić. Podaj powierzchnię i numer działki, a powiemy, co trzeba sprawdzić przed sprzedażą.",
  },
  {
    q: "Czy ustalicie, ile warta jest moja nieruchomość?",
    a: "Pomożemy ustalić cenę ofertową na podstawie podobnych ofert z okolicy. Nie jest to operat szacunkowy, który sporządza rzeczoznawca majątkowy.",
  },
  {
    q: "Gdzie działacie?",
    a: "W Barczewie, Olsztynie i powiecie olsztyńskim.",
  },
];

const jsonLd = [
  {
    "@context": "https://schema.org",
    "@type": "Service",
    serviceType: "Pośrednictwo w sprzedaży nieruchomości",
    name: `Sprzedaż nieruchomości — ${COMPANY.name}`,
    url: `${COMPANY.website}/sprzedaj`,
    areaServed: COMPANY.areaServed,
    provider: {
      "@type": "RealEstateAgent",
      name: COMPANY.name,
      url: COMPANY.website,
      telephone: COMPANY.phone,
    },
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map(({ q, a }) => ({
      "@type": "Question",
      name: q,
      acceptedAnswer: { "@type": "Answer", text: a },
    })),
  },
];

export default function SprzedajPage() {
  return (
    <div className="bg-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <section className="bg-brand-dark-navy">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-20 grid lg:grid-cols-[1fr_440px] gap-8 lg:gap-16 items-start">
          <div>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white leading-tight">
              Sprzedaj z nami dom, mieszkanie lub działkę
            </h1>
            <p className="text-gray-300 text-lg mt-5 max-w-xl leading-relaxed">
              Działamy w Barczewie, Olsztynie i okolicy. Przygotujemy ofertę, pokażemy nieruchomość zainteresowanym
              i pomożemy z dokumentami aż do notariusza.
            </p>
            <a
              href={`tel:${COMPANY.phone}`}
              className="inline-flex items-center gap-3 text-white text-2xl font-extrabold mt-5 lg:mt-8 hover:underline"
            >
              <Phone className="w-6 h-6" aria-hidden="true" />
              {COMPANY.phoneDisplay}
            </a>
            <p className="text-gray-400 text-sm mt-2">
              Jesteśmy pod telefonem 7 dni w tygodniu.
              <br />
              {COMPANY.hours.weekdays}, {COMPANY.hours.saturday}, {COMPANY.hours.sunday}
            </p>
          </div>
          <div id="formularz" className="bg-white rounded-2xl p-6 sm:p-8 scroll-mt-24">
            <SellForm />
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <h2 className="text-3xl font-extrabold text-brand-navy">Jak wygląda sprzedaż z nami</h2>
        <ol className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8 mt-10">
          {steps.map(({ title, text }, i) => (
            <li key={title} className="border-t-2 border-brand-navy pt-5">
              <h3 className="font-bold text-brand-navy text-lg">{i + 1}. {title}</h3>
              <p className="text-gray-600 mt-2 leading-relaxed">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <h2 className="text-3xl font-extrabold text-brand-navy">Jakie dokumenty się przydadzą</h2>
          <p className="text-gray-600 mt-3 max-w-2xl">
            Nie musisz mieć ich wszystkich przed pierwszą rozmową. Pomożemy zebrać brakujące.
          </p>
          <div className="grid md:grid-cols-2 gap-10 mt-8">
            {documents.map(({ title, items }) => (
              <div key={title}>
                <h3 className="font-bold text-brand-navy text-lg">{title}</h3>
                <ul className="list-disc pl-5 mt-3 space-y-2 text-gray-700">
                  {items.map((item) => <li key={item}>{item}</li>)}
                </ul>
              </div>
            ))}
          </div>
          <p className="text-gray-700 mt-10">
            Masz działkę?{" "}
            <Link href="/dzialki/sprawdz" className="text-brand-blue font-semibold underline">
              Sprawdź, co mówią o niej rejestry i plany gminy
            </Link>
            .
          </p>
        </div>
      </section>

      <Testimonials />

      <section className="bg-gray-50">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <h2 className="text-3xl font-extrabold text-brand-navy">Pytania sprzedających</h2>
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
          <a
            href="#formularz"
            className="inline-block bg-brand-red hover:bg-red-700 text-white font-bold px-8 py-4 rounded-lg mt-10 transition-colors"
          >
            Poproś o telefon
          </a>
        </div>
      </section>
    </div>
  );
}
