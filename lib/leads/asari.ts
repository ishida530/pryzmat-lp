// Zgłoszenie ze strony → ASARI CRM. Nigdy nie rzuca; limit 5 s na żądanie.
//
// Domyślnie: sam kontakt typu „Lead” (customer/create) — imię, telefon, e-mail.
// Z ASARI_SZKICE=1: szkic z pełną treścią zgłoszenia, który biuro sprawdza i aktywuje:
//   kupujący    → createSeeker  (robocze poszukiwanie + kontakt)
//   sprzedający → createListing (robocza oferta + kontakt)
// Dokumentacja: https://asaricrm.atlassian.net/wiki/spaces/DOKU/pages/3770812 (obie metody tworzą status Draft).
import { FIELD_LABELS } from "./emails";
import type { LeadCard } from "./rules";

const BASE_URL = "https://api.asari.pro/site";
const TIMEOUT_MS = 5000;
const POLAND = "34"; // country.id w ASARI

export interface AsariContact {
  name: string;
  phone: string;
  email?: string;
}

export interface AsariDraft {
  path: "/createSeeker" | "/createListing";
  params: Record<string, string>;
}

type AsariResult =
  | { status: "ok"; id: string | null }
  | { status: "rejected" } // ASARI odpowiedziało „nie” — nic nie powstało, można spróbować inaczej
  | { status: "unknown" }; // brak odpowiedzi — rekord mógł powstać, ponowienie grozi duplikatem

const SECTION: Record<string, string> = {
  mieszkanie: "ApartmentSale",
  dom: "HouseSale",
  "działka": "LotSale",
};

// Slug oferty zaczyna się od typu i celu (buildSlug w lib/asari.ts), np. „dzialka-sprzedaz-maruny-123”.
const OFFER_SECTION: [RegExp, string][] = [
  [/^mieszkanie-sprzedaz-/, "ApartmentSale"],
  [/^mieszkanie-wynajem-/, "ApartmentRental"],
  [/^dom-sprzedaz-/, "HouseSale"],
  [/^dom-wynajem-/, "HouseRental"],
  [/^dzialka-sprzedaz-/, "LotSale"],
];

function contactParams(contact: AsariContact, prefix = ""): Record<string, string> {
  const [first, ...rest] = contact.name.trim().split(/\s+/);
  const p: Record<string, string> = {
    customerType: "Lead",
    firstName: first || contact.name,
    customerFrom: "Internet",
    "phones[0].phoneNumber": contact.phone,
  };
  if (rest.length) p.lastName = rest.join(" ");
  if (contact.email) p["emails[0].email"] = contact.email;
  return Object.fromEntries(Object.entries(p).map(([k, v]) => [prefix + k, v]));
}

// Treść dla biura. Bez danych kontaktowych (są w kontakcie) i pól technicznych.
const HIDDEN = new Set(["imie", "telefon", "email", "source", "kanal", "ofertaId"]);

function noteFor(card: LeadCard, payload: Record<string, string>): string {
  return [
    "Zgłoszenie ze strony marzdom.pl — do sprawdzenia przez biuro.",
    card.offer ? `Pyta o ofertę: ${card.offer.title} (ID ${payload.ofertaId ?? "?"})` : "",
    ...Object.entries(payload)
      .filter(([k, v]) => v && FIELD_LABELS[k] && !HIDDEN.has(k))
      .map(([k, v]) => `${FIELD_LABELS[k]}: ${v}`),
  ]
    .filter(Boolean)
    .join("\n")
    .slice(0, 4000);
}

/** Szkic dla zgłoszenia albo null, gdy nie wiadomo na pewno, czego dotyczy (wtedy zostaje sam kontakt). */
export function buildAsariDraft(
  card: LeadCard,
  payload: Record<string, string>,
  contact: AsariContact
): AsariDraft | null {
  if (card.priority === "spam") return null;
  const customer = contactParams(contact, "customer.");
  const ownSection = card.propertyType ? SECTION[card.propertyType] : undefined;

  // `intentLabel` = właściciel tylko sprawdza wartość działki; to jeszcze nie jest zlecenie sprzedaży.
  if (card.intent === "sprzedaz" && !card.intentLabel && ownSection) {
    return {
      path: "/createListing",
      params: {
        section: ownSection,
        "listing.country.id": POLAND,
        // Notatka prywatna, NIE `description`: opis publiczny trafiłby po aktywacji na portale.
        "listing.privateDescription": noteFor(card, payload),
        ...customer,
      },
    };
  }

  if (card.intent === "kupno") {
    const slug = card.offer?.slug ?? "";
    const section = card.offer ? OFFER_SECTION.find(([re]) => re.test(slug))?.[1] : ownSection;
    if (!section) return null;
    return {
      path: "/createSeeker",
      params: {
        section,
        "listingFilter.country.id": POLAND,
        "seeker.description": noteFor(card, payload),
        ...customer,
      },
    };
  }
  return null;
}

async function post(path: string, params: Record<string, string>): Promise<AsariResult> {
  try {
    const res = await fetch(`${BASE_URL}${path}`, {
      method: "POST",
      headers: {
        SiteAuth: `${process.env.ASARI_USER_ID}:${process.env.ASARI_TOKEN}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams(params).toString(),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) {
      console.warn(`[ASARI lead] ${path} HTTP`, res.status);
      return { status: res.status < 500 ? "rejected" : "unknown" };
    }
    const json = await res.json();
    if (!json.success) {
      // Tylko nazwy pól: odpowiedź może powtarzać dane klienta, a logi nie są na nie miejscem.
      const fields = Object.keys(json.parameterErrors ?? json.parametersErrors ?? {});
      console.warn(`[ASARI lead] ${path} odrzucone; pola:`, fields.join(", ") || "(brak)");
      return { status: "rejected" };
    }
    // ASARI zwraca `data: { id }`. Samo ID też przyjmujemy; bez ID — null, a nie tekst „undefined”.
    const id = json.data?.id ?? json.data;
    return { status: "ok", id: typeof id === "number" || typeof id === "string" ? String(id) : null };
  } catch (err) {
    console.warn(`[ASARI lead] ${path} bez odpowiedzi:`, err instanceof Error ? err.name : "błąd");
    return { status: "unknown" };
  }
}

/** Zwraca ID utworzonego rekordu (kontakt, poszukiwanie albo oferta) lub null. */
export async function createAsariLead(contact: AsariContact, draft: AsariDraft | null = null): Promise<string | null> {
  if (!process.env.ASARI_USER_ID || !process.env.ASARI_TOKEN) return null;

  if (draft && process.env.ASARI_SZKICE === "1") {
    const result = await post(draft.path, draft.params);
    if (result.status === "ok") return result.id;
    if (result.status === "unknown") return null; // mail i tabela leads i tak mają zgłoszenie
  }
  const result = await post("/customer/create", contactParams(contact));
  return result.status === "ok" ? result.id : null;
}
