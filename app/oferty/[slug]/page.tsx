import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { createMetadata } from "@/lib/seo";
import Image from "next/image";
import Link from "next/link";
import {
  MapPin,
  Home,
  DoorOpen,
  Droplet,
  CheckCircle2,
  ArrowLeft,
  Phone,
  Mail,
  MessageSquare,
  Layers,
} from "lucide-react";
import { COMPANY } from "@/lib/constants";
import { getAllListings, getListingBySlug, getSimilarListings, type Listing } from "@/lib/db";
import { asariImageUrl } from "@/lib/asari";
import { photoLabel } from "@/lib/photo-kinds";
import { plotParams } from "@/lib/plot-params";
import { PlotParams } from "@/components/sections/PlotParams";
import { offerAreas, offerMetaDescription, showPriceM2 } from "@/lib/offer-seo";
import { getAllPosts } from "@/lib/blog";
import { ImageGallery } from "@/components/sections/ImageGallery";
import { ListingMap } from "@/components/sections/ListingMap";
import { AgentCard } from "@/components/sections/AgentCard";
import { OfferDescription } from "@/components/sections/OfferDescription";
import { ShareOffer } from "@/components/sections/ShareOffer";
import { canShare, offerShareText } from "@/lib/share";

// ISR: strona z cache, odświeżana od razu po /api/sync (revalidateTag "listings"), awaryjnie co 6 h
// (= LISTINGS_REVALIDATE w lib/db.ts).
export const revalidate = 21600;

// Aktualne oferty generowane przy buildzie; nowe (dynamicParams) renderują się przy pierwszym wejściu.
export async function generateStaticParams() {
  try {
    const offers = await getAllListings();
    return offers.filter((o) => o.status !== "Closed").map((o) => ({ slug: o.slug }));
  } catch {
    return [];
  }
}

interface OfferDetailPageProps {
  params: { slug: string };
}

export async function generateMetadata({ params }: OfferDetailPageProps): Promise<Metadata> {
  const offer = await getListingBySlug(params.slug);
  // Brak oferty → strona 404 z noindex. Uwaga: przy ISR na żądanie (dynamicParams) Next 14 zwraca
  // ją z kodem HTTP 200; prawdziwe 404 wymagałoby dynamicParams = false, a wtedy nowe oferty
  // z ASARI nie miałyby stron do następnego builda.
  if (!offer) notFound();
  // Stary adres z samym numerem (/oferty/{id}) → 308 na adres ze slugiem (raport SEO T13).
  if (offer.slug && params.slug !== offer.slug) permanentRedirect(`/oferty/${offer.slug}`);
  const metadata = createMetadata(
    offer.title,
    // Unikalny opis 140–155 znaków: typ, miejscowość, metraż budynku/działki, cena, cecha (T5).
    // Liczony przy odczycie, więc obejmuje też stare rekordy. Ten sam tekst trafia do og:description.
    offerMetaDescription(offer),
    // Kanoniczny adres ze sluga oferty — stare linki z samym numerem ASARI nie dublują treści.
    `/oferty/${offer.slug}`,
    offer.imageUrl
  );
  // Oferta zdjęta z ASARI: strona zostaje dla starych linków, ale znika z wyników Google.
  return offer.status === "Cancelled"
    ? { ...metadata, robots: { index: false, follow: true } }
    : metadata;
}

function roomsLabel(n: number) {
  if (n === 1) return "pokój";
  return n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? "pokoje" : "pokoi";
}

function formatPrice(price: number) {
  return new Intl.NumberFormat("pl-PL", {
    style: "currency",
    currency: "PLN",
    maximumFractionDigits: 0,
  }).format(price);
}

const AVAILABILITY: Record<string, string> = {
  Active: "https://schema.org/InStock",
  Pending: "https://schema.org/LimitedAvailability",
  Closed: "https://schema.org/SoldOut",
  Cancelled: "https://schema.org/Discontinued",
};

