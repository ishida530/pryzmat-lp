import { COMPANY } from "@/lib/constants";
import {
  SITE_LABEL,
  buttons,
  callout,
  dataTable,
  emailLayout,
  escapeMultiline,
  heading1,
  link,
  list,
  paragraph,
  phoneDigits,
  section,
  small,
  textFooter,
} from "@/lib/email/layout";
import { fullPassportFor, parcelMissingNote, parcelNextStep, type MiniResult } from "@/lib/geo/paszport";
import { MINI_DISCLAIMER } from "@/lib/geo/plany-ogolne";
import { escapeHtml } from "./escape";
import type { LeadOffer, ParcelPlan } from "./rules";

// Potwierdzenia dla klienta (SPEC §1.7): stałe teksty, bez AI.
// UWAGA na nadużycia: adres e-mail wpisuje osoba wypełniająca formularz, więc ta wiadomość może trafić
// do kogoś obcego. Dlatego NIE powtarzamy wolnego tekstu (wiadomość, uwagi, opis lokalizacji), telefon
// skracamy do trzech ostatnich cyfr, a imię pokazujemy tylko, gdy wygląda jak imię.

export interface ClientEmail {
  subject: string;
  html: string;
  text: string;
}

const NAME = new RegExp("^\\p{L}[\\p{L}\\p{M}'’-]*$", "u");

/** Imię do powitania albo "": tylko jedno słowo z liter, do 20 znaków. Inaczej witamy bez imienia. */
export function greetingName(raw: string | undefined): string {
  const name = (raw ?? "").trim();
  return name.length <= 20 && NAME.test(name) ? name : "";
}

const greeting = (name: string) => (name ? `Dzień dobry, ${name}!` : "Dzień dobry!");

function maskedPhone(raw: string | undefined): string {
  const digits = phoneDigits(raw).replace(/\D/g, "");
  return digits.length === 9 || (digits.length === 11 && digits.startsWith("48")) ? `numer kończący się na ${digits.slice(-3)}` : "";
}

const pick = (map: Record<string, string>, key: string | undefined) =>
  key && Object.prototype.hasOwnProperty.call(map, key) ? map[key] : "";

const TOPIC: Record<string, string> = {
  kupno: "kupno nieruchomości",
  sprzedaz: "sprzedaż nieruchomości",
  wynajem: "szukam mieszkania do wynajęcia",
  zarzadzanie: "zarządzanie najmem",
  inne: "inne zapytanie",
};
// Pole „cel” z formularza na stronie głównej: wynajem zleca tam właściciel.
const GOAL: Record<string, string> = {
  sprzedaz: "sprzedaż nieruchomości",
  wynajem: "wynajem nieruchomości",
  zarzadzanie: "zarządzanie najmem",
};
const PROPERTY: Record<string, string> = {
  mieszkanie: "mieszkanie",
  dom: "dom",
  dzialka: "działka",
  inne: "inna nieruchomość",
};
const PREPARE: Record<string, string> = {
  kupno: "budżet, wybrane miejscowości i termin zakupu",
  sprzedaz: "adres lub numer działki, metraż i numer księgi wieczystej",
  wynajem: "miejscowość, budżet i datę, od kiedy potrzebne jest mieszkanie",
  zarzadzanie: "adres i metraż mieszkania oraz datę, od kiedy mamy się nim zająć",
};

const PARCEL_PLAN_CLIENT: Record<ParcelPlan, string> = {
  sprzedaz: "sprzedaż działki",
  wartosc: "sprawdzenie wartości działki",
  budowa: "budowa na działce",
  kupno: "zakup działki",
};

const receivedAt = (now: Date) =>
  now.toLocaleString("pl-PL", { timeZone: "Europe/Warsaw", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });

