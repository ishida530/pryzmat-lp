import { unstable_cache } from "next/cache";
import { sql, sqlCached } from "./neon";
import type { Offer } from "@/components/sections/OffersClient";
import { asariImageUrl, asariThumbnailUrl, coverPhotoId } from "./photo-kinds";
import { cleanListingText, replaceOldDomains } from "./listing-text";
import { normalizeOfferTitle, toW3CDate } from "./offer-seo";

// Czas życia cache ofert (s). Świeżość zapewnia revalidateTag("listings") z /api/sync — ten TTL
// to tylko siatka bezpieczeństwa, gdyby sync nie odświeżył cache. Synchronizacja jest raz na dobę
// (vercel.json, 4:00), więc 30 min oznaczało ~48 zbędnych odczytów Neona na dobę na stronę;
// 6 h to 4 odczyty i wciąż ten sam dzień, gdyby revalidateTag zawiódł (raport SEO T17).
// Ta sama wartość musi być w `export const revalidate` stron ofert (Next nie przyjmuje tam importu).
export const LISTINGS_REVALIDATE = 21600;

// ─── Typ wiersza z bazy ──────────────────────────────────────────────────────
// Kolumny `numeric` przychodzą z Neona jako string — stąd Number() w toOffer.

interface DbListing {
  id: number;
  slug: string;
  status: string;
  listing_id: string | null;
  type: string;
  purpose: string;
  title: string;
  description: string;
  location: string;
  price: number;
  price_m2: number | null;
  area: number;
  unit: string;
  rooms: number | null;
  bathrooms: number | null;
  floor: number | null;
  total_floors: number | null;
  image_url: string | null;
  thumbnail_url: string | null;
  all_photo_ids: number[];
  geo_lat: number | null;
  geo_lng: number | null;
  features: string[];
  agent: Offer["agent"] | null;
  nested_listings: Offer["nestedListings"] | null;
  plot: Offer["plot"] | null;
  // Format z ASARI (zwykle „RRRR-MM-DD gg:mm:ss”) — data ostatniej zmiany oferty w CRM.
  asari_last_updated: string | null;
  // Pierwsze pojawienie się oferty w bazie; NULL dla ofert sprzed dodania kolumny (db/schema.sql).
  // Po unstable_cache Date przychodzi jako string (JSON), stąd unknown.
  first_seen_at: unknown;
}

/** Oferta z bazy + daty do SEO (mapa ofert, JSON-LD). Daty tylko prawdziwe, bez czasu builda. */
export type Listing = Offer & {
  /** RRRR-MM-DD ostatniej zmiany w ASARI (lastmod w sitemap-oferty.xml). */
  updatedAt?: string;
  /** RRRR-MM-DD pierwszego pojawienia się oferty na stronie (datePosted w JSON-LD). */
  firstSeenAt?: string;
};

function toOffer(row: DbListing): Listing {
  // Wizualizacja nie może udawać zdjęcia działki na karcie i w podglądzie linku.
  const cover = coverPhotoId(row.all_photo_ids ?? []);
  return {
    id:             row.id,
    slug:           row.slug,
    status:         row.status,
    listingId:      row.listing_id    ?? undefined,
    type:           row.type,
    purpose:        row.purpose as "sprzedaz" | "wynajem",
    // Czyszczone przy odczycie, żeby objąć też stare rekordy, których sync nie aktualizuje (T6).
    // Tytuły WERSALIKAMI → zdaniowe (K3), z zachowaniem nazwy miejscowości i „ul. …”.
    title:          normalizeOfferTitle(replaceOldDomains(row.title ?? ""), row.location),
    description:    cleanListingText(row.description),
    location:       row.location,
    price:          Number(row.price),
    priceM2:        row.price_m2      != null ? Number(row.price_m2) : undefined,
    area:           Number(row.area),
    unit:           row.unit,
    rooms:          row.rooms         ?? undefined,
    bathrooms:      row.bathrooms     ?? undefined,
    floor:          row.floor         ?? undefined,
    totalFloors:    row.total_floors  ?? undefined,
    imageUrl:       cover ? asariImageUrl(cover) : row.image_url ?? undefined,
    thumbnailUrl:   cover ? asariThumbnailUrl(cover) : row.thumbnail_url ?? undefined,
    allPhotoIds:    row.all_photo_ids ?? [],
    geoLat:         row.geo_lat       != null ? Number(row.geo_lat) : undefined,
    geoLng:         row.geo_lng       != null ? Number(row.geo_lng) : undefined,
    features:       row.features?.length > 0 ? row.features : undefined,
    agent:          row.agent         ?? undefined,
    nestedListings: row.nested_listings ?? undefined,
    plot:           row.plot          ?? undefined,
    updatedAt:      toW3CDate(row.asari_last_updated),
    firstSeenAt:    toW3CDate(row.first_seen_at),
  };
}