// Typ schema.org dla przedmiotu oferty. Accommodation (Apartment/House/Room) ma floorSize i numberOfRooms;
// działka, lokal i magazyn to ogólne Place z powierzchnią w additionalProperty.
const ITEM_TYPE: Record<string, string> = {
  Mieszkanie: "Apartment",
  Dom: "House",
  Pokój: "Room",
};

// Okruszek z typem: działki mają własną stronę /dzialki, reszta wraca do /oferty (T9).
const TYPE_CRUMB: Record<string, { name: string; href: string }> = {
  Działka: { name: "Działki", href: "/dzialki" },
};

// unitCode MTK = metr kwadratowy (UN/CEFACT).
const AREA_UNIT = { unitCode: "MTK", unitText: "m²" };
const areaValue = (m2: number) => ({ "@type": "QuantitativeValue", value: m2, ...AREA_UNIT });
const areaProperty = (name: string, m2: number) => ({ "@type": "PropertyValue", name, value: m2, ...AREA_UNIT });

function listingSchema(offer: Listing) {
  const url = `${COMPANY.website}/oferty/${offer.slug}`;
  const { building, lot } = offerAreas(offer);
  const itemType = ITEM_TYPE[offer.type] ?? "Place";
  const isAccommodation = itemType !== "Place";
  // Do 10 zdjęć (G2), bez wizualizacji i planów — w danych dla Google nie ma gdzie ich podpisać.
  const photos = offer.allPhotoIds.filter((id) => !photoLabel(id));
  const images = photos.length
    ? photos.slice(0, 10).map(asariImageUrl)
    : offer.imageUrl
    ? [offer.imageUrl]
    : [];
  const additionalProperty = [
    ...(lot ? [areaProperty("Powierzchnia działki", lot)] : []),
    ...(building && !isAccommodation
      ? [areaProperty("Powierzchnia", building)]
      : []),
  ];
  const typeCrumb = TYPE_CRUMB[offer.type];
  const crumbs = [
    { name: "Strona główna", item: COMPANY.website },
    { name: "Oferty", item: `${COMPANY.website}/oferty` },
    ...(typeCrumb ? [{ name: typeCrumb.name, item: `${COMPANY.website}${typeCrumb.href}` }] : []),
    { name: offer.title, item: url },
  ];
  return [
    {
      "@context": "https://schema.org",
      "@type": "RealEstateListing",
      name: offer.title,
      description: offer.description?.slice(0, 500),
      url,
      ...(images.length && { image: images }),
      // Tylko prawdziwa data: pierwsze pojawienie się oferty w bazie (first_seen_at). Starsze oferty jej nie mają.
      ...(offer.firstSeenAt && { datePosted: offer.firstSeenAt }),
      contentLocation: {
        "@type": itemType,
        address: {
          "@type": "PostalAddress",
          addressLocality: offer.location,
          addressRegion: COMPANY.address.region,
          addressCountry: COMPANY.address.country,
        },
        ...(offer.geoLat &&
          offer.geoLng && {
            geo: { "@type": "GeoCoordinates", latitude: offer.geoLat, longitude: offer.geoLng },
          }),
        ...(isAccommodation && building && { floorSize: areaValue(building) }),
        ...(isAccommodation && offer.rooms && { numberOfRooms: offer.rooms }),
        ...(additionalProperty.length && { additionalProperty }),
      },
      offers: {
        "@type": "Offer",
        url,
        businessFunction:
          offer.purpose === "sprzedaz"
            ? "https://purl.org/goodrelations/v1#Sell"
            : "https://purl.org/goodrelations/v1#LeaseOut",
        ...(offer.price > 0 && { price: offer.price, priceCurrency: "PLN" }),
        availability: AVAILABILITY[offer.status] ?? AVAILABILITY.Active,
        // Odwołanie do biura z JSON-LD strony głównej (app/page.tsx, @id #biuro) — jeden podmiot w grafie.
        seller: {
          "@type": "RealEstateAgent",
          "@id": `${COMPANY.website}/#biuro`,
          name: COMPANY.name,
          url: COMPANY.website,
          telephone: COMPANY.phone,
        },
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, ...c })),
    },
  ];
}