const PRIVACY_URL = `${COMPANY.website}/polityka-prywatnosci`;
const WHY = `Otrzymujesz tę wiadomość, bo ten adres e-mail podano w formularzu na ${SITE_LABEL}. Jeśli to pomyłka, zignoruj tę wiadomość albo daj nam znać.`;
const PRIVACY = "Twoje dane przetwarzamy, żeby odpowiedzieć na zgłoszenie. Szczegóły:";
const clientFooterHtml = `<div>${escapeHtml(WHY)}</div><div>${escapeHtml(PRIVACY)} ${link(PRIVACY_URL, "polityka prywatności")}.</div>`;
const clientFooterText = `${WHY}\n${PRIVACY} ${PRIVACY_URL}\n\n${textFooter()}`;

const HOURS = `${COMPANY.hours.weekdays}, ${COMPANY.hours.saturday}, ${COMPANY.hours.sunday}`;
const REPLY = "Chcesz coś dodać lub podać dogodną godzinę? Odpowiedz na tę wiadomość.";
const callButton = () => buttons([{ href: `tel:${COMPANY.phone}`, label: `Zadzwoń: ${COMPANY.phoneDisplay}` }]);
const callText = (lead: string) => `${lead} Zadzwoń: ${COMPANY.phoneDisplay}\nGodziny pracy: ${HOURS}`;

const stepsText = (steps: string[]) => (steps.length > 1 ? steps.map((s, i) => `${i + 1}. ${s}`) : steps);

type Row = { label: string; value: string; url?: string };
const rowsHtml = (rows: Row[]) =>
  dataTable(rows.map((r) => ({ label: r.label, valueHtml: r.url ? link(r.url, r.value) : escapeMultiline(r.value) })));
const rowsText = (rows: Row[]) =>
  rows.filter((r) => r.value).map((r) => `${r.label}: ${r.value}${r.url ? ` ${r.url}` : ""}`);

// ── Formularz kontaktowy ────────────────────────────────────────────────

export function contactConfirmation(
  payload: Record<string, string>,
  offer: LeadOffer | null,
  now = new Date()
): ClientEmail {
  const hello = greeting(greetingName(payload.imie));
  const prepare = offer ? "pytania o ofertę i dogodne terminy oglądania" : pick(PREPARE, payload.szukasz);
  const steps = [
    "Pośrednik przeczyta zgłoszenie i zadzwoni na podany numer.",
    ...(prepare ? [`Przed rozmową warto przygotować: ${prepare}.`] : []),
  ];
  const rows: Row[] = [
    { label: "Temat", value: payload.source === "barczewo_lead" ? "działka inwestycyjna w Barczewie" : pick(TOPIC, payload.szukasz) || pick(GOAL, payload.cel) },
    { label: "Rodzaj", value: pick(PROPERTY, payload.rodzajNieruchomosci) },
    { label: "Oferta", value: offer?.title ?? "", url: offer ? `${COMPANY.website}/oferty/${encodeURIComponent(offer.slug)}` : undefined },
    { label: "Oddzwonimy na", value: maskedPhone(payload.telefon) },
    { label: "Otrzymano", value: receivedAt(now) },
  ].filter((r) => r.value);
  const offersUrl = `${COMPANY.website}/oferty`;

  return {
    subject: `Otrzymaliśmy Twoje zgłoszenie – ${COMPANY.name} (${COMPANY.shortName})`,
    html: emailLayout({
      title: "Otrzymaliśmy Twoje zgłoszenie",
      preheader: COMPANY.callbackPromise,
      bodyHtml: [
        heading1(hello),
        paragraph("Dziękujemy za wiadomość. Twoje zgłoszenie już do nas dotarło."),
        callout(`<strong>${escapeHtml(COMPANY.callbackPromise)}</strong>`),
        section("Co dalej", list(steps.map(escapeHtml), steps.length > 1)),
        section("Twoje zgłoszenie", rowsHtml(rows)),
        section("Pilna sprawa?", paragraph("Zadzwoń do nas, nie musisz czekać na telefon.", "margin:0;") + callButton() + small(escapeHtml(HOURS))),
        paragraph(`${escapeHtml(REPLY)} Aktualne oferty znajdziesz ${link(offersUrl, "na naszej stronie")}.`, "margin:20px 0 0;font-size:15px;"),
      ].join("\n"),
      footerHtml: clientFooterHtml,
    }),
    text: [
      hello,
      "",
      "Dziękujemy za wiadomość. Twoje zgłoszenie już do nas dotarło.",
      COMPANY.callbackPromise,
      "",
      "CO DALEJ",
      ...stepsText(steps),
      "",
      "TWOJE ZGŁOSZENIE",
      ...rowsText(rows),
      "",
      callText("Pilna sprawa?"),
      "",
      REPLY,
      `Aktualne oferty: ${offersUrl}`,
      "",
      clientFooterText,
    ].join("\n"),
  };
}

