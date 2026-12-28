import type { Metadata } from "next";
import { createMetadata } from "@/lib/seo";
import Image from "next/image";
import { BgImage } from "@/components/ui/BgImage";
import Link from "next/link";
import { Award, Users, MapPin, Phone } from "lucide-react";
import { COMPANY } from "@/lib/constants";

export const metadata: Metadata = createMetadata(
  "O nas — rodzinne biuro nieruchomości Barczewo i Olsztyn",
  `Poznaj biuro nieruchomości PRYZMAT w Barczewie. Rodzinna firma z ${COMPANY.yearsActive}-letnim doświadczeniem na rynku Olsztyna i Warmii.`,
  "/o-nas"
);

const aboutPageSchema = [
  {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    name: "O nas — Biuro Nieruchomości PRYZMAT Barczewo i Olsztyn",
    description: `Rodzinne biuro nieruchomości z ${COMPANY.yearsActive}-letnim doświadczeniem w Barczewie i Olsztynie. Sprzedaż, wynajem i zarządzanie nieruchomościami.`,
    url: `${COMPANY.website}/o-nas`,
    mainEntity: {
      "@type": "LocalBusiness",
      name: COMPANY.name,
      foundingDate: String(COMPANY.foundingYear),
      url: COMPANY.website,
    },
  },
  {
    "@context": "https://schema.org",
    "@type": "Person",
    name: "Jerzy",
    jobTitle: "Założyciel i agent nieruchomości",
    worksFor: {
      "@type": "Organization",
      name: COMPANY.name,
      url: COMPANY.website,
    },
    knowsAbout: [
      "nieruchomości Barczewo",
      "nieruchomości Olsztyn",
      "zarządzanie najmem",
      "wycena nieruchomości",
    ],
    areaServed: "Barczewo, Olsztyn, powiat olsztyński",
  },
];

const values = [
  {
    Icon: Award,
    title: "Profesjonalizm z ludzką twarzą",
    desc: "Każda transakcja jest dla nas ważna — niezależnie od wartości nieruchomości. Traktujemy klientów jak partnera, nie numer.",
  },
  {
    Icon: MapPin,
    title: "Głęboka znajomość lokalnego rynku",
    desc: "Znamy Barczewo, Olsztyn i okolice jak własną kieszeń. Wiemy, które lokalizacje rosną na wartości i gdzie warto inwestować.",
  },
  {
    Icon: Users,
    title: "Rodzinna atmosfera",
    desc: "Jesteśmy małą, zgraną ekipą. Każdy klient ma swój dedykowany kontakt — nie trafi na infolinię z konsultantem.",
  },
];


export default function ONasPage() {
  return (
    <div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(aboutPageSchema) }}
      />

      {/* Header */}
      <section className="relative overflow-hidden py-20 lg:py-28">
        <BgImage
          src="https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=1920&q=80"
          alt="Biuro Nieruchomości PRYZMAT — sprzedaż i wynajem nieruchomości"
          className="object-cover object-center"
          quality={50}
          priority
        />
        <div className="absolute inset-0 bg-brand-dark-navy/88" />
        <div className="absolute inset-0 bg-brand-dark-navy/90" />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "radial-gradient(ellipse 60% 80% at 80% 50%, rgba(46,110,197,0.18) 0%, transparent 70%)",
          }}
        />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-brand-red text-xs font-bold tracking-widest uppercase mb-4">
            O NAS
          </p>
          <h1 className="text-4xl lg:text-5xl font-extrabold text-white mb-4">
            Rodzinne biuro nieruchomości{" "}
            <span className="text-blue-300">Barczewo i Olsztyn</span>
          </h1>
          <p className="text-gray-300 text-lg max-w-xl">
            {COMPANY.yearsActive} lat obsługi klientów na terenie Barczewa,
            Olsztyna i całego powiatu olsztyńskiego.
          </p>
        </div>
      </section>

      {/* Story */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-14 items-center">

            <div className="aspect-[4/3] rounded-2xl overflow-hidden relative">
              <Image
                src="/images/pryzmat-miejsce.webp"
                alt="Biuro Nieruchomości PRYZMAT — siedziba w Barczewie"
                fill
                className="object-cover object-center"
                sizes="(max-width: 1024px) 100vw, 50vw"
              />
            </div>

            {/* Text */}
            <div className="space-y-6">
              <h2 className="text-3xl font-extrabold text-brand-navy">
                Nasza historia
              </h2>
              <p className="text-gray-600 leading-relaxed">
                Biuro Nieruchomości PRYZMAT powstało w Barczewie ponad{" "}
                <strong>{COMPANY.yearsActive} lat temu</strong> z prostego
                przekonania: lokalny rynek zasługuje na rzetelne, uczciwe i
                profesjonalne biuro nieruchomości, które dobrze zna okolicę.
              </p>
              <p className="text-gray-600 leading-relaxed">
                Od {COMPANY.foundingYear} roku obsłużyliśmy ponad 100 klientów — od
                pierwszych kupujących po doświadczonych inwestorów. Specjalizujemy
                się w rynku Barczewa, Olsztyna i powiatu olsztyńskiego. Znamy
                tutejsze ceny, trendy i specyfikę warmińskich miejscowości.
              </p>
              <p className="text-gray-600 leading-relaxed">
                Jako małe biuro możemy sobie pozwolić na coś, czego duże
                sieciówki nie oferują — <strong>osobiste podejście</strong>.
                Każdy klient dostaje bezpośredni kontakt do agenta, który
                poprowadzi go przez cały proces.
              </p>
              <div className="pt-2">
                <a
                  href={`tel:${COMPANY.phone}`}
                  className="inline-flex items-center gap-2 bg-brand-red text-white font-bold px-6 py-3 rounded-lg hover:bg-red-700 transition-colors"
                >
                  <Phone className="w-4 h-4" />
                  Zadzwoń i porozmawiajmy
                </a>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* Values */}
      <section className="py-20 bg-brand-light-blue">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <p className="section-label mb-3">NASZE WARTOŚCI</p>
            <h2 className="text-3xl font-extrabold text-brand-navy">
              Dlaczego klienci wybierają PRYZMAT
            </h2>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {values.map(({ Icon, title, desc }) => (
              <div
                key={title}
                className="bg-white rounded-xl p-7 border border-blue-100 shadow-sm"
              >
                <div className="w-12 h-12 bg-brand-navy/10 rounded-xl flex items-center justify-center mb-4">
                  <Icon className="w-6 h-6 text-brand-navy" />
                </div>
                <h3 className="font-bold text-brand-navy text-base mb-2">{title}</h3>
                <p className="text-gray-500 text-sm leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-brand-navy py-16">
        <div className="max-w-2xl mx-auto px-4 text-center">
          <h2 className="text-2xl font-extrabold text-white mb-4">
            Chcesz współpracować z PRYZMAT?
          </h2>
          <p className="text-gray-300 mb-8">
            Zadzwoń lub odwiedź nas w biurze w Barczewie — bezpłatnie
            porozmawiamy o Twoich potrzebach.
          </p>
          <Link
            href="/kontakt"
            className="inline-flex items-center gap-2 bg-brand-red text-white font-bold px-8 py-4 rounded-lg hover:bg-red-700 transition-colors"
          >
            Skontaktuj się z nami
          </Link>
        </div>
      </section>

    </div>
  );
}
