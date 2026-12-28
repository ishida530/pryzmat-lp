/**
 * GET /api/cron/zgloszenia — codzienny mail kontrolny dla biura (Vercel Cron, vercel.json).
 *
 * Wysyła na SMTP_TO (albo COMPANY.email) listę GORĄCYCH/CIEPŁYCH zgłoszeń z ostatnich 7 dni
 * bez potwierdzonego kontaktu, a w poniedziałki (czas polski) także podsumowanie tygodnia.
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

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

function isAuthorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return process.env.NODE_ENV !== "production"; // bez sekretu tylko lokalnie
  return req.headers.get("authorization") === `Bearer ${secret}`;
}

const isMondayInPoland = () =>
  new Date().toLocaleDateString("en-US", { weekday: "short", timeZone: "Europe/Warsaw" }) === "Mon";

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
    const [pending, weekly] = await Promise.all([
      pendingHotLeads(),
      withWeekly ? weeklyStats() : Promise.resolve(null),
    ]);

    if (!pending.length && !weekly) {
      return NextResponse.json({ sent: false, reason: "brak zgłoszeń bez kontaktu", purged });
    }

    const subject = reportSubject(pending, weekly);
    const text = reportText(pending, weekly);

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
      html: reportHtml(pending, weekly),
      text,
    });

    return NextResponse.json({ sent: true, pending: pending.length, weekly: Boolean(weekly), purged });
  } catch (err) {
    console.error("[cron zgloszenia] błąd:", err);
    return NextResponse.json({ error: "Raport nie powiódł się" }, { status: 500 });
  }
}
