import { COMPANY } from "@/lib/constants";
import { escapeHtml } from "./escape";
import { INTENT_LABEL, PRIORITY_DEADLINE, PRIORITY_LABEL, type LeadCard } from "./rules";

// Mail z kartą zgłoszenia dla biura (SPEC §1.3 krok 5, §1.4) i stałe potwierdzenie dla klienta (§1.7).

export const FIELD_LABELS: Record<string, string> = {
  imie: "Imię",
  telefon: "Telefon",
  email: "E-mail",
  szukasz: "Czego szuka",
  cel: "Cel",
  rodzajNieruchomosci: "Rodzaj nieruchomości",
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

const PRIORITY_COLOR: Record<string, string> = {
  goracy: "#C0392B",
  cieply: "#D97706",
  zimny: "#2E6EC5",
  spam: "#6B7280",
};

const priceLabel = (price: number) =>
  price > 0 ? `${price.toLocaleString("pl-PL")} zł` : "cena do negocjacji";

export function cardSubject(card: LeadCard, name: string, phone: string): string {
  const what = [card.intentLabel ?? INTENT_LABEL[card.intent], card.propertyType ?? card.offer?.title?.slice(0, 40)]
    .filter(Boolean)
    .join(" – ");
  return `[${PRIORITY_LABEL[card.priority]}] ${what} – ${name}, ${phone}`;
}

export function cardText(
  card: LeadCard,
  payload: Record<string, string>,
  sms: string,
  contactedUrl: string,
  extra?: CardExtra
): string {
  const lines = [
    `${PRIORITY_LABEL[card.priority]}: ${PRIORITY_DEADLINE[card.priority]}`,
    `Powody: ${card.reasons.join("; ")}`,
    `Kim jest: ${card.intentLabel ?? INTENT_LABEL[card.intent]}`,
    card.offer ? `Oferta: ${card.offer.title} (${priceLabel(card.offer.price)}) ${COMPANY.website}/oferty/${card.offer.slug}` : "",
    card.questions.length ? `Dopytaj:\n- ${card.questions.join("\n- ")}` : "",
    `Szkic SMS:\n${sms}`,
    `Kontakt nawiązany (kliknij po pierwszym kontakcie): ${contactedUrl}`,
    extra ? `\n${extra.text}` : "",
    "",
    ...Object.entries(payload)
      .filter(([, v]) => v)
      .map(([k, v]) => `${FIELD_LABELS[k] ?? k}: ${v}`),
  ];
  return lines.filter((l) => l !== "").join("\n");
}

export function cardHtml(
  card: LeadCard,
  payload: Record<string, string>,
  sms: string,
  contactedUrl: string,
  extra?: CardExtra
): string {
  const phone = payload.telefon ?? "";
  const color = PRIORITY_COLOR[card.priority];
  const button = (href: string, label: string, bg: string) =>
    `<a href="${escapeHtml(href)}" style="display:inline-block;background:${bg};color:#fff;text-decoration:none;font-weight:700;padding:10px 16px;border-radius:8px;margin:0 8px 8px 0">${label}</a>`;

  const rows = Object.entries(payload)
    .filter(([, v]) => v)
    .map(
      ([k, v]) => `<tr>
        <td style="padding:5px 14px 5px 0;font-weight:600;color:#1B3A6B;white-space:nowrap;vertical-align:top">${escapeHtml(FIELD_LABELS[k] ?? k)}</td>
        <td style="padding:5px 0;color:#374151;white-space:pre-line">${escapeHtml(v)}</td>
      </tr>`
    )
    .join("");

  const offer = card.offer
    ? `<p style="margin:12px 0 0"><b>Oferta:</b> <a href="${COMPANY.website}/oferty/${escapeHtml(card.offer.slug)}" style="color:#2E6EC5">${escapeHtml(card.offer.title)}</a> · ${escapeHtml(priceLabel(card.offer.price))} · ${escapeHtml(card.offer.location)}</p>`
    : "";

  const questions = card.questions.length
    ? `<p style="margin:16px 0 4px;font-weight:700;color:#1B3A6B">Dopytaj w rozmowie</p>
       <ul style="margin:0;padding-left:18px;color:#374151">${card.questions.map((q) => `<li>${escapeHtml(q)}</li>`).join("")}</ul>`
    : "";

  return `
  <div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;color:#111827">
    <div style="background:${color};color:#fff;padding:16px 24px;border-radius:10px 10px 0 0">
      <p style="margin:0;font-size:20px;font-weight:800">${PRIORITY_LABEL[card.priority]} · ${escapeHtml(card.intentLabel ?? INTENT_LABEL[card.intent])}${card.propertyType ? ` · ${escapeHtml(card.propertyType)}` : ""}</p>
      <p style="margin:4px 0 0;font-size:13px">${escapeHtml(PRIORITY_DEADLINE[card.priority])}</p>
    </div>
    <div style="border:1px solid #e5e7eb;border-top:none;padding:20px 24px;border-radius:0 0 10px 10px;background:#fff">
      <p style="margin:0 0 4px"><b>${escapeHtml(payload.imie || "(bez imienia)")}</b> · ${escapeHtml(phone)}${payload.email ? ` · ${escapeHtml(payload.email)}` : ""}</p>
      <p style="margin:0;color:#4B5563">Powody: ${escapeHtml(card.reasons.join("; "))}</p>
      ${offer}
      <div style="margin:16px 0 4px">
        ${button(`tel:${phone}`, "Zadzwoń teraz", "#1B3A6B")}
        ${button(`sms:${phone}?&body=${encodeURIComponent(sms)}`, "Odpisz SMS-em", "#2E6EC5")}
        ${button(contactedUrl, "✓ Kontakt nawiązany", "#15803D")}
      </div>
      ${questions}
      <p style="margin:16px 0 4px;font-weight:700;color:#1B3A6B">Szkic SMS (sprawdź przed wysłaniem)</p>
      <p style="margin:0;padding:10px 12px;background:#F3F4F6;border-radius:8px;color:#374151">${escapeHtml(sms)}</p>
      ${extra ? extra.html : ""}
      <hr style="border:none;border-top:1px solid #f3f4f6;margin:20px 0" />
      <p style="margin:0 0 6px;font-weight:700;color:#1B3A6B">Treść zgłoszenia</p>
      <table style="border-collapse:collapse;width:100%">${rows}</table>
      <p style="margin:16px 0 0;font-size:11px;color:#9ca3af">Formularz na ${COMPANY.website} · ${new Date().toLocaleString("pl-PL", { timeZone: "Europe/Warsaw" })}. Kliknij „Kontakt nawiązany” po pierwszym kontakcie z klientem (rozmowa albo wysłany SMS) — tak mierzymy czas reakcji.</p>
    </div>
  </div>`;
}

export const CONFIRMATION_SUBJECT = `Otrzymaliśmy Twoje zgłoszenie – ${COMPANY.name} (${COMPANY.shortName})`;

export function confirmationText(name: string): string {
  return [
    name ? `Dzień dobry, ${name}!` : "Dzień dobry,",
    "",
    `dziękujemy za wiadomość. ${COMPANY.callbackPromise}`,
    `Jeśli sprawa jest pilna, zadzwoń: ${COMPANY.phoneDisplay}.`,
    "",
    `${COMPANY.name} · ${COMPANY.shortName} · ${COMPANY.address.full} · ${COMPANY.website.replace(/^https?:\/\//, "")}`,
    `Twoje dane przetwarzamy, żeby odpowiedzieć na zgłoszenie. Szczegóły: ${COMPANY.website}/polityka-prywatnosci`,
  ].join("\n");
}

export function confirmationHtml(name: string): string {
  return `<div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;color:#374151;line-height:1.6">
    ${confirmationText(name)
      .split("\n")
      .map((line) => (line ? `<p style="margin:0 0 8px">${escapeHtml(line)}</p>` : ""))
      .join("")}
  </div>`;
}
