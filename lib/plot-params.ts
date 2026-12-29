import type { AsariListing } from "./asari";

/**
 * Parametry działki na stronę oferty. Zasada: puste, nieznane albo sprzeczne pole to „zapytaj”
 * (value: null), nigdy „brak” — za błędną informację o planie czy mediach odpowiada biuro.
 * Nazwy wartości są takie jak w panelu ASARI (sprawdzone 29.12.2026); nieznanej nie zgadujemy.
 */
export type PlotParam = { label: string; value: string | null };

export type PlotData = Pick<
  AsariListing,
  | "lotType" | "localPlan" | "zoningPlan" | "issuedBuildingConditions"
  | "electricityStatus" | "waterTypeList" | "sewerageTypeList" | "gasStatus" | "drivewayType"
  | "lotShape" | "lotForm" | "encloseType" | "dividingPossibility" | "mediaList"
>;
export type PlotSource = PlotData & { headerAdvertisement?: string };

/** Surowe pola działki do kolumny listings.plot — tylko publiczne, bez umowy, prowizji i notatek. */
export function pickPlot(l: PlotData): PlotData {
  return {
    lotType: l.lotType,
    localPlan: l.localPlan,
    zoningPlan: l.zoningPlan,
    issuedBuildingConditions: l.issuedBuildingConditions,
    electricityStatus: l.electricityStatus,
    waterTypeList: l.waterTypeList,
    sewerageTypeList: l.sewerageTypeList,
    gasStatus: l.gasStatus,
    drivewayType: l.drivewayType,
    lotShape: l.lotShape,
    lotForm: l.lotForm,
    encloseType: l.encloseType,
    dividingPossibility: l.dividingPossibility,
    mediaList: l.mediaList?.map((m) => ({ value: m.value })),
  };
}

const LOT_TYPE: Record<string, string> = { ResidentalBuilding: "budowlana", Agricultural: "rolna" };
const ZONING: Record<string, string> = {
  FairHousing: "tereny zabudowy mieszkaniowej",
  MultiFamilyHousing: "budownictwo wielorodzinne",
};
const UTILITY: Record<string, string> = { Yes: "tak", InWay: "w drodze" };
const WATER: Record<string, string> = { Urban: "miejska", UrbanInWay: "miejska w drodze" };
const SEWERAGE: Record<string, string> = {
  City: "miejska",
  BiologicalCleaning: "przydomowa oczyszczalnia ścieków",
  TightCesspool: "szambo szczelne",
};
const DRIVEWAY: Record<string, string> = { Asphalt: "asfaltowa", Hardened: "utwardzona" };
const TERRAIN: Record<string, string> = { Flat: "płaska", SlightlyInclined: "lekko nachylona", Varied: "zróżnicowana" };
const FORM: Record<string, string> = { Rectangle: "prostokąt", Irregular: "nieregularny" };
const FENCE: Record<string, string> = { No: "brak", Partial: "częściowe" };

const one = (map: Record<string, string>, v?: string | null) => (v ? map[v] ?? null : null);
// Jedna nieznana wartość na liście = cały wiersz „zapytaj”, żeby nie pokazać połowy prawdy.
const many = (map: Record<string, string>, v?: string[] | null) =>
  v?.length && v.every((x) => map[x]) ? v.map((x) => map[x]).join(", ") : null;

/** Warunki zabudowy wydaje się tam, gdzie nie ma planu — jedno i drugie naraz to błąd w danych. */
export function planConflict(l: PlotSource): boolean {
  const conditions = l.issuedBuildingConditions === true || /warunk\w* zabudowy/i.test(l.headerAdvertisement ?? "");
  return l.localPlan === "ZoningPlan" && conditions;
}

export function plotParams(l: PlotSource): PlotParam[] {
  const conflict = planConflict(l);
  const hasPlan = l.localPlan === "ZoningPlan" && !conflict;
  const plan = hasPlan ? "obowiązuje" : l.localPlan === "NoLocalPlan" ? "nie ma planu" : null;

  const always: PlotParam[] = [
    { label: "Plan miejscowy", value: plan },
    ...(hasPlan
      ? [{ label: "Przeznaczenie w planie", value: many(ZONING, l.zoningPlan) }]
      : [{ label: "Warunki zabudowy", value: l.issuedBuildingConditions === true && !conflict ? "wydane" : null }]),
    { label: "Droga dojazdowa", value: one(DRIVEWAY, l.drivewayType) },
    {
      label: "Prąd",
      // Przy domach ASARI nie ma pola electricityStatus — prąd jest na liście mediów.
      value:
        one(UTILITY, l.electricityStatus) ??
        (!l.electricityStatus && l.mediaList?.some((m) => m.value === "electricity") ? "tak" : null),
    },
    { label: "Woda", value: many(WATER, l.waterTypeList) },
    { label: "Kanalizacja", value: many(SEWERAGE, l.sewerageTypeList) },
    { label: "Gaz", value: one(UTILITY, l.gasStatus) },
  ];
  const whenKnown: PlotParam[] = [
    { label: "Przeznaczenie działki", value: one(LOT_TYPE, l.lotType) },
    { label: "Ukształtowanie", value: one(TERRAIN, l.lotShape) },
    { label: "Kształt", value: one(FORM, l.lotForm) },
    { label: "Ogrodzenie", value: one(FENCE, l.encloseType) },
    { label: "Możliwość podziału", value: l.dividingPossibility === true ? "tak" : null },
  ];
  return [...always, ...whenKnown.filter((p) => p.value)];
}
