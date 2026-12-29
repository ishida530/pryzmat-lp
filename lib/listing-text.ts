/**
 * Czyszczenie tekstów ofert z ASARI (raport SEO T6, N2).
 *
 * Działa przy ODCZYCIE z bazy (`lib/db.ts → toOffer`), a nie tylko przy synchronizacji:
 * `/api/sync` pobiera wyłącznie oferty ze zmienionym `lastUpdated`, więc stare rekordy
 * nadal miały w opisie martwą domenę pryzmatnieruchomosci.pl i dawną stopkę biura.
 */

// Stare domeny biura w treściach z ASARI → www.marzdom.pl (reszta ścieżki zostaje).
// Pomija adresy e-mail (znak @ przed domeną) i hashtag #pryzmatnieruchomosci (brak ".pl").
// Warianty spotkane w opisach: pryzmatnieruchomosci.pl, pryzmatnieruchomości.pl (z „ś”),
// pryzmat.nieruchomości.pl, nieruchomoscipryzmat.pl.
const OLD_DOMAIN_RE =
  /(?<![\w.@/-])(?:https?:\/\/)?(?:www\.)?(?:pryzmat\.?nieruchomo[sś]ci|nieruchomo[sś]cipryzmat)\.pl(?![\w-])/gi;

export function replaceOldDomains(text: string): string {
  return text.replace(OLD_DOMAIN_RE, "www.marzdom.pl");
}

// Stopka doklejana przez ASARI na końcu opisu, np.:
//   „więcej naszych ofert znajdziesz na stronie: www.pryzmatnieruchomosci.pl
//    Biuro Nieruchomości "PRYZMAT" tel. 89 674 04 94 kom. 503397360 email: biuro@marzdom.pl”
// Wycinamy ją tylko wtedy, gdy jest na samym końcu, jest krótka i wygląda jak dane
// kontaktowe — treść opisu przed nią zostaje bez zmian. Kontakt jest w karcie agenta
// i na pasku Zadzwoń/WhatsApp, z aktualnymi danymi z lib/constants.ts.
// „więcej naszych ofert … na stronie: <adres>” na końcu to tylko odsyłacz do starej strony —
// wycinany zawsze. „Biuro Nieruchomości "PRYZMAT" …” — tylko gdy dalej są dane kontaktowe.
const FOOTER_MARKERS: Array<{ re: RegExp; needsContact: boolean }> = [
  { re: /więcej naszych ofert(?=[^.!?]{0,40}(?:na stronie|www\.|https?:))/gi, needsContact: false },
  { re: /biuro nieruchomości\s*(?:&quot;|["„”'])?\s*pryzmat/gi, needsContact: true },
];
const FOOTER_MAX_LENGTH = 320;
const CONTACT_HINT_RE = /\b(?:tel|kom|e-?mail)\b|@|\d{3}[\s-]?\d{3}[\s-]?\d{3}/i;

function lastMatchIndex(text: string, re: RegExp): number {
  let idx = -1;
  re.lastIndex = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) idx = m.index;
  return idx;
}

function stripFooterOnce(text: string): string {
  // Najwcześniejszy początek stopki spośród znaczników, o ile reszta tekstu to krótki blok.
  let cut = -1;
  for (const { re, needsContact } of FOOTER_MARKERS) {
    const idx = lastMatchIndex(text, re);
    if (idx < 0) continue;
    const tail = text.slice(idx);
    if (tail.length > FOOTER_MAX_LENGTH) continue;
    if (needsContact && !CONTACT_HINT_RE.test(tail)) continue;
    if (cut < 0 || idx < cut) cut = idx;
  }
  if (cut < 0) return text;
  return text.slice(0, cut).replace(/[\s,;:\u2013-]+$/, "");
}

export function stripAgencyFooter(text: string): string {
  // Bywa kilka stopek z rzędu (np. odsyłacz, potem blok kontaktu i drugi odsyłacz).
  let current = text;
  for (let i = 0; i < 4; i++) {
    const next = stripFooterOnce(current);
    if (next === current) break;
    current = next;
  }
  return current.trimEnd();
}

/** Opis oferty gotowy do wyświetlenia: bez stopki biura i bez martwej domeny. */
export function cleanListingText(text: string | null | undefined): string {
  if (!text) return "";
  return replaceOldDomains(stripAgencyFooter(text));
}

/** HTML z ASARI → tekst z zachowanym układem: linie, akapity (pusta linia) i punkty list („• ”). */
export function stripHtml(html: string): string {
  return html
    .replace(/\s+/g, " ")
    .replace(/<li[^>]*>/gi, "\n• ")
    .replace(/<br\s*\/?>|<\/(?:p|div|li|ul|ol|h[1-6]|tr)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/[ \t]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n+(?=• )/g, "\n") // punkty jednej listy bez pustych linii
    .replace(/\n{3,}/g, "\n\n") // pusta linia = nowy akapit (lib/listing-layout.ts)
    .trim();
}