// ─── Zapytania do Neon (owinięte w unstable_cache) ───────────────────────────
//
// Tag "listings" — /api/sync wywołuje revalidateTag("listings") po każdej
// zmianie danych. Strony natychmiast dostają odświeżone dane bez czekania
// na revalidate: N. TTL (LISTINGS_REVALIDATE) to tylko siatka bezpieczeństwa.

async function query<T>(label: string, run: () => Promise<unknown>): Promise<T> {
  try {
    return (await run()) as T;
  } catch (err) {
    throw new Error(`[db] ${label}: ${err instanceof Error ? err.message : String(err)}`);
  }
}

const _queryAllListings = unstable_cache(
  async (): Promise<DbListing[]> =>
    query("getAllListings", () => sqlCached`
      select * from listings
      where status in ('Active', 'Pending', 'Closed')
      order by id desc
    `),
  ["db-all-listings"],
  { revalidate: LISTINGS_REVALIDATE, tags: ["listings"] }
);

const _queryListing = unstable_cache(
  async (id: number): Promise<DbListing | null> => {
    const rows = await query<DbListing[]>(`getListing ${id}`, () => sqlCached`
      select * from listings where id = ${id} limit 1
    `);
    return rows[0] ?? null;
  },
  ["db-listing"],
  { revalidate: LISTINGS_REVALIDATE, tags: ["listings"] }
);

const _queryListingBySlug = unstable_cache(
  async (slug: string): Promise<DbListing | null> => {
    const rows = await query<DbListing[]>(`getListingBySlug ${slug}`, () => sqlCached`
      select * from listings where slug = ${slug} limit 1
    `);
    return rows[0] ?? null;
  },
  ["db-listing-by-slug"],
  { revalidate: LISTINGS_REVALIDATE, tags: ["listings"] }
);

const _querySimilarListings = unstable_cache(
  async (excludeId: number, limit: number, type: string, purpose: string): Promise<DbListing[]> =>
    query("getSimilarListings", () => sqlCached`
      select * from listings
      where id <> ${excludeId}
        and status = 'Active'
        and purpose = ${purpose}
      order by (type = ${type}) desc, id desc
      limit ${limit}
    `),
  ["db-similar-listings-v2"],
  { revalidate: LISTINGS_REVALIDATE, tags: ["listings"] }
);

// ─── Publiczne API dla stron ─────────────────────────────────────────────────

export async function getAllListings(): Promise<Listing[]> {
  const rows = await _queryAllListings();
  return rows.map(toOffer);
}

export async function getListing(id: number): Promise<Listing | null> {
  const row = await _queryListing(id);
  return row ? toOffer(row) : null;
}

export async function getListingBySlug(slug: string): Promise<Listing | null> {
  const row = await _queryListingBySlug(slug);
  if (row) return toOffer(row);
  // Backward compat: old URLs used the numeric ASARI ID as slug
  const numericId = /^\d+$/.test(slug) ? Number(slug) : NaN;
  if (!isNaN(numericId)) return getListing(numericId);
  return null;
}

// Tylko aktywne oferty tego samego rodzaju transakcji, najpierw ten sam typ nieruchomości.
export async function getSimilarListings(
  offer: Pick<Offer, "id" | "type" | "purpose">,
  limit = 3
): Promise<Listing[]> {
  const rows = await _querySimilarListings(offer.id, limit, offer.type, offer.purpose);
  return rows.map(toOffer);
}

// Listę slugów dla generateStaticParams — lekkie zapytanie tylko o ID
export async function getAllListingIds(): Promise<number[]> {
  const rows = await query<{ id: number }[]>("getAllListingIds", () => sql`
    select id from listings
  `);
  return rows.map(r => r.id);
}
