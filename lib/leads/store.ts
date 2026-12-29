import { sql } from "@/lib/neon";
import { isOutcome, type Outcome } from "./outcome";
import type { LeadCard } from "./rules";

// Zapis zgłoszeń w tabeli `leads` (db/schema.sql). Funkcje używane przy przyjęciu zgłoszenia nie rzucają —
// awaria bazy nie może zgubić zgłoszenia, które i tak idzie mailem i do ASARI.
// Retencja: 12 miesięcy od zgłoszenia (delete_after), tak jak w /rodo i /polityka-prywatnosci.

export async function insertLead(lead: {
  id: string;
  source: string;
  pagePath: string;
  listingId: string | null;
  name: string;
  phone: string;
  email: string;
  payload: Record<string, string>;
  card: LeadCard;
  ipHash: string;
}): Promise<boolean> {
  try {
    await sql`
      insert into leads (id, source, page_path, listing_id, name, phone, email, payload, card, priority, ip_hash, delete_after)
      values (${lead.id}, ${lead.source}, ${lead.pagePath}, ${lead.listingId}, ${lead.name}, ${lead.phone},
              ${lead.email}, ${JSON.stringify(lead.payload)}::jsonb, ${JSON.stringify(lead.card)}::jsonb,
              ${lead.card.priority}, ${lead.ipHash}, (now() + interval '12 months')::date)
    `;
    return true;
  } catch (err) {
    console.error("[leads] zapis nieudany:", err);
    return false;
  }
}

export async function updateLeadDelivery(id: string, asariCustomerId: string | null, mailSent: boolean) {
  try {
    await sql`update leads set asari_customer_id = ${asariCustomerId}, mail_sent = ${mailSent} where id = ${id}`;
  } catch (err) {
    console.error("[leads] aktualizacja nieudana:", err);
  }
}

// Ile zgłoszeń z tego IP w ostatniej godzinie (limit przeciw botom). Błąd bazy = 0, nie blokujemy ludzi.
export async function recentLeadsFromIp(ipHash: string): Promise<number> {
  if (!ipHash) return 0;
  try {
    const rows = await sql`
      select count(*)::int as n from leads
      where ip_hash = ${ipHash} and created_at > now() - interval '1 hour'
    `;
    return (rows[0] as { n: number }).n;
  } catch {
    return 0;
  }
}

export async function markContacted(id: string): Promise<"ok" | "already" | "missing"> {
  // Pierwsze kliknięcie wygrywa — późniejsze nie przesuwają czasu reakcji.
  const rows = (await sql`
    update leads set contacted_at = now()
    where id = ${id} and contacted_at is null
    returning id
  `) as { id: string }[];
  if (rows.length > 0) return "ok";
  const exists = await sql`select 1 from leads where id = ${id}`;
  return exists.length > 0 ? "already" : "missing";
}

export async function leadState(id: string): Promise<{ contacted: boolean; outcome: Outcome | null } | null> {
  const rows = (await sql`
    select contacted_at is not null as contacted, outcome from leads where id = ${id}
  `) as { contacted: boolean; outcome: string | null }[];
  if (!rows.length) return null;
  return { contacted: rows[0].contacted, outcome: isOutcome(rows[0].outcome) ? rows[0].outcome : null };
}

// Wynik można zmieniać i cofać (null); contacted_at zostaje bez zmian.
export async function setOutcome(id: string, outcome: Outcome | null): Promise<boolean> {
  const rows = await sql`update leads set outcome = ${outcome} where id = ${id} returning id`;
  return rows.length > 0;
}

// Retencja (wołane codziennie z /api/cron/zgloszenia): usuwa zgłoszenia po delete_after,
// z wyjątkiem tych z zawartą umową (outcome = 'umowa' — te podlegają okresom z umowy pośrednictwa),
// oraz zdarzenia kontaktu starsze niż 24 miesiące. Zwraca liczbę usuniętych wierszy.
export async function purgeExpired(): Promise<{ leads: number; events: number }> {
  const [leads, events] = await Promise.all([
    sql`
      delete from leads
      where delete_after < current_date and outcome is distinct from 'umowa'
      returning 1
    `,
    sql`delete from contact_events where created_at < now() - interval '24 months' returning 1`,
  ]);
  return { leads: leads.length, events: events.length };
}
