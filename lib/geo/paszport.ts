import { escapeHtml } from "@/lib/leads/escape";
import type { CardExtra } from "@/lib/leads/emails";
import { dataTable, link, list, section, small } from "@/lib/email/layout";
import { geoportalUrl, norm, type ParcelLookup } from "./uldk";
import type { MpzpLookup } from "./mpzp";
import { GENERAL_PLANS_CHECKED_AT, GMINY, generalPlanFor } from "./plany-ogolne";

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

// Identyfikator TERYT może wskazać działkę w innej gminie niż wybrana w formularzu. Wtedy liczy się
// rejestr — inaczej klient dostałby plan ogólny niewłaściwej gminy.
function actualGmina(selected: string, commune: string | undefined): string {
  if (!commune || selected === "inna" || norm(commune).startsWith(norm(selected))) return selected;
  return GMINY.find((g) => g !== "inna" && norm(commune).startsWith(norm(g))) ?? "inna";
}

export function buildMiniResult(selectedGmina: string, parcel: ParcelLookup, mpzp: MpzpLookup | null): MiniResult {
  const gmina = actualGmina(selectedGmina, parcel.parcel?.commune);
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

// „Co dalej” dla klienta — wspólne dla strony (ParcelCheckForm) i maila z potwierdzeniem.
export function parcelNextStep(plan: string, gmina: string): string {
  if (fullPassportFor(plan, gmina)) {
    return "Pełny paszport działki — co wynika z planów gminy, co podnosi wartość i orientacyjny przedział ceny — przygotuje nasz pośrednik po krótkiej rozmowie (ok. 10 minut).";
  }
  if (gmina === "inna") {
    return "Ta gmina jest poza obszarem, dla którego przygotowujemy pełne paszporty działek. Oddzwonimy i powiemy, czy i jak możemy pomóc.";
  }
  if (plan === "budowa") {
    return "Pośrednik oddzwoni i podpowie, od czego zacząć: plan miejscowy albo warunki zabudowy, dokumenty i — jeśli trzeba — pomoc przy kredycie.";
  }
  return "Pośrednik oddzwoni i powie, czy ta działka jest w sprzedaży i co warto o niej sprawdzić przed zakupem.";
}

// Dlaczego nie ma danych działki — wspólne dla strony i maila z potwierdzeniem.
export function parcelMissingNote(status: MiniResult["parcelStatus"]): string {
  if (status === "error") {
    return "Rejestr działek nie odpowiedział w chwili wysłania formularza. Zgłoszenie mamy, a działkę sprawdzimy ręcznie.";
  }
  if (status === "ambiguous") {
    return "Do podanego opisu pasuje w rejestrze więcej niż jedno miejsce. Zgłoszenie mamy, a obręb i numer działki ustalimy w rozmowie.";
  }
  return "Nie znaleźliśmy tej działki w rejestrze po podanym opisie. Nic straconego — zgłoszenie mamy, a pośrednik ustali obręb i numer w rozmowie.";
}

export function paszportSection(r: MiniResult, plan: string, marketingConsent: boolean): CardExtra {
  const p = r.parcel;
  const m = r.mpzp;
  type Item = { label: string; text: string; links?: { label: string; url: string }[] };
  const items: Item[] = [
    {
      label: "Pełny paszport",
      text: fullPassportFor(plan, r.gmina)
        ? "TAK (właściciel w naszym obszarze) — przygotuj po rozmowie."
        : r.gmina === "inna"
          ? "NIE — gmina spoza obszaru; oddzwoń i oceń, czy pomagamy."
          : "NIE — kupujący/budujący; rozmowa i pomoc (dokumenty, kredyt, nasze oferty).",
    },
    p
      ? {
          label: "Działka",
          text: `${p.region} ${p.number} (gm. ${p.commune}), ID ${p.id}, ${p.areaM2 ? `ok. ${p.areaM2.toLocaleString("pl-PL")} m² z geometrii ULDK` : "powierzchnia: brak danych w ULDK"}.`,
          links: [{ label: "Mapa", url: p.geoportalUrl }],
        }
      : { label: "Działka", text: NOT_FOUND_NOTE[r.parcelStatus] ?? "brak danych" },
    { label: `Plan ogólny (${r.gmina})`, text: r.generalPlan?.summary ?? "gmina spoza listy — sprawdź w BIP" },
    m.status === "found"
      ? {
          label: "MPZP (sprawdzony środek działki)",
          text: `${m.name || "plan bez nazwy w rejestrze"} — uchwała ${m.resolution || "(brak numeru)"} z ${m.resolutionDate || "(brak daty)"}. Symbol przeznaczenia odczytaj z rysunku.`,
          links: [
            ...(m.textUrl ? [{ label: "Treść", url: m.textUrl }] : []),
            ...(m.drawingUrl ? [{ label: "Rysunek", url: m.drawingUrl }] : []),
          ],
        }
      : {
          label: "MPZP",
          text:
            m.status === "none"
              ? "brak planu w krajowej integracji w tym punkcie — sprawdź w gminie, czy jest WZ lub obszar uzupełnienia zabudowy."
              : "nie sprawdzono automatycznie — sprawdź w geoportalu gminy.",
        },
  ];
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

  const text = [
    "PASZPORT – SZKIC (dane z rejestrów, do uzupełnienia przez pośrednika)",
    ...items.map((i) => `${i.label}: ${i.text}${(i.links ?? []).map((l) => ` ${l.label}: ${l.url}`).join("")}`),
    "",
    "DO USTALENIA PRZED WYSŁANIEM PASZPORTU",
    ...todo.map((t) => `- ${t}`),
  ].join("\n");

  const html =
    section(
      "Paszport – szkic (dane z rejestrów)",
      dataTable(
        items.map((i) => ({
          label: i.label,
          valueHtml: escapeHtml(i.text) + (i.links?.length ? `<br>${i.links.map((l) => link(l.url, l.label)).join(" &nbsp;&middot;&nbsp; ")}` : ""),
        }))
      ) + small("Do uzupełnienia przez pośrednika.")
    ) + section("Do ustalenia przed wysłaniem paszportu", list(todo.map(escapeHtml)));
  return { html, text };
}
