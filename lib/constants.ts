const foundingYear = 2015;

export const COMPANY = {
  name: "Biuro Nieruchomości PRYZMAT",
  // Marka w tytułach stron = domena marzdom.pl (decyzja właściciela 28.12.2026); `name` to nazwa firmy.
  shortName: "Marzdom",
  tagline: "Biuro Nieruchomości",
  address: {
    street: "Barczewko 126B",
    city: "Barczewo",
    postalCode: "11-010",
    region: "warmińsko-mazurskie",
    country: "PL",
    full: "Barczewko 126B, 11-010 Barczewo",
    // Pinezka z profilu Google (Barczewko 126B), sprawdzona 28.12.2026.
    geoLat: 53.8408,
    geoLng: 20.6184,
  },
  phone: "+48503397360",
  phoneDisplay: "+48 503 397 360",
  // WhatsApp na tym samym numerze co telefon (decyzja właściciela 28.12.2026).
  whatsapp: `https://wa.me/48503397360?text=${encodeURIComponent("Dzień dobry, piszę ze strony marzdom.pl.")}`,
  email: "biuro@marzdom.pl",
  // Adres używany w canonical, sitemap i podglądach linków. Zmiana domeny = NEXT_PUBLIC_SITE_URL na Vercelu.
  website: (process.env.NEXT_PUBLIC_SITE_URL || "https://www.marzdom.pl").replace(/\/+$/, ""),
  // Godziny pracy do wyliczania terminów oddzwonienia w szkicu SMS (0 = niedziela). Zgodne z `hours`.
  openingHours: {
    0: [9, 16],
    1: [9, 20],
    2: [9, 20],
    3: [9, 20],
    4: [9, 20],
    5: [9, 20],
    6: [10, 15],
  } as Record<number, [number, number]>,
  // Dane rejestrowe z CEIDG (podał właściciel 28.12.2026) — administrator danych w klauzulach RODO.
  legal: {
    fullName: 'FIRMA "PRYZMAT" Jerzy Sawczuk',
    address: "Barczewko 126B, 11-010 Barczewko",
    nip: "7392248677",
    regon: "519449899",
  },
  // Jedna obietnica czasu oddzwonienia w całym serwisie (decyzja właściciela 28.12.2026).
  callbackPromise: "Oddzwonimy najpóźniej następnego dnia, zwykle szybciej.",
  // Partner kredytowy (umowa z Notus Finance). Biuro nie jest pośrednikiem kredytowym w rejestrze KNF —
  // piszemy „pomoc przy kredycie”, nie „pośrednictwo kredytowe”.
  creditPartner: "Notus Finance",
  // Podpis w szkicach SMS (SPEC §1.6). Do zmiany na imię pośrednika, gdy właściciel zdecyduje.
  leadSignature: "biuro Marzdom",
  hours: {
    weekdays: "Pon–Pt: 9:00–20:00",
    saturday: "Sob: 10:00–15:00",
    sunday: "Niedz: 9:00-16:00",
  },
  social: {
    facebook: "https://www.facebook.com/profile.php?id=100063543072260",
    facebookReviews: "https://www.facebook.com/profile.php?id=100063543072260&sk=reviews",
  },
  // Stan sprawdzony ręcznie na profilu FB 28.12.2026 — aktualizować przy nowych rekomendacjach.
  facebookRecommendations: { count: 10, percent: 100 },
  areaServed: ["Barczewo", "Olsztyn", "powiat olsztyński"],
  foundingYear,
  yearsActive: new Date().getFullYear() - foundingYear,
  // Prowizja ustalana indywidualnie, zwykle 3% (właściciel 28.12.2026).
  commission: "zwykle 3%",
  stats: [
    { value: `${new Date().getFullYear() - foundingYear} lat`, label: "doświadczenia na lokalnym rynku" },
    { value: "7 dni", label: "w tygodniu jesteśmy pod telefonem" },
    { value: "3%", label: "zwykle prowizja, ustalana indywidualnie" },
    { value: "0 zł", label: "pomoc przy kredycie dla klientów" },
  ],
};

export type CompanyData = typeof COMPANY;

// Jedyne źródło prawdy o tym, czym zajmuje się biuro — dla treści generowanych przez AI (agent SEO,
// fact-check, posty social w Postfly). Treść ma trzymać się tych usług i regionu; wszystko spoza
// tej listy (np. "wyceny rzeczoznawcze", "inwestycje za granicą") fact-check traktuje jako błąd.
export const SERVICES = [
  "pośrednictwo w sprzedaży nieruchomości (mieszkania, domy) — od analizy cen i marketingu po transakcję notarialną",
  "pośrednictwo w kupnie nieruchomości",
  "wynajem mieszkań — pozyskanie i weryfikacja najemców, umowy najmu chroniące właściciela",
  "zarządzanie najmem — najemcy, płatności, awarie i naprawy, miesięczne rozliczenia",
  "obrót działkami pod zabudowę, rolnymi i inwestycyjnymi",
  "bezpłatna pomoc przy kredycie — we współpracy z Notus Finance (biuro nie jest pośrednikiem kredytowym)",
  "pomoc w skompletowaniu dokumentów do transakcji (umowy przedwstępne, odpisy ksiąg wieczystych, zaświadczenia)",
];

export const BRAND_CONTEXT = [
  `${COMPANY.name} — rodzinne biuro nieruchomości z ${COMPANY.address.city} (od ${foundingYear} r.),`,
  `działające w: ${COMPANY.areaServed.join(", ")} (woj. ${COMPANY.address.region}).`,
  `Usługi: ${SERVICES.join("; ")}.`,
  // OC pośrednika jest obowiązkowe (art. 181 ugn) i nie ubezpiecza transakcji — nie może być
  // pokazywane jako wyróżnik (art. 7 pkt 10 upnpr), więc AI dostaje neutralne sformułowanie.
  "Biuro działa z obowiązkowym ubezpieczeniem OC pośrednika w obrocie nieruchomościami (nie przedstawiaj tego jako wyróżnika).",
  `Kontakt: ${COMPANY.phoneDisplay}, ${COMPANY.website}.`,
  "Ton: profesjonalny, rzeczowy, lokalny ekspert z Barczewa; bez przesady i bez obietnic rezultatu.",
].join(" ");
