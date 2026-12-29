import { COMPANY } from "@/lib/constants";
import type { LeadCard } from "./rules";

// Szkic SMS-a dla pośrednika (SPEC §1.6). Wysyła zawsze człowiek, ze swojego telefonu.
// Maks. ~300 znaków, bez cen, bez obietnic, dwa terminy rozmowy w godzinach pracy biura.

const TZ = "Europe/Warsaw";
const WEEKDAY_IN = ["w niedzielę", "w poniedziałek", "we wtorek", "w środę", "w czwartek", "w piątek", "w sobotę"];

function warsawParts(date: Date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: TZ,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      hourCycle: "h23",
      weekday: "short",
    })
      .formatToParts(date)
      .map((p) => [p.type, p.value])
  );
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(parts.weekday);
  return { day: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour), weekday };
}

// Dwa najbliższe pełne godziny w godzinach pracy, nie wcześniej niż za godzinę.
export function nextCallSlots(now = new Date(), count = 2, minLeadMin = 60): string[] {
  const today = warsawParts(now).day;
  const tomorrow = warsawParts(new Date(now.getTime() + 24 * 3600_000)).day;
  const slots: string[] = [];
  let first: { day: string; hour: number } | null = null;
  let t = Math.ceil((now.getTime() + minLeadMin * 60_000) / 3600_000) * 3600_000;
  for (let i = 0; i < 24 * 8 && slots.length < count; i++, t += 3600_000) {
    const p = warsawParts(new Date(t));
    const [open, close] = COMPANY.openingHours[p.weekday] ?? [9, 17];
    if (p.hour < open || p.hour >= close) continue;
    // Drugi termin w inny dzień albo co najmniej 2 h po pierwszym — realny wybór dla klienta.
    if (first && p.day === first.day && p.hour - first.hour < 2) continue;
    const when = p.day === today ? "dziś" : p.day === tomorrow ? "jutro" : WEEKDAY_IN[p.weekday];
    // Ten sam dzień co pierwszy termin: „jutro o 10:00 albo o 12:00”, bez powtarzania dnia.
    slots.push(first && p.day === first.day ? `o ${p.hour}:00` : `${when} o ${p.hour}:00`);
    first ??= { day: p.day, hour: p.hour };
  }
  return slots;
}

function clip(text: string, max: number) {
  const chars = Array.from(text); // znaki, nie jednostki UTF-16 — inaczej przecięte emoji psuje link sms:
  return chars.length > max ? `${chars.slice(0, max - 1).join("")}…` : text;
}

export function smsDraft(card: LeadCard, now = new Date()): string {
  const sig = COMPANY.leadSignature;
  // GORĄCY: pierwszy termin możliwie blisko (min. 30 min na przeczytanie SMS-a).
  const [s1, s2] = nextCallSlots(now, 2, card.priority === "goracy" ? 30 : 60);

  if (card.kind === "paszport") {
    const which = card.parcelLabel ? ` ${clip(card.parcelLabel, 40)}` : "";
    return `Dzień dobry, tu ${sig}. Dziękujemy za zgłoszenie działki${which} na marzdom.pl. Czy możemy zadzwonić ${s1} albo ${s2}? To ok. 10 minut rozmowy o szczegółach działki.`;
  }
  if (card.intent === "sprzedaz") {
    const what = card.propertyType === "działka" || card.propertyType === null ? "działki" : "nieruchomości";
    // Plany gminy obchodzą właściciela działki, nie mieszkania.
    const topic = what === "działki"
      ? "W 10 minut powiemy, co wynika z planów gminy i jak wygląda rynek."
      : "W 10 minut omówimy dokumenty i kolejne kroki.";
    return `Dzień dobry, tu ${sig}. Dziękujemy za zgłoszenie ${what} do sprzedaży. Czy możemy zadzwonić ${s1} albo ${s2}? ${topic}`;
  }
  if (card.offer) {
    const available = card.offer.status === "Active" ? "Oferta jest aktualna. " : "";
    return `Dzień dobry, tu ${sig}. Dziękujemy za pytanie o „${clip(card.offer.title, 60)}”. ${available}Możemy zadzwonić ${s1} albo umówić oglądanie ${s2}. Który termin pasuje?`;
  }
  return `Dzień dobry, tu ${sig}. Dziękujemy za wiadomość. Zadzwonimy ${s1}, a jeśli woli Pan/Pani inny termin, proszę odpisać.`;
}
