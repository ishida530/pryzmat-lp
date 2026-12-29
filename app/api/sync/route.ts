/**
 * POST /api/sync  — synchronizacja ASARI → Neon (Postgres)
 *
 * Wywoływany automatycznie przez Vercel Cron raz na dobę (vercel.json).
 * Pełne odświeżenie wszystkich ofert: POST /api/sync?full=1
 * Można też wywołać ręcznie: POST /api/sync z nagłówkiem
 *   Authorization: Bearer <CRON_SECRET>
 *
 * Algorytm smart-diff:
 *  1. Pobierz {id, lastUpdated} z ASARI (1 request)
 *  2. Porównaj z asari_last_updated w DB
 *  3. Pobierz z ASARI tylko nowe/zmienione oferty (batching 3 req / 3.5s)
 *  4. Upsert do Neon
 *  5. Nieaktywne (usunięte z ASARI) → status = 'Cancelled'
 *  6. revalidateTag("listings") → Next.js odświeża cache stron natychmiast
 */

import { NextResponse }   from "next/server";
import { revalidateTag }  from "next/cache";
import { sql }            from "@/lib/neon";
import { getListingIds, fetchListingForSync, mapToOffer } from "@/lib/asari";
import { notifyPostflyContentIntake } from "@/lib/postfly-client";
import { COMPANY } from "@/lib/constants";
import { sanitizeListingTitle, stripAddressNumbers } from "@/lib/social-style";

export const runtime    = "nodejs";
export const dynamic    = "force-dynamic";
export const maxDuration = 60; // sekund — wystarczy nawet przy 30 ofertach

const CRON_SECRET  = process.env.CRON_SECRET;
const BATCH_SIZE   = 3;
const BATCH_DELAY  = 3500;
const CACHE_HIT_MS = 150;
const MAX_SOCIAL_ANNOUNCEMENTS_PER_RUN = 3;

function isReserved(title: string | null, description: string | null): boolean {
  return /rezerwacj|zarezerwowan/i.test(`${title ?? ""} ${(description ?? "").slice(0, 300)}`);
}

