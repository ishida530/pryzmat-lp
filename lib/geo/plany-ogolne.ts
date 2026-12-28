// Status planów ogólnych gmin — tabela prowadzona RĘCZNIE (SPEC §2.5).
// Przegląd raz w miesiącu: e-mapa.net/plan_ogolny/ i BIP gmin. Ostatnia aktualizacja: 2026-12-28.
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

const LIST = "https://e-mapa.net/plan_ogolny/";

export const GENERAL_PLANS: Record<Exclude<Gmina, "inna">, GeneralPlanStatus> = {
  Barczewo: {
    status: "obowiazuje",
    summary:
      "Plan ogólny gminy obowiązuje od 27.05.2026 (uchwała XXVII(238)2026 z 30.04.2026, Dz. Urz. Woj. Warm.-Maz. 2026 poz. 1997).",
    sourceUrl: "https://e-mapa.net/plan_ogolny/281401-barczewo",
  },
  Dywity: {
    status: "obowiazuje",
    summary: "Plan ogólny gminy figuruje w krajowym zestawieniu jako obowiązujący. Datę i uchwałę potwierdzimy w BIP gminy.",
    sourceUrl: LIST,
  },
  Jonkowo: {
    status: "obowiazuje",
    summary: "Plan ogólny gminy figuruje w krajowym zestawieniu jako obowiązujący. Datę i uchwałę potwierdzimy w BIP gminy.",
    sourceUrl: LIST,
  },
  Gietrzwałd: {
    status: "obowiazuje",
    summary: "Plan ogólny gminy figuruje w krajowym zestawieniu jako obowiązujący. Datę i uchwałę potwierdzimy w BIP gminy.",
    sourceUrl: LIST,
  },
  Olsztyn: {
    status: "obowiazuje",
    summary: "Plan ogólny miasta figuruje w krajowym zestawieniu jako obowiązujący. Datę i uchwałę potwierdzimy w BIP miasta.",
    sourceUrl: LIST,
  },
  Jeziorany: {
    status: "uchwalony",
    summary: "Plan ogólny gminy figuruje w krajowym zestawieniu jako uchwalony. Czy już obowiązuje, potwierdzimy w BIP gminy.",
    sourceUrl: LIST,
  },
  Purda: {
    status: "do_sprawdzenia",
    summary: "Status planu ogólnego gminy do sprawdzenia — potwierdzimy go w BIP gminy.",
    sourceUrl: null,
  },
  Stawiguda: {
    status: "do_sprawdzenia",
    summary: "Status planu ogólnego gminy do sprawdzenia — potwierdzimy go w BIP gminy.",
    sourceUrl: null,
  },
};

export function generalPlanFor(gmina: string): GeneralPlanStatus | null {
  return (GENERAL_PLANS as Record<string, GeneralPlanStatus>)[gmina] ?? null;
}

export const DISCLAIMER = (date: string) =>
  `Paszport ma charakter informacyjny. Przygotowaliśmy go na podstawie publicznych rejestrów (GUGiK, gmina) według stanu z dnia ${date} oraz oględzin i wiedzy pośrednika. Nie jest wypisem ani wyrysem z planu, decyzją administracyjną, opinią prawną ani operatem szacunkowym. Wiążące informacje wydaje urząd gminy i sąd wieczystoksięgowy. Przed decyzją o zakupie, sprzedaży lub budowie sprawdź je w urzędzie.`;

// Wariant dla mini-wyniku na stronie: bez oględzin i wiedzy pośrednika, bo tych jeszcze nie było.
export const MINI_DISCLAIMER = (date: string) =>
  `Wynik ma charakter informacyjny. Pochodzi z publicznych rejestrów (GUGiK) według stanu z dnia ${date}. Nie jest wypisem ani wyrysem z planu, decyzją administracyjną, opinią prawną ani operatem szacunkowym. Wiążące informacje wydaje urząd gminy i sąd wieczystoksięgowy.`;
