/**
 * Źródło wejścia klienta („kanał”) — jedna zamknięta lista dla przeglądarki i serwera
 * (docs/ZRODLA-klientow.md). Czyste funkcje, bez dostępu do window i bazy.
 *
 * W bazie zapisujemy kod (leads.payload.kanal, contact_events.source), ludziom pokazujemy nazwę.
 * Kody celowo różnią się od dawnych wartości contact_events.source („facebook”, „google.com”, „direct”,
 * „contact_page”), więc stare wpisy nie udają kanałów, tylko wpadają do „Nieustalone”.
 */
export const CHANNEL_LABEL = {
  "facebook-grupa": "Facebook – grupa",
  "facebook-profil": "Facebook – profil",
  "facebook-inne": "Facebook (inne)",
  "google-wyszukiwarka": "Google – wyszukiwarka",
  "google-wizytowka": "Google – wizytówka",
  "ulotka-qr": "Ulotka QR",
  "udostepnienie-telefon": "Udostępnienie oferty – z telefonu",
  "udostepnienie-whatsapp": "Udostępnienie oferty – WhatsApp",
  "udostepnienie-facebook": "Udostępnienie oferty – Facebook",
  "udostepnienie-email": "Udostępnienie oferty – e-mail",
  "udostepnienie-kopia": "Udostępnienie oferty – skopiowany link",
  "inna-strona": "Inna strona",
  nieustalone: "Nieustalone",
} as const;

export type Channel = keyof typeof CHANNEL_LABEL;
export const UNKNOWN_CHANNEL: Channel = "nieustalone";

/** Cokolwiek z zewnątrz (przeglądarka, baza) → kod z listy; nieznane = „nieustalone”. Nigdy nie rzuca. */
export function normalizeChannel(value: unknown): Channel {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(CHANNEL_LABEL, value)
    ? (value as Channel)
    : UNKNOWN_CHANNEL;
}

const clean = (value: string | null) => (value ?? "").trim().toLowerCase();

// undefined = brak albo nieznane utm (np. wewnętrzne utm_source=poradnik) → decyduje domena odsyłająca.
function channelFromUtm(source: string, medium: string): Channel | undefined {
  switch (source) {
    case "facebook":
    case "fb":
      if (medium === "grupa") return "facebook-grupa";
      if (medium === "profil") return "facebook-profil";
      return "facebook-inne";
    case "google":
      return medium === "wizytowka" ? "google-wizytowka" : "google-wyszukiwarka";
    case "ulotka":
      return "ulotka-qr";
    case "udostepnienie": {
      const channel = normalizeChannel(`udostepnienie-${medium}`);
      return channel === UNKNOWN_CHANNEL ? "udostepnienie-kopia" : channel;
    }
    default:
      return undefined;
  }
}

// Dokładne nazwy hostów — „facebook.com.evil.pl” ani „mojfacebook.com” nie pasują.
const FACEBOOK_HOSTS = new Set(
  ["", "www.", "m.", "l.", "lm.", "web.", "mbasic.", "touch."].map((p) => `${p}facebook.com`).concat("com.facebook.katana")
);
const GOOGLE_TLD = "(?:com|[a-z]{2}|com?\\.[a-z]{2})"; // google.com, google.pl, google.co.uk, google.com.tr
const GOOGLE_SEARCH_RE = new RegExp(`^(?:www\\.)?google\\.${GOOGLE_TLD}$`);
const GOOGLE_MAPS_RE = new RegExp(`^maps\\.google\\.${GOOGLE_TLD}$`);
const GOOGLE_APP = "com.google.android.googlequicksearchbox"; // android-app://…

const withoutWww = (host: string) => host.replace(/^www\./, "");

function channelFromReferrer(referrer: string, ownHosts: string[]): Channel {
  let url: URL;
  try {
    url = new URL(referrer);
  } catch {
    return UNKNOWN_CHANNEL; // brak albo śmieci
  }
  const host = url.hostname.toLowerCase();
  if (!host || !/^(https?|android-app):$/.test(url.protocol)) return UNKNOWN_CHANNEL;
  if (ownHosts.some((own) => withoutWww(own.toLowerCase()) === withoutWww(host))) return UNKNOWN_CHANNEL;
  if (FACEBOOK_HOSTS.has(host)) return "facebook-inne";
  if (GOOGLE_MAPS_RE.test(host)) return "google-wizytowka";
  if (GOOGLE_SEARCH_RE.test(host) || host === GOOGLE_APP) return "google-wyszukiwarka";
  return "inna-strona";
}

/** Kanał pierwszego wejścia: najpierw znane utm, potem domena odsyłająca. Nigdy nie rzuca. */
export function detectChannel(search: string, referrer: string, ownHosts: string[]): Channel {
  try {
    const params = new URLSearchParams(search);
    return (
      channelFromUtm(clean(params.get("utm_source")), clean(params.get("utm_medium"))) ??
      channelFromReferrer(referrer, ownHosts)
    );
  } catch {
    return UNKNOWN_CHANNEL;
  }
}
