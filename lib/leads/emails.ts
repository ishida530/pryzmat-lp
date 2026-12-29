import { COMPANY } from "@/lib/constants";
import {
  COLOR,
  SITE_LABEL,
  buttons,
  callout,
  dataTable,
  emailLayout,
  escapeMultiline,
  link,
  list,
  paragraph,
  phoneDigits,
  section,
  textFooter,
} from "@/lib/email/layout";
import { CHANNEL_LABEL, UNKNOWN_CHANNEL, normalizeChannel } from "@/lib/traffic-source";
import { escapeHtml } from "./escape";
import { INTENT_LABEL, PRIORITY_DEADLINE, PRIORITY_LABEL, type LeadCard, type Priority } from "./rules";

// Mail z kartą zgłoszenia dla biura (SPEC §1.3 krok 5, §1.4) — potwierdzenia dla klienta są w client-emails.ts.

export const FIELD_LABELS: Record<string, string> = {
  imie: "Imię",
  telefon: "Telefon",
  email: "E-mail",
  szukasz: "Czego szuka",
  cel: "Cel",
  rodzajNieruchomosci: "Rodzaj nieruchomości",
  miejscowosc: "Miejscowość",
  wiadomosc: "Wiadomość",
  source: "Źródło formularza",
  ofertaId: "ID oferty",
  gmina: "Gmina",
  lokalizacja: "Gdzie jest działka",
  plan: "Co planuje",
  uwagi: "Uwagi",
  dzialkaId: "Działka (ULDK)",
  zgodaMarketing: "Zgoda marketingowa (SMS/e-mail)",
};

// Dodatkowa sekcja karty, np. „Paszport – szkic” (SPEC §2.7 krok 6).
export interface CardExtra {
  html: string;
  text: string;
}

// Kolory pilności (tło + tekst na nim). Na pomarańczowym tekst jest ciemny: biały ma za mały kontrast (3,2:1).
export const PRIORITY_COLOR: Record<Priority, { bg: string; fg: string }> = {
  goracy: { bg: "#C0392B", fg: "#ffffff" },
  cieply: { bg: "#D97706", fg: "#1F1300" },
  zimny: { bg: "#2E6EC5", fg: "#ffffff" },
  spam: { bg: "#6B7280", fg: "#ffffff" },
};

const priceLabel = (price: number) =>
  price > 0 ? `${price.toLocaleString("pl-PL")} zł` : "cena do negocjacji";

export function cardSubject(card: LeadCard, name: string, phone: string): string {
  const what = [card.intentLabel ?? INTENT_LABEL[card.intent], card.propertyType ?? card.offer?.title?.slice(0, 40)]
    .filter(Boolean)
    .join(" – ");
  return `[${PRIORITY_LABEL[card.priority]}] ${what} – ${name}, ${phone}`;
}

// Źródło wejścia (payload.kanal) ma własny wiersz na karcie, więc nie powtarza się w „Treści zgłoszenia”.
const channelLine = (payload: Record<string, string>) => {
  const channel = normalizeChannel(payload.kanal);
  return `Skąd trafił: ${channel === UNKNOWN_CHANNEL ? "nieustalone (zapytaj w rozmowie)" : CHANNEL_LABEL[channel]}`;
};
const formEntries = (payload: Record<string, string>) => Object.entries(payload).filter(([k, v]) => k !== "kanal" && v);

const SMS_TITLE = "Szkic SMS (sprawdź przed wysłaniem)";
const footerNote = (now: Date) =>
  `Formularz na ${SITE_LABEL} · ${now.toLocaleString("pl-PL", { timeZone: "Europe/Warsaw" })}. Kliknij „Kontakt nawiązany” po pierwszym kontakcie z klientem (rozmowa albo wysłany SMS) — tak mierzymy czas reakcji. Pod tym samym linkiem zaznaczysz potem wynik (spotkanie, umowa, nic z tego, nieaktualne).`;

const bannerTitle = (card: LeadCard) =>
  [PRIORITY_LABEL[card.priority], card.intentLabel ?? INTENT_LABEL[card.intent], card.propertyType].filter(Boolean).join(" · ");

