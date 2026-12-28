import { sql } from "./neon";

// Pomiar kanałów kontaktu (tabela contact_events w db/schema.sql). Bez danych osobowych.
export const CONTACT_EVENT_TYPES = ["tel", "whatsapp", "formularz"] as const;
export type ContactEventType = (typeof CONTACT_EVENT_TYPES)[number];

const clip = (value: unknown, max: number) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

// Nigdy nie rzuca — pomiar nie może zepsuć formularza ani kliknięcia.
export async function recordContactEvent(type: ContactEventType, path: unknown, source: unknown) {
  try {
    await sql`
      insert into contact_events (type, path, source)
      values (${type}, ${clip(path, 200)}, ${clip(source, 100)})
    `;
  } catch (err) {
    console.warn("[contact_events] zapis nieudany:", err);
  }
}
