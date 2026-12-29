// Status planów ogólnych gmin — tabela prowadzona RĘCZNIE (SPEC §2.5).
// Źródło: e-mapa.net/plan_ogolny/{teryt}-{nazwa} (dane z Dz. Urz. Woj. Warm.-Maz.). Ostatnie sprawdzenie: 2026-12-29.
// Zasada: tylko to, co sprawdzone; resztę oznaczamy „do sprawdzenia”.
// Jak aktualizować: docs/PLANY-OGOLNE-aktualizacja.md. Gdy od GENERAL_PLANS_CHECKED_AT minie ponad
// GENERAL_PLANS_MAX_AGE_DAYS dni, poniedziałkowe podsumowanie tygodnia (cron /api/cron/zgloszenia) przypomina o przeglądzie.

export const GMINY = [
  "Barczewo",
  "Purda",
  "Dywity",
  "Jonkowo",
  "Gietrzwałd",
  "Stawiguda",
  "Olsztyn",
  "Jeziorany",
  "inna",
] as const;

export type Gmina = (typeof GMINY)[number];

export interface GeneralPlanStatus {
  status: "obowiazuje" | "uchwalony" | "do_sprawdzenia";
  summary: string; // jedno zdanie dla klienta
  sourceUrl: string | null;
}

// Data ostatniego FAKTYCZNEGO sprawdzenia źródła (DD.MM.RRRR). Zmieniaj tylko po sprawdzeniu wszystkich linków.
export const GENERAL_PLANS_CHECKED_AT = "29.12.2026";

// Po ilu dniach od sprawdzenia przypominać o przeglądzie tabeli.
export const GENERAL_PLANS_MAX_AGE_DAYS = 90;

export const GENERAL_PLANS: Record<Exclude<Gmina, "inna">, GeneralPlanStatus> = {
  Barczewo: {
    status: "obowiazuje",
    summary:
      "Plan ogólny gminy obowiązuje od 27.05.2026 (uchwała XXVII(238)2026 z 30.04.2026, Dz. Urz. Woj. Warm.-Maz. 2026 poz. 1997).",
    sourceUrl: "https://e-mapa.net/plan_ogolny/281401-barczewo",
  },
  Dywity: {
    status: "obowiazuje",
    summary:
      "Plan ogólny gminy obowiązuje od 10.11.2026 (uchwała XXX/207/26 z 30.07.2026, Dz. Urz. Woj. Warm.-Maz. 2026 poz. 3111).",
    sourceUrl: "https://e-mapa.net/plan_ogolny/281404-dywity",
  },
  Jonkowo: {
    status: "obowiazuje",
    summary:
      "Plan ogólny gminy obowiązuje od 26.09.2026 (uchwała XXXVI/198/2026 z 31.08.2026, Dz. Urz. Woj. Warm.-Maz. 2026 poz. 3521).",
    sourceUrl: "https://e-mapa.net/plan_ogolny/281407-jonkowo",
  },
  Gietrzwałd: {
    status: "obowiazuje",
    summary:
      "Plan ogólny gminy obowiązuje od 22.08.2026 (uchwała XXXV/253/2026 z 30.07.2026, Dz. Urz. Woj. Warm.-Maz. 2026 poz. 3071).",
    sourceUrl: "https://e-mapa.net/plan_ogolny/281405-gietrzwald",
  },
  Olsztyn: {
    status: "obowiazuje",
    summary:
      "Plan ogólny miasta obowiązuje od 03.07.2026 (uchwała XXVI/373/26 z 27.05.2026, Dz. Urz. Woj. Warm.-Maz. 2026 poz. 2447).",
    sourceUrl: "https://e-mapa.net/plan_ogolny/286201-olsztyn",
  },
  Jeziorany: {
    status: "obowiazuje",
    summary:
      "Plan ogólny miasta i gminy obowiązuje od 09.09.2026 (uchwała XXVII/174/26 z 14.08.2026, Dz. Urz. Woj. Warm.-Maz. 2026 poz. 3188).",
    sourceUrl: "https://e-mapa.net/plan_ogolny/281406-jeziorany",
  },
  Purda: {
    status: "do_sprawdzenia",
    summary: "Według zestawienia serwisu e-mapa.net gmina nie ma jeszcze projektu planu ogólnego. Co to znaczy dla Twojej działki, powiemy w rozmowie.",
    sourceUrl: "https://e-mapa.net/plan_ogolny/281410-purda",
  },
  Stawiguda: {
    status: "do_sprawdzenia",
    summary: "Według zestawienia serwisu e-mapa.net plan ogólny gminy jest w opracowaniu. Co to znaczy dla Twojej działki, powiemy w rozmowie.",
    sourceUrl: "https://e-mapa.net/plan_ogolny/281411-stawiguda",
  },
};

