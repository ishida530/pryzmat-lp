import type { Metadata } from "next";
import { Hero } from "@/components/sections/Hero";
import { TrustBar } from "@/components/sections/TrustBar";
import { Services } from "@/components/sections/Services";
import { Stats } from "@/components/sections/Stats";
import { NajemCTA } from "@/components/sections/NajemCTA";
import { AnimateIn } from "@/components/ui/AnimateIn";
import { About } from "@/components/sections/About";
import { Testimonials } from "@/components/sections/Testimonials";
import { Contact } from "@/components/sections/Contact";
import { COMPANY } from "@/lib/constants";

export const metadata: Metadata = {
  // Na stronie głównej obie nazwy: firma (PRYZMAT) i marka/domena (Marzdom) — ludzie szukają po obu.
  title: { absolute: `Biuro Nieruchomości PRYZMAT Barczewo i Olsztyn | ${COMPANY.shortName}` },
  description: `Biuro nieruchomości PRYZMAT — sprzedaż, wynajem i zarządzanie w Barczewie i Olsztynie. ${COMPANY.yearsActive} lat doświadczenia, prowizja ${COMPANY.commission}, bezpłatna konsultacja.`,
  alternates: { canonical: COMPANY.website },
  openGraph: {
    // PNG z app/opengraph-image.tsx — Facebook i Messenger nie pokazują SVG.
    images: [{ url: `${COMPANY.website}/opengraph-image`, width: 1200, height: 630, alt: "Biuro Nieruchomości PRYZMAT — Barczewo, Olsztyn" }],
  },
};

const localBusinessSchema = {
  "@context": "https://schema.org",
  "@type": ["LocalBusiness", "RealEstateAgent"],
  "@id": `${COMPANY.website}/#biuro`,
  name: COMPANY.name,
  alternateName: [COMPANY.shortName, "marzdom.pl", "PRYZMAT Nieruchomości"],
  foundingDate: String(COMPANY.foundingYear),
  description: `Rodzinne biuro nieruchomości z ${COMPANY.yearsActive}-letnim doświadczeniem w Barczewie i Olsztynie. Sprzedaż, wynajem i zarządzanie nieruchomościami.`,
  image: `${COMPANY.website}/images/siedziba-pryzmat-barczewko.webp`,
  logo: `${COMPANY.website}/logo.png`,
  address: {
    "@type": "PostalAddress",
    streetAddress: COMPANY.address.street,
    addressLocality: COMPANY.address.city,
    postalCode: COMPANY.address.postalCode,
    addressRegion: COMPANY.address.region,
    addressCountry: COMPANY.address.country,
  },
  geo: {
    "@type": "GeoCoordinates",
    latitude: COMPANY.address.geoLat,
    longitude: COMPANY.address.geoLng,
  },
  telephone: COMPANY.phone,
  email: COMPANY.email,
  url: COMPANY.website,
  sameAs: [COMPANY.social.facebook],
  areaServed: [
    { "@type": "City", name: "Barczewo" },
    { "@type": "City", name: "Olsztyn" },
    { "@type": "AdministrativeArea", name: "powiat olsztyński" },
  ],
  priceRange: COMPANY.commission,
  openingHoursSpecification: [
    {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
      opens: "09:00",
      closes: "20:00",
    },
    {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: "Saturday",
      opens: "10:00",
      closes: "15:00",
    },
    {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: "Sunday",
      opens: "09:00",
      closes: "16:00",
    },
  ],
};

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(localBusinessSchema),
        }}
      />
      <Hero />
      <TrustBar />
      <Services />
      <Stats />
      <AnimateIn animation="fade-in" threshold={0.08}>
        <NajemCTA />
      </AnimateIn>
      <About />
      <Testimonials />
      <Contact />
    </>
  );
}
