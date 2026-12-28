// Plan miejscowy (MPZP) w punkcie — Krajowa Integracja MPZP (GUGiK), warstwa `plany_granice`.
// Zwraca tylko granicę planu i uchwałę. Symbolu przeznaczenia (np. MN) usługa dla naszych gmin
// nie podaje — ten wpisuje pośrednik (docs/paszport-zrodla-danych.md).

const WMS =
  "https://mapy.geoportal.gov.pl/wss/ext/KrajowaIntegracjaMiejscowychPlanowZagospodarowaniaPrzestrzennego";
const TIMEOUT_MS = 4000;

export interface MpzpInfo {
  name: string;
  resolution: string; // uchwała
  resolutionDate: string;
  journal: string; // Dziennik Urzędowy
  textUrl: string | null;
  drawingUrl: string | null;
}

export type MpzpLookup = { status: "found"; plan: MpzpInfo } | { status: "none" | "error"; plan: null };

const strip = (html: string) =>
  html.replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

function firstLink(html: string): string | null {
  const href = html.match(/href="(https?:\/\/[^"]+)"/i)?.[1] ?? null;
  return href ? href.replace(/&amp;/g, "&") : null;
}

// x = wschód, y = północ (EPSG:2180). WMS 1.3.0 dla EPSG:2180 ma kolejność osi północ, wschód.
export async function lookupMpzp(x: number, y: number): Promise<MpzpLookup> {
  const d = 25;
  const params = new URLSearchParams({
    SERVICE: "WMS",
    VERSION: "1.3.0",
    REQUEST: "GetFeatureInfo",
    LAYERS: "plany_granice",
    QUERY_LAYERS: "plany_granice",
    STYLES: "",
    CRS: "EPSG:2180",
    WIDTH: "51",
    HEIGHT: "51",
    I: "25",
    J: "25",
    INFO_FORMAT: "text/html",
  });
  const url = `${WMS}?${params}&BBOX=${y - d},${x - d},${y + d},${x + d}`;
  try {
    const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) throw new Error(`MPZP WMS HTTP ${res.status}`);
    const html = await res.text();
    const table = html.match(/<table[\s\S]*?<\/table>/i)?.[0];
    if (!table) return { status: "none", plan: null };
    const fields: Record<string, string> = {};
    for (const row of Array.from(table.matchAll(/<th[^>]*>([\s\S]*?)<\/th>\s*<td[^>]*>([\s\S]*?)<\/td>/gi))) {
      fields[strip(row[1])] = row[2];
    }
    if (!fields["Uchwała"] && !fields["Nazwa planu"]) return { status: "none", plan: null };
    // Plan uchylony lub wygaszony nie obowiązuje.
    if (strip(fields["wazny_do"] ?? "")) return { status: "none", plan: null };
    return {
      status: "found",
      plan: {
        name: strip(fields["Nazwa planu"] ?? ""),
        resolution: strip(fields["Uchwała"] ?? ""),
        resolutionDate: strip(fields["Data uchwały"] ?? ""),
        journal: strip(fields["Dziennik"] ?? ""),
        textUrl: firstLink(fields["Treść uchwały"] ?? ""),
        drawingUrl: firstLink(fields["Rysunek planu"] ?? ""),
      },
    };
  } catch (err) {
    console.error("[MPZP] błąd zapytania:", err);
    return { status: "error", plan: null };
  }
}
