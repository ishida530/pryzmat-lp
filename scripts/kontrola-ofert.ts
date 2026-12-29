/**
 * Kontrola ofert na żywych danych ASARI — tylko odczyt, wynik w konsoli.
 * Uruchomienie: npx tsx --env-file=.env.local scripts/kontrola-ofert.ts   (ok. 30 s, limit API)
 */
import type { AsariListing } from "../lib/asari";
import { auditListings } from "../lib/listing-audit";

async function read<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const res = await fetch(`https://api.asari.pro/site${path}`, {
    method: "POST",
    headers: {
      SiteAuth: `${process.env.ASARI_USER_ID}:${process.env.ASARI_TOKEN}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams(params).toString(),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  const json = await res.json();
  if (!json.success) throw new Error(`${path}: ASARI odrzuciło zapytanie`);
  return json.data as T;
}

async function main() {
  const refs = await read<{ id: number }[]>("/exportedListingIdList");
  const listings: AsariListing[] = [];
  for (const { id } of refs) {
    await new Promise((r) => setTimeout(r, 2500));
    try {
      listings.push(await read<AsariListing>("/listing", { id: String(id) }));
    } catch (err) {
      console.warn(`Nie pobrano oferty ${id}:`, err instanceof Error ? err.message : err);
    }
  }
  const result = auditListings(listings);
  console.log(`Sprawdzono ${listings.length} z ${refs.length} ofert, do poprawienia: ${result.length}`);
  for (const o of result) console.log(`- ${o.listingId} · ${o.title}: ${o.issues.join("; ")}`);
}
main().catch((e) => { console.error(e); process.exit(1); });
