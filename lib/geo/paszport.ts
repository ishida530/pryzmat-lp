import { escapeHtml } from "@/lib/leads/escape";
import type { CardExtra } from "@/lib/leads/emails";
import { geoportalUrl, type ParcelLookup } from "./uldk";
import type { MpzpLookup } from "./mpzp";
import { GENERAL_PLANS_CHECKED_AT, generalPlanFor } from "./plany-ogolne";

// Mini-wynik dla klienta (SPEC §2.3 pkt 2) i sekcja „Paszport – szkic” w karcie dla biura.
// Tylko fakty z rejestrów, każde ze źródłem. Nigdy „można budować” (SPEC §2.9).

export interface MiniResult {
  checkedAt: string; // dd.mm.rrrr
  gmina: string;
  parcel: {
    id: string;
    number: string;
    region: string;
    commune: string;
    areaM2: number | null;
    outline: [number, number][] | null;
    geoportalUrl: string;
  } | null;
  parcelStatus: ParcelLookup["status"];
  generalPlan: { summary: string; sourceUrl: string | null; checkedAt: string } | null;
  mpzp:
    | { status: "found"; name: string; resolution: string; resolutionDate: string; textUrl: string | null; drawingUrl: string | null }
    | { status: "none" | "error" | "skipped" };
}

export function buildMiniResult(gmina: string, parcel: ParcelLookup, mpzp: MpzpLookup | null): MiniResult {
  const plan = generalPlanFor(gmina);
  const p = parcel.parcel;
  return {
    checkedAt: new Date().toLocaleDateString("pl-PL", { timeZone: "Europe/Warsaw" }),
    gmina,
    parcel: p
      ? {
          id: p.id,
          number: p.number,
          region: p.region,
          commune: p.commune,
          areaM2: p.areaM2,
          outline: p.outline,
          geoportalUrl: geoportalUrl(p.id),
        }
      : null,
    parcelStatus: parcel.status,
    generalPlan: plan ? { summary: plan.summary, sourceUrl: plan.sourceUrl, checkedAt: GENERAL_PLANS_CHECKED_AT } : null,
    mpzp: !mpzp
      ? { status: "skipped" }
      : mpzp.status === "found"
        ? { status: "found", ...mpzp.plan }
        : { status: mpzp.status },
  };
}

const NOT_FOUND_NOTE: Record<string, string> = {
  unparsed: "nie rozpoznano obrębu i numeru w opisie — ustal w rozmowie",
  not_found: "ULDK nie znalazł działki po opisie — ustal obręb i numer w rozmowie",
  ambiguous: "kilka obrębów o tej nazwie — dopytaj o gminę/obręb",
  error: "ULDK nie odpowiedział — sprawdź ręcznie w geoportalu",
};

// Decyzja „prezesa” (SPEC §2.1, §2.3): pełny paszport z przedziałem ceny tylko dla właścicieli
// (sprzedaż, wycena) w obsługiwanych gminach. Kupujący i budujący dostają rozmowę, nie raport.
export const fullPassportFor = (plan: string, gmina: string) =>
  (plan === "sprzedaz" || plan === "wartosc") && gmina !== "inna";

export function paszportSection(r: MiniResult, plan: string, marketingConsent: boolean): CardExtra {
  const lines: string[] = [];
  const p = r.parcel;
  lines.push(
    p
      ? `Działka: ${p.region} ${p.number} (gm. ${p.commune}), ID ${p.id}, ${p.areaM2 ? `ok. ${p.areaM2.toLocaleString("pl-PL")} m² z geometrii ULDK` : "powierzchnia: brak danych w ULDK"}. Mapa: ${p.geoportalUrl}`
      : `Działka: ${NOT_FOUND_NOTE[r.parcelStatus] ?? "brak danych"}`
  );
  lines.push(`Plan ogólny (${r.gmina}): ${r.generalPlan?.summary ?? "gmina spoza listy — sprawdź w BIP"}`);
  if (r.mpzp.status === "found") {
    lines.push(
      `MPZP (sprawdzony środek działki): ${r.mpzp.name} — uchwała ${r.mpzp.resolution} z ${r.mpzp.resolutionDate}.` +
        `${r.mpzp.textUrl ? ` Treść: ${r.mpzp.textUrl}` : ""}${r.mpzp.drawingUrl ? ` Rysunek: ${r.mpzp.drawingUrl}` : ""}` +
        " Symbol przeznaczenia odczytaj z rysunku."
    );
  } else if (r.mpzp.status === "none") {
    lines.push("MPZP: brak planu w krajowej integracji w tym punkcie — sprawdź w gminie, czy jest WZ lub obszar uzupełnienia zabudowy.");
  } else {
    lines.push("MPZP: nie sprawdzono automatycznie — sprawdź w geoportalu gminy.");
  }
  const full = fullPassportFor(plan, r.gmina);
  lines.unshift(
    full
      ? "Pełny paszport: TAK (właściciel w naszym obszarze) — przygotuj po rozmowie."
      : r.gmina === "inna"
        ? "Pełny paszport: NIE — gmina spoza obszaru; oddzwoń i oceń, czy pomagamy."
        : "Pełny paszport: NIE — kupujący/budujący; rozmowa i pomoc (dokumenty, kredyt, nasze oferty)."
  );
  const followUp = marketingConsent
    ? "Follow-up: dzień 1–2 paszport mailem + propozycja spotkania; dzień 7 telefon; dzień 30 SMS (jeśli „sprawdza wartość”); dzień 90 wiadomość o zmianach"
    : "Follow-up: dzień 1–2 paszport mailem + propozycja spotkania; dzień 7 telefon. Brak zgody marketingowej — bez SMS-ów po 30 i 90 dniach";
  const todo = [
    "Strefa planu ogólnego i obszar uzupełnienia zabudowy (geoportal gminy)",
    "Symbol przeznaczenia w MPZP (jeśli jest plan)",
    "Dojazd i media: potwierdzone / do sprawdzenia",
    "Orientacyjna cena: przedział, tylko pośrednik, z dopiskiem „nie jest to operat szacunkowy”",
    followUp,
  ];

  const text = ["PASZPORT – SZKIC (dane z rejestrów, do uzupełnienia przez pośrednika)", ...lines, "Do ustalenia:", ...todo.map((t) => `- ${t}`)].join("\n");

  const linkify = (line: string) =>
    escapeHtml(line).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#2E6EC5">$1</a>');
  const html = `
      <p style="margin:16px 0 4px;font-weight:700;color:#1B3A6B">Paszport – szkic (dane z rejestrów)</p>
      <ul style="margin:0;padding-left:18px;color:#374151">${lines.map((l) => `<li style="margin-bottom:4px">${linkify(l)}</li>`).join("")}</ul>
      <p style="margin:10px 0 4px;font-weight:600;color:#1B3A6B">Do ustalenia przed wysłaniem paszportu</p>
      <ul style="margin:0;padding-left:18px;color:#6B7280;font-size:13px">${todo.map((t) => `<li>${escapeHtml(t)}</li>`).join("")}</ul>`;
  return { html, text };
}
