/**
 * Teksty SEO ofert liczone przy ODCZYCIE (jak `listing-text.ts`), żeby objęły też stare rekordy,
 * których `/api/sync` nie pobiera ponownie (raport SEO N2):
 * - `offerMetaDescription()` — opis meta / og:description / linia w /llms.txt (T5),
 * - `normalizeOfferTitle()` — tytuły pisane WERSALIKAMI → zdaniowe (K3),
 * - `offerAreas()` — rozdzielenie powierzchni budynku i działki (T5, G2),
 * - `toW3CDate()` — data `lastmod` w mapie ofert (T4),
 * - `telHref()` — numer w linku tel: jako +48XXXXXXXXX (T15),
 * - `offersSummaryLabel()` — „8 działek i 1 dom” dla /oferty (G1).
 *
 * Bez importów z Next.js — da się przetestować zwykłym skryptem.
 */
import type { Offer } from "@/components/sections/OffersClient";
import { COMPANY } from "./constants";

type OfferLike = Pick<
  Offer,
  "type" | "purpose" | "status" | "title" | "location" | "price" | "area" | "rooms" | "features"
> &
  Partial<Pick<Offer, "priceM2" | "allPhotoIds" | "geoLat" | "geoLng">>;

// ─── Liczebniki ──────────────────────────────────────────────────────────────

/** Polska forma liczebnika: 1 dom, 2–4 domy, 5+ domów (12–14 → domów). */
export function plural(n: number, one: string, few: string, many: string): string {
  if (n === 1) return one;
  const mod10 = n % 10;
  const mod100 = n % 100;
  return mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14) ? few : many;
}

const TYPE_FORMS: Record<string, [string, string, string]> = {
  Działka: ["działka", "działki", "działek"],
  Dom: ["dom", "domy", "domów"],
  Mieszkanie: ["mieszkanie", "mieszkania", "mieszkań"],
  Lokal: ["lokal", "lokale", "lokali"],
  Magazyn: ["magazyn", "magazyny", "magazynów"],
  Inwestycja: ["inwestycja", "inwestycje", "inwestycji"],
  Pokój: ["pokój", "pokoje", "pokoi"],
};

/** „8 działek, 2 domy i 1 mieszkanie” — typy w kolejności liczności. */
export function offersSummaryLabel(offers: Pick<Offer, "type">[]): string {
  const counts = new Map<string, number>();
  for (const o of offers) counts.set(o.type, (counts.get(o.type) ?? 0) + 1);
  const parts = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([type, n]) => {
      const forms = TYPE_FORMS[type];
      return forms ? `${n} ${plural(n, ...forms)}` : `${n} × ${type.toLowerCase()}`;
    });
  if (parts.length <= 1) return parts.join("");
  return `${parts.slice(0, -1).join(", ")} i ${parts[parts.length - 1]}`;
}

// ─── Powierzchnie ────────────────────────────────────────────────────────────

const nf = (value: number, digits: number) =>
  value.toLocaleString("pl-PL", { maximumFractionDigits: digits });

/** 3089 → „3089 m²”, 39 200 → „3,92 ha” (od 10 000 m² w hektarach). */
export function formatArea(m2: number): string {
  return m2 >= 10_000 ? `${nf(m2 / 10_000, 2)} ha` : `${nf(m2, 1)} m²`;
}

// Mapper ASARI (lib/asari.ts) zapisuje powierzchnię działki domu/lokalu jako cechę „Działka: 1234,5 m²”.
const LOT_FEATURE_RE = /^Działka:\s*([\d\s\u00a0.,]+?)\s*m²$/;

function parseLotFeature(features: string[] | undefined): number | undefined {
  for (const f of features ?? []) {
    const m = LOT_FEATURE_RE.exec(f.trim());
    if (!m) continue;
    const value = Number(m[1].replace(/[\s\u00a0]/g, "").replace(",", "."));
    if (value > 0) return value;
  }
  return undefined;
}

// Dom bez powierzchni budynku w ASARI dostaje w `area` powierzchnię działki (np. siedlisko w Farynach,
// „11021 m²”). Dom ≥ 1000 m² bez osobnej cechy „Działka:” traktujemy więc jako powierzchnię działki.
const HOUSE_AREA_AS_LOT_MIN = 1000;

