"use client";

import { track } from "@vercel/analytics";

// Zdarzenia własne Vercel Web Analytics. Tylko kategorie (gmina, cel, źródło formularza, ścieżka) —
// NIGDY imię, telefon, e-mail ani treść wiadomości. Na planie Hobby zdarzenia własne mogą nie być
// liczone; wtedy track() nic nie robi. Błąd analityki nie może zepsuć formularza, stąd try/catch.
export type AnalyticsEvent =
  | "Paszport działki wysłany"
  | "Formularz kontaktowy wysłany"
  | "Kliknięcie telefonu"
  | "Kliknięcie WhatsApp"
  | "Udostępnienie oferty"
  | "Panel telefonu otwarty"
  | "Numer telefonu skopiowany";

export function trackEvent(name: AnalyticsEvent, props?: Record<string, string>) {
  try {
    track(name, props);
  } catch {
    // analityka jest opcjonalna
  }
}
