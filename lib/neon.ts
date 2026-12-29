import { neon } from "@neondatabase/serverless";

const url = process.env.DATABASE_URL;

if (!url) {
  throw new Error(
    "Brak zmiennej środowiskowej DATABASE_URL.\n" +
    "Skopiuj .env.example → .env.local i wklej connection string z Neon → Dashboard → Connect."
  );
}

// Klient HTTP Neona — server-side only, nigdy nie trafia do przeglądarki.
// Każde zapytanie to osobny request HTTP, więc nie ma problemu z pulą połączeń
// w funkcjach serverless na Vercelu.
//
// Użycie: sql`select * from listings where id = ${id}` (parametry są bezpiecznie
// bindowane) albo sql.query("select ... $1", [param]) dla dynamicznego SQL.
//
// cache: "no-store" — sterownik wysyła zapytania przez fetch(), a Next 14 cache'uje
// fetch w handlerach GET (np. Vercel Cron → GET /api/sync), co dawało stare dane.
// Cache stron zapewnia unstable_cache w lib/db.ts, nie fetch.
export const sql = neon(url, { fetchOptions: { cache: "no-store" } });

// Klient do odczytów stron (lib/db.ts). Ze `sql` (no-store) Next przy buildzie i ISR rzucał
// "Dynamic server usage", dlatego strony ofert były force-dynamic (render przy każdym wejściu).
// Ten zapisuje odpowiedź w Data Cache z tagiem "listings": /api/sync robi revalidateTag("listings"),
// więc nowe dane pojawiają się zaraz po synchronizacji. NIE używać w /api/sync ani do zapisów.
export const sqlCached = neon(url, {
  // 6 h jak LISTINGS_REVALIDATE w lib/db.ts (nie importujemy, żeby uniknąć cyklu db ↔ neon).
  fetchOptions: { next: { revalidate: 21600, tags: ["listings"] } },
});