// ── Paszport działki ────────────────────────────────────────────────────

type Link = { label: string; url: string };
type Finding = { title: string; text: string; links: Link[] };

// Te same fakty i zastrzeżenia, które klient widzi na stronie po wysłaniu formularza (ParcelCheckForm).
function findings(r: MiniResult): Finding[] {
  const out: Finding[] = [];
  const outside = r.gmina === "inna"; // poza obszarem nie obiecujemy pracy nad działką
  if (r.generalPlan) {
    out.push({
      title: "Plan ogólny gminy",
      text: `${r.generalPlan.summary} Stan na ${r.generalPlan.checkedAt}.`,
      links: r.generalPlan.sourceUrl ? [{ label: "Źródło: e-mapa.net", url: r.generalPlan.sourceUrl }] : [],
    });
  }
  const m = r.mpzp;
  if (m.status === "found") {
    const act = m.resolution ? ` (uchwała ${m.resolution}${m.resolutionDate ? ` z ${m.resolutionDate}` : ""})` : "";
    out.push({
      title: "Plan miejscowy (MPZP)",
      text: `Według krajowej bazy planów środek działki leży w obszarze planu miejscowego${act}. Co plan przewiduje dla tej działki i czy obejmuje ją całą, ${outside ? "pokazuje rysunek planu" : "odczytamy z rysunku planu"}.`,
      links: [
        ...(m.textUrl ? [{ label: "Treść uchwały", url: m.textUrl }] : []),
        ...(m.drawingUrl ? [{ label: "Rysunek planu", url: m.drawingUrl }] : []),
      ],
    });
  } else if (m.status === "none") {
    out.push({
      title: "Plan miejscowy (MPZP)",
      text: "W krajowej bazie planów nie ma planu miejscowego dla tego miejsca. To jeszcze nic nie przesądza — " +
        `${outside ? "w urzędzie gminy można sprawdzić" : "sprawdzimy w gminie"}, czy działka leży w obszarze uzupełnienia zabudowy i czy wydano dla niej decyzję o warunkach zabudowy.`,
      links: [],
    });
  } else if (r.parcel) {
    out.push({
      title: "Plan miejscowy (MPZP)",
      text: "Nie udało się tego sprawdzić automatycznie. Wrócimy do tego w rozmowie.",
      links: [],
    });
  }
  return out;
}

