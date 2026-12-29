import { COMPANY } from "@/lib/constants";
import { escapeHtml } from "@/lib/leads/escape";

// Wspólny układ wszystkich maili (docs/SZABLONY-maili.md). Zasady programów pocztowych:
// tabele z role="presentation", style inline, 600 px, bez WebP i SVG, całość < 100 KB (Gmail obcina od 102 KB).
//
// Umowa co do bezpieczeństwa: parametry nazwane `...Html` to GOTOWY HTML (escapeHtml robi wywołujący),
// wszystkie inne teksty są tu przepuszczane przez escapeHtml, a adresy — przez safeHref.

export const COLOR = {
  navy: "#1B3A6B",
  blue: "#2559A8", // brand.blue przyciemniony, żeby linki miały kontrast AA także na jasnym tle
  green: "#15803D",
  ink: "#1F2937",
  muted: "#4B5563",
  line: "#E2E8F0",
  tint: "#F0F4F9",
  page: "#E9EEF5",
} as const;

const FONT = "font-family:Arial,Helvetica,sans-serif;";
const LOGO_URL = `${COMPANY.website}/images/email-logo.png`;
export const SITE_LABEL = COMPANY.website.replace(/^https?:\/\//, "");

/** Tylko znane schematy; reszta (np. javascript:) daje pusty adres, czyli brak linku. */
export function safeHref(url: string | null | undefined): string {
  const u = (url ?? "").trim();
  return /^(https?:\/\/|tel:\+?\d|sms:\+?\d|mailto:)/i.test(u) ? u : "";
}

/**
 * Pierwszy numer z pola „telefon” (wolny tekst) w postaci do tel:/sms:; "" gdy nie ma numeru.
 * Dopiski („500 000 000 (16-20)”, drugi numer) są odcinane: numer polski ma 9 cyfr, z prefiksem 48 — 11.
 */
export function phoneDigits(raw: string | undefined): string {
  const m = (raw ?? "").replace(/\(0\)/g, " ").match(/\+?\(?\+?\d[\d\s().\-]{5,}\d/);
  if (!m) return "";
  const digits = m[0].replace(/\D/g, "").replace(/^00/, "");
  const international = m[0].includes("+") || /^\D*00/.test(m[0]);
  if (digits.startsWith("48") && digits.length >= 11) return `+${digits.slice(0, 11)}`;
  if (international) return `+${digits.slice(0, 15)}`;
  return digits.length > 11 ? digits.slice(0, 9) : digits;
}

/** Escapowanie z zachowaniem podziału wierszy (Outlook nie zna white-space:pre-line). */
export const escapeMultiline = (value: string) => escapeHtml(value).replace(/\r\n|\r|\n/g, "<br>");

export function link(url: string | null | undefined, label: string, color: string = COLOR.blue): string {
  const href = safeHref(url);
  return href
    ? `<a href="${escapeHtml(href)}" style="color:${color};text-decoration:underline">${escapeHtml(label)}</a>`
    : escapeHtml(label);
}

export const paragraph = (html: string, style = "") =>
  `<p style="margin:0 0 14px;${FONT}font-size:16px;line-height:1.55;color:${COLOR.ink};${style}">${html}</p>`;

export const small = (html: string) =>
  `<p style="margin:8px 0 0;${FONT}font-size:13px;line-height:1.5;color:${COLOR.muted}">${html}</p>`;

export const heading1 = (text: string) =>
  `<h1 style="margin:0 0 12px;${FONT}font-size:24px;line-height:1.25;font-weight:700;color:${COLOR.navy}">${escapeHtml(text)}</h1>`;

/** Sekcja: nagłówek + treść, z odstępem od poprzedniej. */
export function section(title: string, contentHtml: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:24px 0 0">
<h2 style="margin:0 0 10px;${FONT}font-size:18px;line-height:1.3;font-weight:700;color:${COLOR.navy}">${escapeHtml(title)}</h2>
${contentHtml}</td></tr></table>`;
}

/** Tabela „etykieta – wartość”. Puste wartości wypadają. */
export function dataTable(rows: { label: string; valueHtml: string }[]): string {
  const cell = `${FONT}font-size:15px;line-height:1.45;vertical-align:top;border-top:1px solid ${COLOR.line};word-wrap:break-word;word-break:break-word;`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;table-layout:fixed;border-bottom:1px solid ${COLOR.line}">${rows
    .filter((r) => r.valueHtml)
    .map(
      (r) => `<tr>
<td width="36%" style="${cell}padding:9px 12px 9px 0;color:${COLOR.muted}">${escapeHtml(r.label)}</td>
<td width="64%" style="${cell}padding:9px 0;color:${COLOR.ink}">${r.valueHtml}</td></tr>`
    )
    .join("")}</table>`;
}

/** Lista punktowana albo numerowana (tabela, bo Outlook psuje wcięcia <ul>). */
export function list(itemsHtml: string[], numbered = false): string {
  const text = `${FONT}font-size:15px;line-height:1.5;vertical-align:top;`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${itemsHtml
    .map(
      (item, i) => `<tr>
<td width="${numbered ? 26 : 18}" style="${text}padding:0 0 8px;color:${COLOR.navy};font-weight:700">${numbered ? `${i + 1}.` : "&bull;"}</td>
<td style="${text}padding:0 0 8px;color:${COLOR.ink}">${item}</td></tr>`
    )
    .join("")}</table>`;
}

/** Wyróżnienie: jasne tło z kolorową krawędzią. */
export function callout(html: string, color: string = COLOR.navy): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td bgcolor="${COLOR.tint}" style="background-color:${COLOR.tint};border-left:4px solid ${color};padding:14px 16px;${FONT}font-size:15px;line-height:1.55;color:${COLOR.ink}">${html}</td></tr></table>`;
}

export interface EmailButton {
  href: string;
  label: string;
  color?: string;
}

/** Przyciski na całą szerokość, jeden pod drugim — wygodne pod kciukiem; Outlook bierze kolor i odstępy z <td>. */
export function buttons(items: EmailButton[]): string {
  const rows = items
    .map((b) => ({ ...b, href: safeHref(b.href), color: b.color ?? COLOR.navy }))
    .filter((b) => b.href)
    .map(
      (b) => `<tr><td align="center" bgcolor="${b.color}" style="background-color:${b.color};border-radius:8px;mso-padding-alt:14px 20px">
<a href="${escapeHtml(b.href)}" style="display:block;padding:14px 20px;${FONT}font-size:17px;line-height:1.25;font-weight:700;color:#ffffff;text-decoration:none;border-radius:8px">${escapeHtml(b.label)}</a></td></tr>
<tr><td height="10" style="height:10px;font-size:0;line-height:0">&nbsp;</td></tr>`
    )
    .join("");
  return rows
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:18px 0 0">${rows}</table>`
    : "";
}

export interface EmailLayout {
  title: string; // <title>, dla czytników ekranu
  preheader: string; // tekst obok tematu na liście wiadomości
  banner?: { title: string; subtitle: string; bg: string; fg: string }; // pasek pilności
  bodyHtml: string;
  footerHtml: string; // dopisek nad danymi firmy (dlaczego odbiorca dostał maila)
}

export function emailLayout({ title, preheader, banner, bodyHtml, footerHtml }: EmailLayout): string {
  const bannerRow = banner
    ? `<tr><td class="px" bgcolor="${banner.bg}" style="background-color:${banner.bg};padding:16px 32px;${FONT}color:${banner.fg};word-wrap:break-word;word-break:break-word">
<p style="margin:0;font-size:20px;line-height:1.3;font-weight:700">${escapeHtml(banner.title)}</p>
<p style="margin:4px 0 0;font-size:14px;line-height:1.45">${escapeHtml(banner.subtitle)}</p></td></tr>`
    : "";
  // `light only`: Apple Mail nie przerabia kolorów. Gmail i Outlook i tak robią to po swojemu,
  // dlatego każde tło ma jawny bgcolor, a logo — własny biały kafelek w pliku PNG.
  return `<!DOCTYPE html>
<html lang="pl" xmlns="http://www.w3.org/1999/xhtml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light">
<meta name="format-detection" content="telephone=no,date=no,address=no,email=no,url=no">
<meta name="x-apple-disable-message-reformatting">
<title>${escapeHtml(title)}</title>
<!--[if mso]><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml><![endif]-->
<style>
:root{color-scheme:light only}
body{margin:0;padding:0;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%}
table{border-spacing:0;mso-table-lspace:0;mso-table-rspace:0}
@media (max-width:480px){.px{padding-left:20px!important;padding-right:20px!important}.outer{padding:0!important}}
</style>
</head>
<body style="margin:0;padding:0;background-color:${COLOR.page}">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:${COLOR.page};opacity:0">${escapeHtml(preheader)}${"&#847;&zwnj;&nbsp;".repeat(60)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${COLOR.page}" style="background-color:${COLOR.page}"><tr><td class="outer" align="center" style="padding:24px 8px">
<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="width:100%;max-width:600px;background-color:#ffffff">
<tr><td class="px" bgcolor="${COLOR.navy}" style="background-color:${COLOR.navy};padding:18px 32px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td width="56" style="padding:0 14px 0 0"><img src="${escapeHtml(LOGO_URL)}" width="56" height="56" alt="Logo PRYZMAT" style="display:block;width:56px;height:56px;border:0;${FONT}font-size:12px;color:#ffffff"></td>
<td style="${FONT}color:#ffffff"><div style="font-size:22px;line-height:1.2;font-weight:700;letter-spacing:1px">PRYZMAT</div><div style="font-size:14px;line-height:1.4;color:#DCE6F5">${escapeHtml(COMPANY.tagline)} &middot; ${escapeHtml(COMPANY.shortName)}</div></td>
</tr></table></td></tr>
${bannerRow}
<tr><td class="px" style="padding:28px 32px 32px;word-wrap:break-word;word-break:break-word">
${bodyHtml}
</td></tr>
<tr><td class="px" bgcolor="${COLOR.tint}" style="background-color:${COLOR.tint};border-top:1px solid ${COLOR.line};padding:20px 32px 24px;${FONT}font-size:13px;line-height:1.6;color:${COLOR.muted}">
${footerHtml}
<p style="margin:12px 0 0"><strong style="color:${COLOR.navy}">${escapeHtml(COMPANY.name)}</strong> (${escapeHtml(COMPANY.shortName)})<br>
${escapeHtml(COMPANY.address.full)}<br>
tel. ${link(`tel:${COMPANY.phone}`, COMPANY.phoneDisplay, COLOR.navy)} &middot; ${link(`mailto:${COMPANY.email}`, COMPANY.email, COLOR.navy)} &middot; ${link(COMPANY.website, SITE_LABEL, COLOR.navy)}<br>
${escapeHtml(COMPANY.legal.fullName)}, NIP ${escapeHtml(COMPANY.legal.nip)}</p>
</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</body>
</html>`;
}

/** Ta sama stopka w wersji tekstowej. */
export const textFooter = () =>
  [
    "--",
    `${COMPANY.name} (${COMPANY.shortName})`,
    COMPANY.address.full,
    `tel. ${COMPANY.phoneDisplay} · ${COMPANY.email} · ${COMPANY.website}`,
    `${COMPANY.legal.fullName}, NIP ${COMPANY.legal.nip}`,
  ].join("\n");
