import { COMPANY } from "@/lib/constants";
import type { Offer } from "@/components/sections/OffersClient";

// Udostępnianie oferty (components/sections/ShareOffer.tsx). Adres zawsze ze sluga i COMPANY.website —
// nigdy z paska przeglądarki, więc bez adresu podglądu, fbclid i cudzych utm.

export const SHARE_TARGETS = {
  telefon: "utm_source=udostepnienie&utm_medium=telefon",
  kopia: "utm_source=udostepnienie&utm_medium=kopia",
  facebook: "utm_source=udostepnienie&utm_medium=facebook",
  whatsapp: "utm_source=udostepnienie&utm_medium=whatsapp",
  email: "utm_source=udostepnienie&utm_medium=email",
  // Wpisy biura (tryb #biuro) — te same oznaczenia co w docs/DLA-BIURA-instrukcje-i-tresci.md.
  grupa: "utm_source=facebook&utm_medium=grupa",
  profil: "utm_source=facebook&utm_medium=profil",
} as const;

export type ShareTarget = keyof typeof SHARE_TARGETS;

export const offerShareUrl = (slug: string, target: ShareTarget) =>
  `${COMPANY.website}/oferty/${encodeURIComponent(slug)}?${SHARE_TARGETS[target]}`;

/** Sprzedanej i nieaktualnej oferty nie proponujemy do udostępniania. */
export const canShare = (status: string) => status !== "Closed" && status !== "Cancelled";

/** „Działka 1200 m², Biesówko – 150 000 zł” — tylko dane z oferty; miejscowość bez powtórzenia z tytułu. */
export function offerShareText(offer: Pick<Offer, "title" | "price" | "purpose" | "location" | "status">): string {
  const price =
    offer.price > 0
      ? `${Math.round(offer.price).toString().replace(/\B(?=(\d{3})+$)/g, " ")} zł${offer.purpose === "wynajem" ? "/mies." : ""}`
      : "cena do negocjacji";
  const place =
    offer.location && offer.location !== "—" && !offer.title.toLowerCase().includes(offer.location.toLowerCase())
      ? `, ${offer.location}`
      : "";
  return `${offer.title}${place} – ${price}${offer.status === "Pending" ? " (oferta zarezerwowana)" : ""}`;
}

export const facebookShareHref = (slug: string) =>
  `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(offerShareUrl(slug, "facebook"))}`;
export const whatsappShareHref = (slug: string, text: string) =>
  `https://wa.me/?text=${encodeURIComponent(`${text}\n${offerShareUrl(slug, "whatsapp")}`)}`;
export const emailShareHref = (slug: string, title: string, text: string) =>
  `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(`${text}\r\n\r\n${offerShareUrl(slug, "email")}`)}`;

/** Kontakt z biurem to wa.me z numerem; wa.me/?text= to udostępnienie oferty znajomemu i nie jest kontaktem. */
export const isOfficeWhatsApp = (href: string) =>
  /^https:\/\/(wa\.me\/\d|api\.whatsapp\.com\/send\/?\?(.*&)?phone=)/.test(href);
