import { sql } from "@/lib/neon";
import type { LeadCard } from "./rules";

// Zapis zgłoszeń w tabeli `leads` (db/schema.sql). Żadna funkcja nie rzuca — awaria bazy
// nie może zgubić zgłoszenia, które i tak idzie mailem i do ASARI.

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
      insert into leads (id, source, page_path, listing_id, name, phone, email, payload, card, priority, ip_hash)
      values (${lead.id}, ${lead.source}, ${lead.pagePath}, ${lead.listingId}, ${lead.name}, ${lead.phone},
              ${lead.email}, ${JSON.stringify(lead.payload)}::jsonb, ${JSON.stringify(lead.card)}::jsonb,
              ${lead.card.priority}, ${lead.ipHash})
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
