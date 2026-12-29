/**
 * Zdjęcia ofert, które nie pokazują stanu obecnego. ASARI nie zwraca rodzaju zdjęcia, więc wpisujemy
 * ID ręcznie (ID = liczba na końcu adresu img.asariweb.pl/normal/…). Bez wpisu zdjęcie jest zwykłe.
 */
type PhotoKind = "render" | "plan";

const PHOTO_KINDS: Record<number, PhotoKind> = {
  // 59/4274/OGS, Barczewo, ul. Słowackiego
  112408070: "render",
  112408066: "render",
  112408069: "render",
  112419047: "plan",
};

const LABELS: Record<PhotoKind, string> = {
  render: "Wizualizacja koncepcji, budynek nie istnieje",
  plan: "Koncepcja zagospodarowania",
};

/** Tekst plakietki na zdjęciu albo undefined dla zwykłego zdjęcia. */
export function photoLabel(id: number): string | undefined {
  const kind = PHOTO_KINDS[id];
  return kind && LABELS[kind];
}

/** Zdjęcie główne (karta, podgląd linku, mapa strony): pierwsze prawdziwe w kolejności z ASARI. */
export function coverPhotoId(ids: number[]): number | undefined {
  return ids.find((id) => !PHOTO_KINDS[id]) ?? ids[0];
}

export function asariImageUrl(imageId: number): string {
  return `https://img.asariweb.pl/normal/${imageId}`;
}

export function asariThumbnailUrl(imageId: number): string {
  return `https://img.asariweb.pl/thumbnail/${imageId}`;
}
