/**
 * GET /api/cron/zgloszenia — codzienny mail kontrolny dla biura (Vercel Cron, vercel.json).
 *
 * Wysyła na SMTP_TO (albo COMPANY.email) listę GORĄCYCH/CIEPŁYCH zgłoszeń z ostatnich 7 dni
 * bez potwierdzonego kontaktu, a w poniedziałki (czas polski) także podsumowanie tygodnia.
 * Dołącza kontrolę ofert z ASARI (lib/listing-audit.ts): w poniedziałki wszystkie, w inne dni tylko
 * zmienione w ostatniej dobie, żeby nie powtarzać codziennie tej samej listy. Tylko odczyt z ASARI.
 * Gdy nie ma czego wysłać (i nie jest poniedziałek) — nie wysyła nic.
 *
 * Przy okazji retencja danych (RODO, /rodo §5): usuwa zgłoszenia po delete_after (12 mies.,
 * bez zawartej umowy) i zdarzenia contact_events starsze niż 24 miesiące.
 *
 * Zabezpieczenie jak w /api/sync: nagłówek Authorization: Bearer <CRON_SECRET>
 * (Vercel Cron dodaje go sam). Ręcznie:
 *   ?podglad=1 — zwraca treść w JSON, bez wysyłki
 *   ?tydzien=1 — dołącza podsumowanie tygodnia także w inny dzień
 * Podgląd też nie usuwa danych.
 */

import { NextResponse } from "next/server";
import { fetchListingForSync, getListingIds } from "@/lib/asari";
import { COMPANY } from "@/lib/constants";
import { smtpFrom, smtpTransport } from "@/lib/leads/mailer";
import { purgeExpired } from "@/lib/leads/store";
import {
  pendingHotLeads,
  reportHtml,
  reportSubject,
  reportText,
  weeklyStats,
} from "@/lib/leads/report";
import { auditListings, changedSince, type ListingIssues } from "@/lib/listing-audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function isAuthorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return process.env.NODE_ENV !== "production"; // bez sekretu tylko lokalnie
  return req.headers.get("authorization") === `Bearer ${secret}`;
}

const isMondayInPoland = () =>
  new Date().toLocaleDateString("en-US", { weekday: "short", timeZone: "Europe/Warsaw" }) === "Mon";

const AUDIT_BUDGET_MS = 30_000;
// Twardy limit: raport o klientach wychodzi także wtedy, gdy ASARI przestanie odpowiadać.
const AUDIT_HARD_LIMIT_MS = 45_000;

// Błąd albo przekroczony czas ASARI nie może zablokować raportu o klientach — wtedy tylko log.
async function offersToFix(all: boolean): Promise<ListingIssues[]> {
  const started = Date.now();
  const listings = [];
  try {
    const refs = (await getListingIds()).filter((r) => all || changedSince(r.lastUpdated, 25));
    for (const ref of refs) {
      if (Date.now() - started > AUDIT_BUDGET_MS) {
        console.warn(`[cron zgloszenia] kontrola ofert: sprawdzono ${listings.length} z ${refs.length} (limit czasu)`);
        break;
      }
      // Limit ASARI: 25 zapytań na minutę. Pojedyncza nieudana oferta nie przerywa kontroli.
      const listing = await fetchListingForSync(ref.id, ref.lastUpdated).catch(() => null);
      if (listing) listings.push(listing);
      else console.warn("[cron zgloszenia] kontrola ofert: nie pobrano oferty", ref.id);
      await new Promise((r) => setTimeout(r, 1500));
    }
  } catch (err) {
    console.error("[cron zgloszenia] kontrola ofert nie powiodła się:", err);
  }
  return auditListings(listings);
}

export async function GET(req: Request) {
  if (!isAuthorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const params = new URL(req.url).searchParams;
  const preview = params.get("podglad") === "1";
  const withWeekly = isMondayInPoland() || params.get("tydzien") === "1";

  // Retencja niezależnie od raportu: błąd czyszczenia nie blokuje maila i odwrotnie.
  let purged: { leads: number; events: number } | null = null;
  if (!preview) {
    try {
      purged = await purgeExpired();
      if (purged.leads || purged.events) console.log("[cron zgloszenia] retencja: usunięto", purged);
    } catch (err) {
      console.error("[cron zgloszenia] retencja nie powiodła się:", err);
    }
  }

  try {
    const [pending, weekly, offers] = await Promise.all([
      pendingHotLeads(),
      withWeekly ? weeklyStats() : Promise.resolve(null),
      Promise.race([
        offersToFix(withWeekly),
        new Promise<ListingIssues[]>((r) => setTimeout(() => r([]), AUDIT_HARD_LIMIT_MS)),
      ]),
    ]);

    if (!pending.length && !weekly && !offers.length) {
      return NextResponse.json({ sent: false, reason: "brak zgłoszeń bez kontaktu i ofert do poprawienia", purged });
    }

    const subject = reportSubject(pending, weekly, offers);
    const text = reportText(pending, weekly, offers);

    if (preview) return NextResponse.json({ sent: false, preview: true, subject, text });

    const transport = smtpTransport();
    if (!transport) {
      console.warn("[cron zgloszenia] SMTP nie skonfigurowany — raport tylko w logach.\n", text);
      return NextResponse.json({ sent: false, reason: "SMTP nie skonfigurowany", purged });
    }

    await transport.sendMail({
      from: smtpFrom("Raport zgłoszeń Marzdom"),
      to: process.env.SMTP_TO || COMPANY.email,
      subject,
      html: reportHtml(pending, weekly, offers),
      text,
    });

    return NextResponse.json({ sent: true, pending: pending.length, weekly: Boolean(weekly), offers: offers.length, purged });
  } catch (err) {
    console.error("[cron zgloszenia] błąd:", err);
    return NextResponse.json({ error: "Raport nie powiódł się" }, { status: 500 });
  }
}