/** Powierzchnia budynku/lokalu i działki osobno (w m²). Brak danych → undefined. */
export function offerAreas(offer: Pick<Offer, "type" | "area" | "features">): {
  building?: number;
  lot?: number;
} {
  const area = offer.area > 0 ? offer.area : undefined;
  if (offer.type === "Działka") return { lot: area };
  const lot = parseLotFeature(offer.features);
  if (lot) return { lot, building: area !== undefined && area !== lot ? area : undefined };
  if (offer.type === "Dom" && area !== undefined && area >= HOUSE_AREA_AS_LOT_MIN) return { lot: area };
  return { building: area };
}

// Od takiej działki cena domu to w dużej części cena ziemi (siedlisko), więc zł/m² domu myli.
const LARGE_LOT_MIN = 3000;

/** Czy pokazać cenę za m²: przy domu tylko ze znaną powierzchnią budynku i bez dużej działki. */
export function showPriceM2(offer: Pick<Offer, "type" | "area" | "features" | "priceM2">): boolean {
  if (!offer.priceM2 || offer.priceM2 <= 0) return false;
  if (offer.type === "Działka") return true;
  const { building, lot } = offerAreas(offer);
  return building !== undefined && (lot ?? 0) < LARGE_LOT_MIN;
}

// ─── Tytuły wersalikami (K3) ─────────────────────────────────────────────────

// Skróty zostawiane wersalikami.
const KEEP_UPPER = new Set(["WZ", "MPZP", "PUM", "KW", "PRYZMAT", "ASARI", "GPS", "LPG", "PV", "RTV", "AGD", "SPA"]);
// Bez pojedynczego „I” — to zwykle spójnik „i”.
const ROMAN_RE = /^(?:II|III|IV|VI|VII|VIII|IX)$/;
// Przymiotniki od nazw miejscowości piszemy małą literą (olsztyński, barczewska).
const ADJECTIVE_RE = /(?:sk|ck|dzk)(?:i|a|ie|iego|iej|im|ą|ich|imi)$/i;
// Po tych skrótach jest nazwa własna: „ul. Graniczna”, „os. Leśne”.
const STREET_PREFIX_RE = /^(?:ul|al|os|pl)\.$/i;

// Litery łacińskie z polskimi znakami (flaga /u i \p{L} wymagają targetu ES6, którego tsconfig nie ustawia).
const LETTER = "A-Za-zÀ-ÖØ-öø-ÿĄąĆćĘęŁłŃńÓóŚśŹźŻż";
const LETTER_RE = new RegExp(`[${LETTER}]`);
const LETTERS_G_RE = new RegExp(`[${LETTER}]`, "g");
const NON_WORD_G_RE = new RegExp(`[^${LETTER}0-9]`, "g");
const NON_LETTER_HYPHEN_G_RE = new RegExp(`[^${LETTER}-]`, "g");
const DASH_BEFORE_LETTER_G_RE = new RegExp(`\\s[-–]\\s*(?=[${LETTER}])`, "g");

function upperRatio(text: string): number {
  const letters = text.match(LETTERS_G_RE) ?? [];
  if (letters.length === 0) return 0;
  return letters.filter((ch) => ch === ch.toUpperCase() && ch !== ch.toLowerCase()).length / letters.length;
}

const capitalize = (word: string) => word.replace(LETTER_RE, (ch) => ch.toUpperCase());

// Odmiana nazwy miejscowości: „Olsztyn” → „olsztynie”, „Barczewo” → „barczewie”, „Maruny” → „marunach”.
function matchesPlaceName(word: string, places: string[]): boolean {
  const w = word.toLowerCase().replace(NON_LETTER_HYPHEN_G_RE, "");
  if (!w || ADJECTIVE_RE.test(w)) return false;
  return places.some((p) => {
    if (w === p) return true;
    const stem = p.slice(0, Math.max(4, p.length - 2));
    return p.length >= 4 && w.startsWith(stem) && w.length <= p.length + 3;
  });
}

/**
 * „MARUNY - DUŻA DZIAŁKA Z WARUNKAMI ZABUDOWY!!” → „Maruny - duża działka z warunkami zabudowy!”.
 * Tylko gdy ponad połowa liter to wersaliki. Wielką literą zostają: początek każdego członu po „ - ”,
 * nazwa miejscowości oferty (z odmianą), słowo po „ul./al./os./pl.” oraz skróty typu WZ, MPZP.
 */