export function parcelConfirmation(
  input: { name?: string; phone: string; plan: ParcelPlan; result: MiniResult },
  now = new Date()
): ClientEmail {
  const { plan, result } = input;
  const p = result.parcel;
  const hello = greeting(greetingName(input.name));
  const intro = p
    ? "Dziękujemy za zgłoszenie. Poniżej znajdziesz to, co już wiemy o działce z publicznych rejestrów."
    : "Dziękujemy za zgłoszenie działki. Już do nas dotarło.";
  const steps = [
    parcelNextStep(plan, result.gmina),
    ...(fullPassportFor(plan, result.gmina)
      ? ["Przed rozmową warto przygotować: numer księgi wieczystej oraz informacje o dojeździe i mediach."]
      : []),
  ];
  const parcelRows: Row[] = p
    ? [
        { label: "Działka", value: `nr ${p.number}, obręb ${p.region}` },
        { label: "Gmina", value: p.commune },
        { label: "Powierzchnia z zarysu", value: p.areaM2 ? `ok. ${p.areaM2.toLocaleString("pl-PL")} m²` : "" },
        { label: "Identyfikator", value: p.id },
        { label: "Mapa", value: "Zobacz w Geoportalu", url: p.geoportalUrl },
      ]
    : [];
  const parcelNote = p
    ? `${p.areaM2 ? "Powierzchnia w ewidencji może się nieco różnić. " : ""}To nie ta działka? Nic nie szkodzi, numer ustalimy w rozmowie.`
    : "";
  const missing = p ? "" : parcelMissingNote(result.parcelStatus);
  const facts = findings(result);
  const rows: Row[] = [
    { label: "Cel", value: PARCEL_PLAN_CLIENT[plan] },
    { label: "Gmina", value: p ? "" : result.gmina === "inna" ? "inna gmina" : result.gmina },
    { label: "Oddzwonimy na", value: maskedPhone(input.phone) },
    { label: "Otrzymano", value: receivedAt(now) },
  ].filter((r) => r.value);
  const official = `Wypis i wyrys z planu (oficjalny dokument) wydaje urząd gminy na wniosek.${result.gmina === "inna" ? "" : " Pomożemy go złożyć."}`;
  // Tylko źródła, z których naprawdę są dane w tej wiadomości.
  const sources = [
    p ? "GUGiK, ULDK" : "",
    result.mpzp.status === "found" || result.mpzp.status === "none"
      ? "Krajowa Integracja Miejscowych Planów Zagospodarowania Przestrzennego (GUGiK)"
      : "",
    result.generalPlan ? "e-mapa.net (plany ogólne)" : "",
  ].filter(Boolean);
  const legal =
    sources.length
      ? `Źródło: ${sources.join("; ")}. ${MINI_DISCLAIMER(result.checkedAt)}`
      : "";

  return {
    subject: `Otrzymaliśmy Twoje zgłoszenie działki – ${COMPANY.name} (${COMPANY.shortName})`,
    html: emailLayout({
      title: "Otrzymaliśmy Twoje zgłoszenie działki",
      preheader: p ? `Działka nr ${p.number}, obręb ${p.region}. ${COMPANY.callbackPromise}` : COMPANY.callbackPromise,
      bodyHtml: [
        heading1(hello),
        paragraph(escapeHtml(intro)),
        callout(`<strong>${escapeHtml(COMPANY.callbackPromise)}</strong>`),
        p
          ? section("Sprawdzona działka", rowsHtml(parcelRows) + small(escapeHtml(parcelNote)))
          : section("Działka", paragraph(escapeHtml(missing), "margin:0;font-size:15px;")),
        ...facts.map((f) =>
          section(
            f.title,
            paragraph(escapeHtml(f.text), "margin:0;font-size:15px;") +
              (f.links.length ? small(f.links.map((l) => link(l.url, l.label)).join(" &nbsp;&middot;&nbsp; ")) : "")
          )
        ),
        section("Co dalej", list(steps.map(escapeHtml), steps.length > 1) + small(escapeHtml(official))),
        section("Twoje zgłoszenie", rowsHtml(rows)),
        section("Nie chcesz czekać?", paragraph("Zadzwoń do nas i powiedz, że chodzi o zgłoszoną działkę.", "margin:0;") + callButton() + small(escapeHtml(HOURS))),
        paragraph(escapeHtml(REPLY), "margin:20px 0 0;font-size:15px;"),
        legal ? small(escapeHtml(legal)) : "",
      ].join("\n"),
      footerHtml: clientFooterHtml,
    }),
    text: [
      hello,
      "",
      intro,
      COMPANY.callbackPromise,
      "",
      ...(p ? ["SPRAWDZONA DZIAŁKA", ...rowsText(parcelRows), parcelNote] : ["DZIAŁKA", missing]),
      "",
      ...facts.flatMap((f) => [f.title.toUpperCase(), f.text, ...f.links.map((l) => `${l.label}: ${l.url}`), ""]),
      "CO DALEJ",
      ...stepsText(steps),
      official,
      "",
      "TWOJE ZGŁOSZENIE",
      ...rowsText(rows),
      "",
      callText("Nie chcesz czekać?"),
      "",
      REPLY,
      ...(legal ? ["", legal] : []),
      "",
      clientFooterText,
    ].join("\n"),
  };
}