// Linki „Przed zakupem sprawdź” na ofertach działek (T9). Artykuły z poradnika o działkach — jeśli
// pliki MDX są niedostępne w funkcji (ISR), zostaje link do całego poradnika.
function plotChecklistArticles(): { href: string; title: string }[] {
  try {
    return getAllPosts()
      .filter((p) => p.frontmatter.pillar === "dzialki")
      .slice(0, 2)
      .map((p) => ({ href: `/poradnik/${p.frontmatter.slug}`, title: p.frontmatter.title }));
  } catch {
    return [];
  }
}

function PlotChecklist() {
  const articles = plotChecklistArticles();
  const links = [
    {
      href: "/dzialki/sprawdz",
      title: "Sprawdź działkę po numerze",
      text: "Zarys i powierzchnia z rejestru GUGiK oraz status planu gminy.",
    },
    {
      href: "/dzialki",
      title: "Działki pod Olsztynem — co sprawdzić",
      text: "Warunki zabudowy, dojazd i media przed zakupem.",
    },
    ...(articles.length
      ? articles.map((a) => ({ href: a.href, title: a.title, text: "Artykuł w poradniku." }))
      : [{ href: "/poradnik", title: "Poradnik", text: "Artykuły o zakupie i sprzedaży nieruchomości." }]),
  ];
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8 mb-8">
      <h2 className="text-xl font-bold text-brand-navy mb-4">Przed zakupem sprawdź</h2>
      <ul className="space-y-3">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="font-semibold text-brand-blue hover:underline">
              {l.title}
            </Link>
            <p className="text-sm text-gray-600">{l.text}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

async function ListingDetailContent({ offer }: { offer: Listing }) {
  const similarOffers = await getSimilarListings(offer, 3);
  const plot = offer.plot ? plotParams({ ...offer.plot, headerAdvertisement: offer.title }) : [];
  const typeCrumb = TYPE_CRUMB[offer.type];

  return (
    <>
      {/* Breadcrumb */}
      <div className="bg-white border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center gap-2 text-sm">
            <Link href="/oferty" className="text-brand-blue hover:underline">
              Oferty
            </Link>
            <span className="text-gray-500" aria-hidden="true">/</span>
            {typeCrumb && (
              <>
                <Link href={typeCrumb.href} className="text-brand-blue hover:underline">
                  {typeCrumb.name}
                </Link>
                <span className="text-gray-500" aria-hidden="true">/</span>
              </>
            )}
            <span className="text-gray-600 truncate">{offer.title}</span>
          </div>
        </div>
      </div>

      {/* Status banner for sold/reserved */}
      {offer.status === "Closed" && (
        <div className="bg-gray-700 text-white text-center py-2 text-sm font-bold tracking-wide">
          Ta nieruchomość została sprzedana
        </div>
      )}
      {offer.status === "Cancelled" && (
        <div className="bg-gray-700 text-white text-center py-2 text-sm font-bold tracking-wide">
          Ta oferta jest nieaktualna.{" "}
          <Link href="/oferty" className="underline">
            Zobacz aktualne oferty
          </Link>
        </div>
      )}
      {offer.status === "Pending" && (
        <div className="bg-amber-600 text-white text-center py-2 text-sm font-bold tracking-wide">
          Ta nieruchomość jest zarezerwowana
        </div>
      )}

      {/* Main content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

          {/* Left column */}
          <div className="lg:col-span-2">

            {/* Gallery */}
            <ImageGallery photoIds={offer.allPhotoIds} alt={`${offer.type}, ${offer.location}`} />

            {/* Title, price, metrics, description */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8 mb-8">
              <div className="flex items-start justify-between mb-4">
                {/* min-w-0 + break-words: długie tytuły z ASARI nie wypychają plakietki poza ekran telefonu */}
                <div className="min-w-0">
                  <h1 className="text-3xl font-extrabold text-brand-navy mb-3 break-words">
                    {offer.title}
                  </h1>
                  <div className="flex items-center gap-2 text-gray-600 mb-1">
                    <MapPin className="w-5 h-5 text-brand-blue" />
                    <span className="text-lg">{offer.location}</span>
                  </div>
                  {offer.listingId && (
                    <p className="text-xs text-gray-400 mt-1">Nr oferty: {offer.listingId}</p>
                  )}
                </div>
                <span
                  className={`inline-block text-sm font-bold px-4 py-2 rounded-full shrink-0 ml-4 ${
                    offer.status === "Closed" || offer.status === "Cancelled"
                      ? "bg-gray-200 text-gray-600"
                      : offer.status === "Pending"
                      ? "bg-amber-100 text-amber-700"
                      : offer.purpose === "sprzedaz"
                      ? "bg-brand-red/10 text-brand-red"
                      : "bg-brand-blue/10 text-brand-blue"
                  }`}
                >
                  {offer.status === "Closed"
                    ? "Sprzedana"
                    : offer.status === "Cancelled"
                    ? "Nieaktualna"
                    : offer.status === "Pending"
                    ? "Zarezerwowana"
                    : offer.purpose === "sprzedaz"
                    ? "Na sprzedaż"
                    : "Na wynajem"}
                </span>
              </div>

              {/* Price */}
              <div className="bg-gradient-to-r from-brand-navy/5 to-brand-blue/5 rounded-xl p-6 mb-4 border border-brand-navy/10">
                <p className="text-gray-600 text-sm font-medium mb-2">
                  {offer.purpose === "sprzedaz" ? "Cena" : "Czynsz miesięczny"}
                </p>
                <p className="text-4xl font-extrabold text-brand-navy">
                  {offer.price > 0 ? (
                    <>
                      {formatPrice(offer.price)}
                      {offer.purpose === "wynajem" && (
                        <span className="text-lg font-semibold text-gray-600">/mies.</span>
                      )}
                    </>
                  ) : (
                    <span className="text-2xl text-gray-500">Cena do negocjacji</span>
                  )}
                </p>
                {offer.priceM2 && showPriceM2(offer) && (
                  <p className="text-sm text-gray-500 mt-1">
                    {formatPrice(offer.priceM2)} / m²
                  </p>
                )}
              </div>

              {canShare(offer.status) ? (
                <ShareOffer slug={offer.slug} title={offer.title} text={offerShareText(offer)} />
              ) : (
                <div className="mb-8" />
              )}

              {/* Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8 pb-8 border-b border-gray-100">
                <div className="text-center">
                  <div className="bg-brand-navy/10 rounded-lg p-3 mb-2 flex items-center justify-center h-12">
                    <Home className="w-5 h-5 text-brand-navy" />
                  </div>
                  <p className="text-2xl font-bold text-brand-navy">{offer.area}</p>
                  <p className="text-xs text-gray-500 mt-1">{offer.unit}</p>
                </div>

                {offer.rooms && (
                  <div className="text-center">
                    <div className="bg-brand-blue/10 rounded-lg p-3 mb-2 flex items-center justify-center h-12">
                      <DoorOpen className="w-5 h-5 text-brand-blue" />
                    </div>
                    <p className="text-2xl font-bold text-brand-blue">{offer.rooms}</p>
                    <p className="text-xs text-gray-500 mt-1">{roomsLabel(offer.rooms)}</p>
                  </div>
                )}

                {offer.bathrooms && (
                  <div className="text-center">
                    <div className="bg-brand-blue/10 rounded-lg p-3 mb-2 flex items-center justify-center h-12">
                      <Droplet className="w-5 h-5 text-brand-blue" />
                    </div>
                    <p className="text-2xl font-bold text-brand-blue">{offer.bathrooms}</p>
                    <p className="text-xs text-gray-500 mt-1">
                      {offer.bathrooms === 1 ? "łazienka" : "łazienki"}
                    </p>
                  </div>
                )}

                {offer.floor != null && offer.totalFloors != null ? (
                  <div className="text-center">
                    <div className="bg-brand-navy/10 rounded-lg p-3 mb-2 flex items-center justify-center h-12">
                      <Layers className="w-5 h-5 text-brand-navy" />
                    </div>
                    <p className="text-xl font-bold text-brand-navy">
                      {offer.floor}/{offer.totalFloors}
                    </p>
                    <p className="text-xs text-gray-500 mt-1">piętro</p>
                  </div>
                ) : (
                  <div className="text-center">
                    <div className="bg-brand-navy/10 rounded-lg p-3 mb-2 flex items-center justify-center h-12">
                      <span className="text-lg font-bold text-brand-navy">
                        {offer.type.charAt(0)}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-brand-navy">{offer.type}</p>
                    <p className="text-xs text-gray-500 mt-1">nieruchomość</p>
                  </div>
                )}
              </div>

              {/* Description */}
              {offer.description && (
                <div>
                  <h2 className="text-xl font-bold text-brand-navy mb-3">Opis</h2>
                  <OfferDescription text={offer.description} />
                </div>
              )}
            </div>

            <PlotParams
              params={plot}
              contactHref={`/kontakt?oferta=${encodeURIComponent(offer.title)}&id=${offer.id}`}
            />

            {/* Features */}
            {offer.features && offer.features.length > 0 && (
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8 mb-8">
                <h2 className="text-xl font-bold text-brand-navy mb-6">
                  Cechy nieruchomości
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {offer.features.map((feature, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg hover:bg-brand-blue/5 transition-colors"
                    >
                      <CheckCircle2 className="w-5 h-5 text-brand-blue flex-shrink-0" />
                      <span className="text-gray-700 font-medium">{feature}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Map */}
            {offer.geoLat && offer.geoLng && (
              <ListingMap lat={offer.geoLat} lng={offer.geoLng} title={offer.title} />
            )}

            {offer.type === "Działka" && <PlotChecklist />}

            {/* Nested listings (investments) */}
            {offer.nestedListings && offer.nestedListings.length > 0 && (
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8 mb-8">
                <h2 className="text-xl font-bold text-brand-navy mb-4">
                  Lokale w tej inwestycji ({offer.nestedListings.length})
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {offer.nestedListings.map((nested) => (
                    <Link
                      key={nested.id}
                      href={`/oferty/${nested.id}`}
                      className="flex items-center justify-between p-3 bg-gray-50 hover:bg-brand-blue/5 rounded-lg transition-colors group"
                    >
                      <span className="text-sm font-medium text-brand-navy group-hover:text-brand-blue transition-colors">
                        Lokal nr {nested.listingId || nested.id}
                      </span>
                      <span className="text-brand-blue text-xs font-semibold">
                        Zobacz →
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right column */}
          <div className="lg:col-span-1">
            <div className="sticky top-24 space-y-0">
              {/* Contact CTA */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8">
                <h2 className="text-xl font-bold text-brand-navy mb-2">Zainteresowany?</h2>
                <p className="text-gray-600 text-sm mb-6">
                  Skontaktuj się z nami, aby uzyskać więcej informacji o tej nieruchomości.
                </p>

                <div className="space-y-3 mb-8">
                  <a
                    href={`tel:${COMPANY.phone}`}
                    className="w-full flex items-center justify-center gap-2 bg-brand-navy text-white px-6 py-3 rounded-lg font-semibold hover:bg-blue-900 transition-colors"
                  >
                    <Phone className="w-5 h-5" />
                    Zadzwoń
                  </a>
                  <a
                    href={`mailto:${COMPANY.email}?subject=Zapytanie%20o%20ofertę:%20${encodeURIComponent(offer.title)}`}
                    className="w-full flex items-center justify-center gap-2 bg-brand-blue text-white px-6 py-3 rounded-lg font-semibold hover:bg-blue-700 transition-colors"
                  >
                    <Mail className="w-5 h-5" />
                    Email
                  </a>
                  <Link
                    href={`/kontakt?oferta=${encodeURIComponent(offer.title)}&id=${offer.id}`}
                    className="w-full flex items-center justify-center gap-2 bg-gray-100 text-brand-navy px-6 py-3 rounded-lg font-semibold hover:bg-gray-200 transition-colors"
                  >
                    <MessageSquare className="w-5 h-5" />
                    Formularz
                  </Link>
                </div>

                <div className="bg-gray-50 rounded-lg p-4 border border-gray-100">
                  <p className="text-xs text-gray-500 mb-2">
                    📍 {COMPANY.name.toUpperCase()}
                  </p>
                  <p className="text-sm font-semibold text-gray-900 mb-1">
                    {COMPANY.address.street}
                  </p>
                  <p className="text-xs text-gray-600 mb-3">
                    {COMPANY.address.postalCode} {COMPANY.address.city}
                  </p>
                  <div className="space-y-1">
                    <p className="text-xs text-gray-600">
                      <span className="font-semibold">Tel:</span> {COMPANY.phoneDisplay}
                    </p>
                    <p className="text-xs text-gray-600">
                      <span className="font-semibold">Email:</span> {COMPANY.email}
                    </p>
                  </div>
                </div>
              </div>

              {/* Agent card */}
              {offer.agent && <AgentCard agent={offer.agent} />}
            </div>
          </div>
        </div>

        {/* Similar offers */}
        {similarOffers.length > 0 && (
          <div className="mt-16">
            <h2 className="text-2xl font-bold text-brand-navy mb-8">Podobne oferty</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {similarOffers.map((s) => (
                <Link
                  key={s.id}
                  href={`/oferty/${s.slug}`}
                  className="bg-white rounded-xl border border-gray-100 shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-200 overflow-hidden group"
                >
                  <div className="h-40 bg-gradient-to-br from-brand-navy/10 to-brand-blue/10 flex items-center justify-center relative overflow-hidden">
                    {s.thumbnailUrl ? (
                      <>
                        <Image
                          src={s.thumbnailUrl}
                          alt={s.title}
                          fill
                          className="object-cover group-hover:scale-110 transition-transform duration-300"
                          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        />
                        <div className="absolute inset-0 bg-gradient-to-br from-brand-navy/15 via-transparent to-brand-navy/10 pointer-events-none" />
                      </>
                    ) : (
                      <Home className="w-10 h-10 text-brand-navy/30" />
                    )}
                    <span className="absolute top-3 left-3 bg-brand-navy text-white text-[11px] font-bold px-2.5 py-1 rounded-full z-10">
                      {s.type}
                    </span>
                  </div>
                  <div className="p-4">
                    <h3 className="font-bold text-brand-navy text-sm leading-snug mb-2 group-hover:text-brand-blue transition-colors">
                      {s.title}
                    </h3>
                    <div className="flex items-center gap-1 text-gray-400 text-xs mb-3">
                      <MapPin className="w-3 h-3" />
                      {s.location}
                    </div>
                    <div className="flex items-center justify-between">
                      <p className="text-base font-extrabold text-brand-navy">
                        {s.price > 0 ? formatPrice(s.price) : "Do negocjacji"}
                      </p>
                      <span className="text-xs text-gray-500">
                        {s.area} {s.unit}
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Back */}
        <div className="mt-12 text-center">
          <Link
            href="/oferty"
            className="inline-flex items-center gap-2 text-brand-blue hover:underline font-semibold"
          >
            <ArrowLeft className="w-4 h-4" />
            Wróć do wszystkich ofert
          </Link>
        </div>
      </div>
    </>
  );
}

// notFound() przed renderem treści — brakująca oferta zwraca prawdziwe 404, a nie stronę z kodem 200.
export default async function OfferDetailPage({ params }: OfferDetailPageProps) {
  const offer = await getListingBySlug(params.slug);
  if (!offer) notFound();
  if (offer.slug && params.slug !== offer.slug) permanentRedirect(`/oferty/${offer.slug}`);

  return (
    <div className="min-h-screen bg-gray-50">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(listingSchema(offer)).replace(/</g, "\\u003c"),
        }}
      />
      <ListingDetailContent offer={offer} />
    </div>
  );
}