export function normalizeOfferTitle(title: string, location?: string): string {
  const collapsed = title.replace(/!{2,}/g, "!").replace(/\?{2,}/g, "?").replace(/\s{2,}/g, " ").trim();
  if (upperRatio(collapsed) <= 0.5) return collapsed;
  // „ZABUDOWY -WILCZKOWO” → „zabudowy - Wilczkowo”: człon po myślniku zaczyna się wielką literą.
  const spaced = collapsed.replace(DASH_BEFORE_LETTER_G_RE, " - ");

  const places = (location ?? "")
    .toLowerCase()
    .split(/[\s,/-]+/)
    .filter((p) => p.length >= 3 && p !== "—");

  const tokens = spaced.split(/(\s+)/);
  let segmentStart = true;
  let prevWord = "";
  return tokens
    .map((token) => {
      if (/^\s+$/.test(token)) return token;
      if (/^[-–—|]$/.test(token)) {
        segmentStart = true;
        return token;
      }
      const bare = token.replace(NON_WORD_G_RE, "");
      let out: string;
      if (KEEP_UPPER.has(bare.toUpperCase()) && bare === bare.toUpperCase()) out = token;
      else if (ROMAN_RE.test(bare)) out = token;
      else if (STREET_PREFIX_RE.test(token)) out = token.toLowerCase();
      else {
        const lower = token.toLowerCase();
        const proper = segmentStart || STREET_PREFIX_RE.test(prevWord) || matchesPlaceName(token, places);
        // Nazwy z łącznikiem („Bartąg-Kolonia”) — wielka litera po każdym łączniku tylko dla miejscowości.
        out = proper
          ? matchesPlaceName(token, places)
            ? lower.split("-").map(capitalize).join("-")
            : capitalize(lower)
          : lower;
      }
      if (LETTER_RE.test(token)) segmentStart = false;
      prevWord = token;
      return out;
    })
    .join("");
}

// ─── Opis meta oferty (T5) ───────────────────────────────────────────────────

const META_MAX = 155;

function typeHead(offer: OfferLike, titleLower: string): string {
  const purpose = offer.purpose === "wynajem" ? "na wynajem" : "na sprzedaż";
  switch (offer.type) {
    case "Działka": {
      const kind = /budowlan/.test(titleLower)
        ? " budowlana"
        : /rekreacyjn/.test(titleLower)
        ? " rekreacyjna"
        : /\brolna|\brolnicz/.test(titleLower)
        ? " rolna"
        : /inwestycyjn/.test(titleLower)
        ? " inwestycyjna"
        : "";
      return `Działka${kind} ${purpose}`;
    }
    case "Lokal":
      return `Lokal użytkowy ${purpose}`;
    case "Inwestycja":
      return "Inwestycja";
    default:
      return `${offer.type} ${purpose}`;
  }
}

function metrics(offer: OfferLike): string {
  const { building, lot } = offerAreas(offer);
  const parts: string[] = [];
  if (offer.type === "Działka") {
    if (lot) parts.push(formatArea(lot));
  } else if (building && lot) {
    parts.push(`${offer.type === "Dom" ? "dom" : "budynek"} ${formatArea(building)}`, `działka ${formatArea(lot)}`);
  } else if (lot) {
    parts.push(`działka ${formatArea(lot)}`);
  } else if (building) {
    parts.push(formatArea(building));
  }
  if (offer.rooms && offer.rooms > 0 && (offer.type === "Mieszkanie" || offer.type === "Dom")) {
    parts.push(`${offer.rooms} ${plural(offer.rooms, "pokój", "pokoje", "pokoi")}`);
  }
  return parts.join(", ");
}

function priceLabel(offer: OfferLike): string {
  if (!(offer.price > 0)) return "cena do negocjacji";
  const value = `${nf(offer.price, 0)} zł`;
  if (offer.purpose === "wynajem") return `${value}/mies.`;
  // Cena za m² tylko dla działek i mieszkań — tam metraż jest jednoznaczny.
  const { building, lot } = offerAreas(offer);
  const perArea = offer.type === "Działka" ? lot : offer.type === "Mieszkanie" ? building : undefined;
  const perM2 = !perArea ? 0 : offer.priceM2 && offer.priceM2 > 0 ? offer.priceM2 : offer.price / perArea;
  return perM2 >= 1 ? `${value} (${nf(Math.round(perM2), 0)} zł/m²)` : value;
}

// Jedna cecha: z tytułu (biuro pisze tam najważniejsze) albo z listy cech ASARI.
function oneFeature(offer: OfferLike, titleLower: string): string | undefined {
  if (/zabudow\w*\s+wielorodzinn/.test(titleLower)) return "Pod zabudowę wielorodzinną.";
  if (/warunk\w*\s+zabudow|\bwz\b/.test(titleLower)) return "Z warunkami zabudowy.";
  if (/siedlisk/.test(titleLower)) return "Siedlisko.";
  const nearby = (offer.features ?? []).find((f) => /^(Jezioro|Las) w pobliżu$/.test(f));
  return nearby ? `${nearby}.` : undefined;
}

