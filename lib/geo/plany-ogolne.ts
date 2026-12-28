// Status planów ogólnych gmin — tabela prowadzona RĘCZNIE (SPEC §2.5).
// Przegląd raz w miesiącu: e-mapa.net/plan_ogolny/ (dane z Dz. Urz. Woj. Warm.-Maz.). Ostatnia aktualizacja: 2026-12-28.
// Zasada: tylko to, co sprawdzone; resztę oznaczamy „do sprawdzenia”.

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

export const GENERAL_PLANS_CHECKED_AT = "28.12.2026";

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

export function generalPlanFor(gmina: string): GeneralPlanStatus | null {
  return (GENERAL_PLANS as Record<string, GeneralPlanStatus>)[gmina] ?? null;
}

export const DISCLAIMER = (date: string) =>
  `Paszport ma charakter informacyjny. Przygotowaliśmy go na podstawie publicznych rejestrów (GUGiK, gmina) według stanu z dnia ${date} oraz oględzin i wiedzy pośrednika. Nie jest wypisem ani wyrysem z planu, decyzją administracyjną, opinią prawną ani operatem szacunkowym. Wiążące informacje wydaje urząd gminy i sąd wieczystoksięgowy. Przed decyzją o zakupie, sprzedaży lub budowie sprawdź je w urzędzie.`;

// Wariant dla mini-wyniku na stronie: bez oględzin i wiedzy pośrednika, bo tych jeszcze nie było.
export const MINI_DISCLAIMER = (date: string) =>
  `Wynik ma charakter informacyjny. Pochodzi z publicznych rejestrów (GUGiK) i zestawienia planów ogólnych serwisu e-mapa.net według stanu z dnia ${date}. Nie jest wypisem ani wyrysem z planu, decyzją administracyjną, opinią prawną ani operatem szacunkowym. Wiążące informacje wydaje urząd gminy i sąd wieczystoksięgowy. Przed decyzją o zakupie, sprzedaży lub budowie sprawdź je w urzędzie.`;
