// Kontrola ofert z ASARI: braki i sprzeczności do poprawienia przez biuro. Same reguły, bez AI i bez zapisu.
import type { AsariListing } from "./asari";

export interface ListingIssues {
  id: number;
  listingId: string;
  title: string;
  issues: string[];
}

const MIN_PHOTOS = 5;
const MIN_DESCRIPTION = 300;
const AREA_TOLERANCE = 0.05;

const num = (raw: string) => Number(raw.replace(/\s/g, "").replace(",", "."));
const m2 = (value: number) => `${Math.round(value).toLocaleString("pl-PL")} m²`;

/** Powierzchnie wpisane w tytule, w m² („4,31 ha”, „1 200 m2”, „15 a” pomijamy — zbyt niejednoznaczne). */
export function areasInTitle(title: string): number[] {
  const found: number[] = [];
  for (const m of Array.from(title.matchAll(/(\d{1,3}(?:[ \u00a0]\d{3})+|\d+)([.,]\d+)?\s*(ha|m2|m²|mkw)(?![a-ząćęłńóśźż])/gi))) {
    const value = num(m[1] + (m[2] ?? ""));
    if (value > 0) found.push(m[3].toLowerCase() === "ha" ? value * 10_000 : value);
  }
  return found;
}

export function auditListing(l: AsariListing): string[] {
  const issues: string[] = [];

  if (!l.provisionAmount) issues.push("nie wpisano prowizji");
  if (!l.price?.amount) issues.push("brak ceny");

  const areas = [l.lotArea, l.totalArea, l.livingArea].filter((a): a is number => typeof a === "number" && a > 0);
  if (!areas.length) issues.push("brak powierzchni");
  else {
    const wrong = areasInTitle(l.headerAdvertisement ?? "").find(
      (t) => !areas.some((a) => Math.abs(a - t) <= a * AREA_TOLERANCE)
    );
    if (wrong) issues.push(`powierzchnia w tytule (${m2(wrong)}) nie zgadza się z danymi (${areas.map(m2).join(", ")})`);
  }

  if (l.section === "LotSale" && !l.lotType) issues.push("nie wybrano przeznaczenia działki");
  const photos = (l.images ?? []).filter((i) => !i.isScheme).length;
  if (photos < MIN_PHOTOS) issues.push(`mało zdjęć (${photos})`);
  const text = (l.description ?? "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
  if (text.length < MIN_DESCRIPTION) issues.push("bardzo krótki opis albo jego brak");

  return issues;
}

export function auditListings(listings: AsariListing[]): ListingIssues[] {
  return listings
    .filter((l) => l.status === "Active")
    .map((l) => ({
      id: l.id,
      listingId: l.listingId ?? String(l.id),
      title: l.headerAdvertisement || l.location?.locality || "(bez tytułu)",
      issues: auditListing(l),
    }))
    .filter((l) => l.issues.length > 0)
    .sort((a, b) => b.issues.length - a.issues.length);
}

/** Czy oferta zmieniła się w ostatniej dobie. ASARI podaje czas polski „2026-12-18 10:22:13”. */
export function changedSince(lastUpdated: string, hours: number, now = new Date()): boolean {
  const from = new Date(now.getTime() - hours * 3_600_000).toLocaleString("sv-SE", { timeZone: "Europe/Warsaw" });
  return lastUpdated >= from;
}
