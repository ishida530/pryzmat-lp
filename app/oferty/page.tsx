import { Suspense } from "react";
import type { Metadata } from "next";
import { createMetadata } from "@/lib/seo";
import { OffersClient } from "@/components/sections/OffersClient";
import { OffersSkeleton } from "@/components/sections/OffersSkeleton";
import { getAllListings, type Listing } from "@/lib/db";
import { COMPANY } from "@/lib/constants";
import { offersSummaryLabel } from "@/lib/offer-seo";

// 6 h = LISTINGS_REVALIDATE (lib/db.ts); nowe oferty pojawiają się od razu po /api/sync (revalidateTag "listings").
export const revalidate = 21600;

const TITLE = "Oferty nieruchomości Barczewo i Olsztyn";
const FALLBACK_DESCRIPTION =
  "Aktualne oferty sprzedaży i wynajmu nieruchomości w Barczewie, Olsztynie i powiecie olsztyńskim. Mieszkania, domy, działki.";

const isCurrent = (o: Listing) => o.status === "Active" || o.status === "Pending";

// Opis z aktualnej liczby i typów ofert (G1), np. „Aktualnie 8 działek i 1 dom: …”. Odświeżany razem
// z ofertami (tag "listings"). Gdy baza nie odpowiada — dotychczasowy opis ogólny.
export async function generateMetadata(): Promise<Metadata> {
  const current = await getAllListings()
    .then((all) => all.filter(isCurrent))
    .catch(() => []);
  if (current.length === 0) return createMetadata(TITLE, FALLBACK_DESCRIPTION, "/oferty");
  const purposes = new Set(current.map((o) => o.purpose));
  const what =
    purposes.size > 1 ? "na sprzedaż i wynajem" : purposes.has("wynajem") ? "na wynajem" : "na sprzedaż";
  const description =
    `Aktualnie ${offersSummaryLabel(current)} ${what} w Barczewie, Olsztynie i okolicach. ` +
    `Zdjęcia, ceny i lokalizacje. Biuro nieruchomości PRYZMAT, Barczewo.`;
  return createMetadata(TITLE, description, "/oferty");
}

// JSON-LD ItemList aktualnych ofert (G1) — kolejność jak w bazie (najnowsze pierwsze).
function itemListSchema(offers: Listing[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Aktualne oferty nieruchomości",
    numberOfItems: offers.length,
    itemListElement: offers.map((o, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: `${COMPANY.website}/oferty/${o.slug}`,
      name: o.title,
    })),
  };
}

async function OffersServerList() {
  try {
    const offers = await getAllListings();
    const current = offers.filter(isCurrent);
    return (
      <>
        {current.length > 0 && (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify(itemListSchema(current)).replace(/</g, "\\u003c"),
            }}
          />
        )}
        <OffersClient offers={offers} />
      </>
    );
  } catch (error) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center">
        <p className="text-lg font-semibold text-brand-navy">
          Oferty są obecnie niedostępne. Spróbuj ponownie za chwilę.
        </p>
      </div>
    );
  }
}

export default function OfertyPage() {
  return (
    <div className="min-h-screen bg-gray-50">

      {/* Page header */}
      {/* Bez zdjęcia: nakładka i tak kryła 90% obrazu z Unsplash, a był on elementem LCP
          (raport SEO T8). Granatowe tło + gradient wyglądają tak samo. */}
      <div className="relative overflow-hidden py-14 lg:py-20 bg-brand-navy">
        <div className="absolute inset-0 bg-brand-dark-navy/90" />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "radial-gradient(ellipse 60% 80% at 80% 50%, rgba(46,110,197,0.18) 0%, transparent 70%)",
          }}
        />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-brand-red text-xs font-bold tracking-widest uppercase mb-3">
            OFERTY
          </p>
          <h1 className="text-3xl lg:text-4xl font-extrabold text-white">
            Aktualne oferty nieruchomości{" "}
            <span className="text-blue-300">Barczewo i Olsztyn</span>
          </h1>
          <p className="text-gray-300 mt-3 text-base">
            Barczewo · Olsztyn · powiat olsztyński
          </p>
        </div>
      </div>

      <Suspense fallback={<OffersSkeleton />}>
        <OffersServerList />
      </Suspense>

    </div>
  );
}