export function cardText(
  card: LeadCard,
  payload: Record<string, string>,
  sms: string,
  contactedUrl: string,
  extra?: CardExtra,
  now = new Date()
): string {
  const block = (title: string, lines: string[]) => ["", title, ...lines];
  return [
    `${bannerTitle(card)}: ${PRIORITY_DEADLINE[card.priority]}`,
    [payload.imie || "(bez imienia)", payload.telefon, payload.email].filter(Boolean).join(" · "),
    `Powody: ${card.reasons.join("; ")}`,
    channelLine(payload),
    ...(card.offer
      ? [`Oferta: ${card.offer.title} (${priceLabel(card.offer.price)}, ${card.offer.location}) ${COMPANY.website}/oferty/${card.offer.slug}`]
      : []),
    "",
    `Kontakt nawiązany (kliknij po pierwszym kontakcie): ${contactedUrl}`,
    ...(card.questions.length ? block("DOPYTAJ W ROZMOWIE", card.questions.map((q) => `- ${q}`)) : []),
    ...block(SMS_TITLE.toUpperCase(), [sms]),
    ...(extra ? ["", extra.text] : []),
    ...block(
      "TREŚĆ ZGŁOSZENIA",
      formEntries(payload).map(([k, v]) => `${FIELD_LABELS[k] ?? k}: ${v}`)
    ),
    "",
    footerNote(now),
    "",
    textFooter(),
  ].join("\n");
}

export function cardHtml(
  card: LeadCard,
  payload: Record<string, string>,
  sms: string,
  contactedUrl: string,
  extra?: CardExtra,
  now = new Date()
): string {
  const name = payload.imie || "(bez imienia)";
  const phone = payload.telefon ?? "";
  const dial = phoneDigits(phone);
  // Samotna połówka emoji (przycięty tekst) wywróciłaby encodeURIComponent, a z nim cały mail.
  const smsSafe = Array.from(sms).filter((ch) => !/^[\uD800-\uDFFF]$/.test(ch)).join("");
  const color = PRIORITY_COLOR[card.priority];

  const offer = card.offer
    ? paragraph(
        `<strong>Oferta:</strong> ${link(`${COMPANY.website}/oferty/${card.offer.slug}`, card.offer.title)} &middot; ${escapeHtml(priceLabel(card.offer.price))} &middot; ${escapeHtml(card.offer.location)}`,
        "margin:10px 0 0;font-size:15px;"
      )
    : "";

  return emailLayout({
    title: `${PRIORITY_LABEL[card.priority]} – ${name}`,
    preheader: `${name}, ${phone.slice(0, 40)} · ${PRIORITY_DEADLINE[card.priority]}`,
    banner: { title: bannerTitle(card), subtitle: PRIORITY_DEADLINE[card.priority], bg: color.bg, fg: color.fg },
    bodyHtml: [
      `<h1 style="margin:0 0 4px;font-family:Arial,Helvetica,sans-serif;font-size:22px;line-height:1.3;color:${COLOR.navy};word-break:break-word">${escapeHtml(name)}</h1>`,
      paragraph(
        `<strong>${dial ? link(`tel:${dial}`, phone, COLOR.navy) : escapeHtml(phone)}</strong>${payload.email ? ` &middot; ${escapeHtml(payload.email)}` : ""}`,
        "margin:0 0 6px;word-break:break-word;"
      ),
      paragraph(`Powody: ${escapeHtml(card.reasons.join("; "))}`, `margin:0;font-size:15px;color:${COLOR.muted};`),
      paragraph(escapeHtml(channelLine(payload)), `margin:4px 0 0;font-size:15px;color:${COLOR.muted};`),
      offer,
      // Bez rozpoznanego numeru przyciski tel:/sms: znikają — numer w oryginalnym zapisie jest wyżej i niżej.
      buttons([
        { href: dial && `tel:${dial}`, label: "Zadzwoń teraz" },
        { href: dial && `sms:${dial}?&body=${encodeURIComponent(smsSafe)}`, label: "Odpisz SMS-em", color: COLOR.blue },
        { href: contactedUrl, label: "✓ Kontakt nawiązany", color: COLOR.green },
      ]),
      card.questions.length ? section("Dopytaj w rozmowie", list(card.questions.map(escapeHtml))) : "",
      section(SMS_TITLE, callout(escapeMultiline(sms))),
      extra ? extra.html : "",
      section(
        "Treść zgłoszenia",
        dataTable(formEntries(payload).map(([k, v]) => ({ label: FIELD_LABELS[k] ?? k, valueHtml: escapeMultiline(v) })))
      ),
    ].join("\n"),
    footerHtml: `<div>${escapeHtml(footerNote(now))}</div>`,
  });
}