export interface GeneralPlansReminder {
  checkedAt: string;
  daysSince: number;
  // Najpierw gminy „do sprawdzenia” (tam zmiana jest najbardziej prawdopodobna), potem reszta.
  links: { gmina: string; status: GeneralPlanStatus["status"]; url: string }[];
}

/** Dni od GENERAL_PLANS_CHECKED_AT; null, gdy data jest w złym formacie. */
export function generalPlansAgeDays(now: Date = new Date()): number | null {
  const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(GENERAL_PLANS_CHECKED_AT);
  if (!m) return null;
  const checked = Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  return Math.floor((now.getTime() - checked) / 86_400_000);
}

/** Przypomnienie do raportu tygodniowego albo null, gdy tabela jest świeża. */
export function generalPlansReminder(now: Date = new Date()): GeneralPlansReminder | null {
  const age = generalPlansAgeDays(now);
  // Zły format daty też jest powodem do przeglądu (ktoś wpisał datę inaczej).
  if (age !== null && age <= GENERAL_PLANS_MAX_AGE_DAYS) return null;
  const links = Object.entries(GENERAL_PLANS)
    .filter(([, p]) => p.sourceUrl)
    .map(([gmina, p]) => ({ gmina, status: p.status, url: p.sourceUrl as string }))
    .sort((a, b) => Number(b.status === "do_sprawdzenia") - Number(a.status === "do_sprawdzenia"));
  return { checkedAt: GENERAL_PLANS_CHECKED_AT, daysSince: age ?? -1, links };
}

export function generalPlanFor(gmina: string): GeneralPlanStatus | null {
  return (GENERAL_PLANS as Record<string, GeneralPlanStatus>)[gmina] ?? null;
}

export const DISCLAIMER = (date: string) =>
  `Paszport ma charakter informacyjny. Przygotowaliśmy go na podstawie publicznych rejestrów (GUGiK, gmina) według stanu z dnia ${date} oraz oględzin i wiedzy pośrednika. Nie jest wypisem ani wyrysem z planu, decyzją administracyjną, opinią prawną ani operatem szacunkowym. Wiążące informacje wydaje urząd gminy i sąd wieczystoksięgowy. Przed decyzją o zakupie, sprzedaży lub budowie sprawdź je w urzędzie.`;

// Wariant dla mini-wyniku na stronie: bez oględzin i wiedzy pośrednika, bo tych jeszcze nie było.
export const MINI_DISCLAIMER = (date: string) =>
  `Wynik ma charakter informacyjny. Pochodzi z publicznych rejestrów (GUGiK) i zestawienia planów ogólnych serwisu e-mapa.net według stanu z dnia ${date}. Nie jest wypisem ani wyrysem z planu, decyzją administracyjną, opinią prawną ani operatem szacunkowym. Wiążące informacje wydaje urząd gminy i sąd wieczystoksięgowy. Przed decyzją o zakupie, sprzedaży lub budowie sprawdź je w urzędzie.`;