// Ustrukturyzowane parametry z bazy (nie z luźnego opisu CRM) — model dostaje je wprost, a
// strażnik liczb w Postfly akceptuje tylko liczby obecne w danych, więc to one mogą trafić do posta.
function listingFacts(listing: { area: number | null; rooms: number | null; floor: number | null }): string {
  return [
    listing.area ? `Powierzchnia: ${String(listing.area).replace(".", ",")} m²` : null,
    listing.rooms ? `Pokoje: ${listing.rooms}` : null,
    listing.floor !== null && listing.floor !== undefined ? `Piętro: ${listing.floor === 0 ? "parter" : listing.floor}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

// Wiersz kandydata do ogłoszenia social — numeric (price, area) przychodzi z Neona jako string.
interface SocialCandidateRow {
  id: number;
  slug: string;
  title: string;
  description: string | null;
  image_url: string | null;
  price: string | null;
  location: string | null;
  type: string;
  parent_listing_id: number | null;
  area: string | null;
  rooms: number | null;
  floor: number | null;
}

const delay = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
const errMsg = (err: unknown) => (err instanceof Error ? err.message : String(err));

// ─── Auth ────────────────────────────────────────────────────────────────────

function isAuthorized(req: Request): boolean {
  if (!CRON_SECRET) return process.env.NODE_ENV !== "production"; // bez sekretu tylko lokalnie
  const auth = req.headers.get("authorization");
  return auth === `Bearer ${CRON_SECRET}`;
}

// ─── Handler ─────────────────────────────────────────────────────────────────

async function runSync(full = false) {
  const started = Date.now();

  // 1. Lista ID z ASARI
  const refs = await getListingIds();
  const asariIds = new Set(refs.map(r => r.id));

  // 2. Co mamy w DB?
  // `flat`: opis z dawnego importu, który gubił podział na linie — pobierz jeszcze raz (naprawia się samo).
  const existing = await sql`
    select id, asari_last_updated,
           (length(description) > 200 and position(chr(10) in description) = 0) as flat,
           (plot is null and type in ('Działka', 'Dom')) as no_plot
    from listings
  `.catch((err: unknown) => {
    throw new Error(`DB read error: ${errMsg(err)}`);
  });

  const dbMap = new Map<number, string>(
    existing.map(r => [r.id as number, r.asari_last_updated as string])
  );

  // `no_plot`: oferta sprzed dodania kolumny plot — też pobierz jeszcze raz.
  const refetchIds = new Set(existing.filter(r => r.flat || r.no_plot).map(r => r.id as number));

  // 3. Kategoryzacja
  const toFetch = refs.filter(r => {
    if (full || refetchIds.has(r.id)) return true;
    const cached = dbMap.get(r.id);
    return cached === undefined || cached !== r.lastUpdated;
  });
  const removedIds = Array.from(dbMap.keys()).filter(id => !asariIds.has(id));

  // 4. Pobierz zmienione/nowe z ASARI (batching — nie przekracza rate limit)
  type OfferRow = ReturnType<typeof mapToOffer>;
  const fetched: OfferRow[] = [];
  // Oferty-dzieci w ramach inwestycji (pole `parentListing` w surowym ASARI) — Offer/mapToOffer
  // go nie przenosi (niepotrzebne na stronie), więc zbieramy osobno, tylko do reguły "pomiń
  // dziecko inwestycji" przy zgłaszaniu nowych ofert do Postfly (krok 6b).
  const parentListingById = new Map<number, number | null>();

  for (let i = 0; i < toFetch.length; i += BATCH_SIZE) {
    const t0      = performance.now();
    const batch   = toFetch.slice(i, i + BATCH_SIZE);
    const settled = await Promise.allSettled(
      batch.map(r => fetchListingForSync(r.id, r.lastUpdated))
    );

    for (const r of settled) {
      if (r.status === "fulfilled") {
        fetched.push(mapToOffer(r.value));
        parentListingById.set(r.value.id, r.value.parentListing?.id ?? null);
      } else {
        console.error("[sync] listing fetch failed:", r.reason);
      }
    }

    const elapsed = performance.now() - t0;
    const hasMore = i + BATCH_SIZE < toFetch.length;
    if (hasMore && elapsed > CACHE_HIT_MS) {
      await delay(Math.max(0, BATCH_DELAY - elapsed));
    }
  }

  // 5. Upsert do Neon
  if (fetched.length > 0) {
    const rows = fetched.map(offer => {
      const ref = refs.find(r => r.id === offer.id);
      return {
        id:                 offer.id,
        asari_last_updated: ref?.lastUpdated ?? "",
        slug:               offer.slug,
        status:             offer.status,
        listing_id:         offer.listingId        ?? null,
        type:               offer.type,
        purpose:            offer.purpose,
        title:              offer.title,
        description:        offer.description,
        location:           offer.location,
        price:              offer.price,
        price_m2:           offer.priceM2          ?? null,
        area:               offer.area,
        unit:               offer.unit,
        rooms:              offer.rooms             ?? null,
        bathrooms:          offer.bathrooms         ?? null,
        floor:              offer.floor             ?? null,
        total_floors:       offer.totalFloors       ?? null,
        image_url:          offer.imageUrl          ?? null,
        thumbnail_url:      offer.thumbnailUrl      ?? null,
        all_photo_ids:      offer.allPhotoIds       ?? [],
        geo_lat:            offer.geoLat            ?? null,
        geo_lng:            offer.geoLng            ?? null,
        features:           offer.features          ?? [],
        agent:              offer.agent             ?? null,
        nested_listings:    offer.nestedListings    ?? null,
        plot:               offer.plot              ?? null,
        parent_listing_id:  parentListingById.get(offer.id) ?? null,
        synced_at:          new Date().toISOString(),
      };
    });

    // Jedno zapytanie dla całej paczki: JSON → wiersze typu `listings`.
    // UPDATE nadpisuje tylko kolumny obecne w `rows` — social_post_synced_at
    // zostaje nietknięte.
    const cols   = Object.keys(rows[0]);
    const insert = cols.join(", ");
    const update = cols.filter(c => c !== "id").map(c => `${c} = excluded.${c}`).join(", ");

    await sql.query(
      `insert into listings (${insert})
       select ${insert} from jsonb_populate_recordset(null::listings, $1::jsonb)
       on conflict (id) do update set ${update}`,
      [JSON.stringify(rows)]
    ).catch((err: unknown) => {
      throw new Error(`Upsert error: ${errMsg(err)}`);
    });
  }

  // 6. Nieaktywne oferty → Cancelled
  if (removedIds.length > 0) {
    await sql`
      update listings
      set status = 'Cancelled', synced_at = now()
      where id = any(${removedIds}::int[])
    `.catch((err: unknown) => {
      throw new Error(`Cancel error: ${errMsg(err)}`);
    });
  }

  // 6b. Zgłoś do Postfly NOWE oferty, które czekają na ogłoszenie social media. Oferty, które były
  // w bazie przed dodaniem first_seen_at (db/schema.sql), nie są ogłaszane — tylko przyszłe.
  //
  // Zapytanie NIEZALEŻNE od `toFetch`/`fetched` z kroku 4 celowo — dzięki temu obejmuje też
  // ofertę, której poprzednie zgłoszenie do Postfly się nie powiodło (sieć/5xx), NAWET jeśli jej
  // dane w ASARI się od tamtej pory nie zmieniły (a więc krok 4 by ją pominął jako "skipped").
  // social_post_synced_at ustawiane wyłącznie po sukcesie — więc "nowa" i "wcześniej nieudana"
  // trafiają do tego samego zapytania i tej samej pętli retry, bez osobnego rozróżniania.
  let socialCandidates: SocialCandidateRow[] = [];
  try {
    socialCandidates = (await sql`
      select id, slug, title, description, image_url, price, location, type, parent_listing_id, area, rooms, floor
      from listings
      where status = 'Active' and social_post_synced_at is null
        -- tylko oferty, które pojawiły się po wdrożeniu first_seen_at (stare: NULL — nie ogłaszamy)
        and first_seen_at is not null
    `) as SocialCandidateRow[];
  } catch (err) {
    console.error("[sync] Odczyt kandydatów do zgłoszenia social nie powiódł się:", errMsg(err));
  }

  let socialAnnounced = 0;
  let socialFailed = 0;

  for (const row of socialCandidates) {
    const listing = {
      ...row,
      price: row.price != null ? Number(row.price) : null,
      area:  row.area  != null ? Number(row.area)  : null,
    };
    if (listing.parent_listing_id) continue; // dziecko inwestycji — pomiń, post idzie tylko dla rodzica
    // Oferta w ASARI bywa "Active" z dopiskiem REZERWACJA w opisie — ogłaszanie jej jako nowej
    // byłoby nietrafne. Zostaje nieoznaczona, więc po zdjęciu rezerwacji pójdzie normalnie.
    if (isReserved(listing.title, listing.description)) continue;
    // Bezpiecznik: nigdy więcej niż kilka szkiców naraz (np. po imporcie całego katalogu) —
    // reszta pójdzie przy kolejnych syncach.
    if (socialAnnounced + socialFailed >= MAX_SOCIAL_ANNOUNCEMENTS_PER_RUN) break;

    const result = await notifyPostflyContentIntake({
      type: "listing",
      sourceRef: `asari-${listing.id}`,
      title: sanitizeListingTitle(listing.title),
      excerpt: [listingFacts(listing), stripAddressNumbers(listing.description ?? "")].filter(Boolean).join("\n\n"),
      url: `${COMPANY.website}/oferty/${listing.slug}`,
      imageUrl: listing.image_url ?? `${COMPANY.website}/opengraph-image`,
      price: listing.price ?? undefined,
      location: listing.location ?? undefined,
      category: listing.type,
    });

    if (result.ok) {
      socialAnnounced++;
      await sql`
        update listings set social_post_synced_at = now() where id = ${listing.id}
      `.catch((err: unknown) => {
        console.error(`[sync] Nie udało się zapisać social_post_synced_at dla ${listing.id}:`, errMsg(err));
      });
    } else {
      socialFailed++;
      console.error(`[sync] content-intake nie powiodło się dla oferty ${listing.id}: ${result.error} — spróbuję ponownie przy następnym syncu.`);
    }
  }

  // 7. Odśwież cache Next.js — tylko gdy coś się zmieniło
  if (fetched.length > 0 || removedIds.length > 0) {
    revalidateTag("listings");
  }

  return {
    ok:          true,
    duration_ms: Date.now() - started,
    total:       refs.length,
    updated:     fetched.length,
    removed:     removedIds.length,
    skipped:     refs.length - toFetch.length,
    socialAnnounced,
    socialFailed,
  };
}

// ─── Route handlers ───────────────────────────────────────────────────────────

export async function POST(req: Request) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    // ?full=1 — ponowne pobranie wszystkich ofert, potrzebne po zmianie mapToOffer w lib/asari.ts.
    const full = new URL(req.url).searchParams.get("full") === "1";
    const result = await runSync(full);
    return NextResponse.json(result);
  } catch (err) {
    console.error("[sync] error:", err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

// GET — dla Vercel Cron (wysyła GET) i łatwego ręcznego testu w przeglądarce
export async function GET(req: Request) {
  return POST(req);
}
