import type { Metadata } from "next";
import { COMPANY } from "./constants";

export function createMetadata(
  title: string,
  description: string,
  path = "",
  // Własne zdjęcie (np. oferty) zamiast ogólnej grafiki — w podglądzie linku na FB/Messengerze.
  image?: string
): Metadata {
  const url = `${COMPANY.website}${path}`;
  const fullTitle = `${title} | ${COMPANY.shortName}`;
  const ogImage = image
    ? { url: image, alt: title }
    : {
        url: `${COMPANY.website}/opengraph-image`,
        width: 1200,
        height: 630,
        alt: `${title} — ${COMPANY.name}`,
      };
  return {
    // `absolute`: pełny tytuł już tutaj, więc szablon "%s | …" z app/layout.tsx nie dopisuje
    // marki drugi raz (wcześniej "… | PRYZMAT | PRYZMAT").
    title: { absolute: fullTitle },
    description,
    openGraph: {
      title: fullTitle,
      description,
      url,
      siteName: COMPANY.name,
      locale: "pl_PL",
      type: "website",
      images: [ogImage],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: [ogImage.url],
    },
    alternates: {
      canonical: url,
    },
  };
}