function statusNote(status: string): string | undefined {
  if (status === "Pending") return "Oferta zarezerwowana.";
  if (status === "Closed") return "Nieruchomość sprzedana.";
  if (status === "Cancelled") return "Oferta nieaktualna.";
  return undefined;
}

// Zakończenia od najdłuższego — wybierane tak, żeby cały opis zmieścił się w 155 znakach.
function closings(offer: OfferLike): string[] {
  const what = [
    (offer.allPhotoIds?.length ?? 0) > 0 ? "zdjęcia" : null,
    offer.geoLat && offer.geoLng ? "mapę" : null,
    "opis",
  ].filter(Boolean) as string[];
  const see = `Zobacz ${what.length > 1 ? `${what.slice(0, -1).join(", ")} i ${what[what.length - 1]}` : what[0]}`;
  return [
    `${see}. Biuro nieruchomości PRYZMAT, Barczewo, tel. ${COMPANY.phoneDisplay}.`,
    `${see}. Biuro nieruchomości PRYZMAT z Barczewa.`,
    `${see} – biuro PRYZMAT, Barczewo.`,
    "Biuro nieruchomości PRYZMAT, Barczewo.",
    "Biuro PRYZMAT, Barczewo.",
  ];
}

function truncateAtWord(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,.;:–-]+$/, "")}…`;
}

/**
 * Opis meta oferty, ok. 140–155 znaków, np.:
 * „Działka na sprzedaż, Maruny – 3089 m², 250 000 zł. Z warunkami zabudowy. Zobacz zdjęcia i mapę…”.
 * Miejscowość po przecinku, bez przyimka — „w Faryny” było błędem odmiany (raport T5).
 */
export function offerMetaDescription(offer: OfferLike, opts: { closing?: boolean } = {}): string {
  const titleLower = offer.title.toLowerCase();
  const location = offer.location && offer.location !== "—" ? `, ${offer.location}` : "";
  const facts = [metrics(offer), priceLabel(offer)].filter(Boolean).join(", ");
  const base = [
    `${typeHead(offer, titleLower)}${location} – ${facts}`.replace(/\.?$/, "."),
    statusNote(offer.status),
    oneFeature(offer, titleLower),
  ]
    .filter(Boolean)
    .join(" ");

  // Bez zakończenia (np. /llms.txt — dane biura są tam raz, w nagłówku).
  if (opts.closing === false) return base;
  for (const closing of closings(offer)) {
    const candidate = `${base} ${closing}`;
    if (candidate.length <= META_MAX) return candidate;
  }
  return truncateAtWord(base, META_MAX);
}

// ─── Daty i telefon ──────────────────────────────────────────────────────────

/**
 * Data W3C (RRRR-MM-DD) z wartości z bazy: Date, ISO, „2026-12-28 14:05:00” (format ASARI)
 * albo znacznik czasu w ms/s. Nierozpoznana wartość → undefined (lastmod wtedy pomijamy).
 */
export function toW3CDate(value: unknown): string | undefined {
  if (value == null || value === "") return undefined;
  let date: Date | undefined;
  if (value instanceof Date) date = value;
  else if (typeof value === "number" || /^\d{10,13}$/.test(String(value).trim())) {
    const n = Number(value);
    date = new Date(n < 1e12 ? n * 1000 : n);
  } else {
    const s = String(value).trim();
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    if (m) return isPlausible(new Date(`${m[1]}-${m[2]}-${m[3]}T12:00:00Z`)) ? `${m[1]}-${m[2]}-${m[3]}` : undefined;
    date = new Date(s);
  }
  return date && isPlausible(date) ? date.toISOString().slice(0, 10) : undefined;
}

function isPlausible(date: Date): boolean {
  const t = date.getTime();
  // Od 2000 r. do jutra — przyszłe daty Google traktuje jako błąd.
  return Number.isFinite(t) && t > Date.UTC(2000, 0, 1) && t < Date.now() + 86_400_000;
}

/** „503 397 360”, „+48 503-397-360”, „0048503397360” → „+48503397360”; inne formaty bez zmian (bez spacji). */
export function telHref(phone: string): string {
  const digits = phone.replace(/[^\d+]/g, "");
  if (/^\d{9}$/.test(digits)) return `+48${digits}`;
  if (/^48\d{9}$/.test(digits)) return `+${digits}`;
  if (/^0048\d{9}$/.test(digits)) return `+${digits.slice(2)}`;
  return digits;
}
