// Wyszukiwanie działki w ULDK GUGiK (https://uldk.gugik.gov.pl/opis.html).
// Bez klucza, użycie komercyjne dozwolone, wymagana atrybucja „Źródło: GUGiK, ULDK”.
// Uwaga: WAF GUGiK odrzuca zakodowane przecinki w `result` — przecinki zostają surowe,
// a nazwy i numery kodujemy encodeURIComponent (z zachowaniem „/”).

const ULDK = "https://uldk.gugik.gov.pl/";
const TIMEOUT_MS = 6000; // na jedno zapytanie; łączny limit pilnuje /api/dzialka
const VOIVODESHIP = "warmińsko-mazurskie";

export interface Parcel {
  id: string; // np. 281401_4.0003.321/2
  commune: string;
  county: string;
  region: string; // obręb
  number: string;
  areaM2: number | null; // z geometrii ULDK
  centroid: { x: number; y: number } | null; // EPSG:2180, x = wschód, y = północ
  outline: [number, number][] | null; // zarys (EPSG:2180), uproszczony do SVG
}

export type ParcelLookup =
  | { status: "found"; parcel: Parcel }
  | { status: "not_found" | "ambiguous" | "unparsed" | "error"; parcel: null };

const enc = (s: string) => encodeURIComponent(s).replace(/%2F/gi, "/");

async function uldk(request: string, id: string, result: string): Promise<string[] | null> {
  const url = `${ULDK}?request=${request}&id=${enc(id)}&result=${result}&srid=2180`;
  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`ULDK HTTP ${res.status}`);
  const text = (await res.text()).trim();
  if (text.startsWith("<")) throw new Error("ULDK: odpowiedź HTML (WAF?)");
  const [head, ...rows] = text.split("\n").map((l) => l.trim()).filter(Boolean);
  return head === "0" ? rows : null; // "-1 brak wyników" → null
}

export const norm = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ł/g, "l").replace(/\s+/g, " ").trim();

// "Maruny 123/4", "obręb Maruny, dz. 123/4", "Barczewo 3 321/2", "281401_4.0003.321/2"
export function parseLocation(text: string): { id?: string; region?: string; number?: string } {
  const t = text.trim().replace(/\s+/g, " ");
  const teryt = t.match(/\b(\d{6}_\d\.\d{4}\.[\w/]+)\b/);
  if (teryt) return { id: teryt[1] };
  const m = t.match(/^(?:obr(?:ęb|eb)?\.?\s*)?(.+?)[\s,;]+(?:dz(?:iałka|ialka)?\.?\s*(?:nr\.?\s*)?)?(\d+(?:\/\d+)?)\s*$/i);
  if (!m) return {};
  const region = m[1].replace(/[,;]+$/, "").replace(/\b(gm\.?|gmina)\s+\S+$/i, "").trim();
  return region ? { region, number: m[2] } : {};
}

async function findRegionId(gmina: string, name: string): Promise<string | "ambiguous" | null> {
  const candidates = [name, `Miasto ${name}`];
  if (/^\d+$/.test(name)) candidates.unshift(`${gmina} ${name}`); // Olsztyn: obręby „Olsztyn 111”
  for (const candidate of candidates) {
    const rows = await uldk("GetRegionByNameOrId", candidate, "id,voivodeship,commune,region");
    if (!rows) continue;
    const local = rows
      .map((r) => r.split("|"))
      .filter(([, voiv, commune]) => voiv === VOIVODESHIP && (gmina === "inna" || norm(commune).startsWith(norm(gmina))));
    if (local.length === 1) return local[0][0];
    if (local.length > 1) return "ambiguous";
  }
  return null;
}

function parseOutline(wkt: string): [number, number][] | null {
  const ring = wkt.match(/\(\(+([^()]+)\)/); // pierwszy pierścień POLYGON / MULTIPOLYGON
  if (!ring) return null;
  const pts = ring[1].split(",").map((p) => p.trim().split(/\s+/).map(Number) as [number, number]);
  const step = Math.max(1, Math.ceil(pts.length / 200));
  return pts.filter((_, i) => i % step === 0).filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
}

export async function lookupParcel(gmina: string, location: string): Promise<ParcelLookup> {
  try {
    const parsed = parseLocation(location);
    let id = parsed.id;
    if (!id) {
      if (!parsed.region || !parsed.number) return { status: "unparsed", parcel: null };
      const regionId = await findRegionId(gmina, parsed.region);
      if (regionId === "ambiguous") return { status: "ambiguous", parcel: null };
      if (!regionId) return { status: "not_found", parcel: null };
      id = `${regionId}.${parsed.number}`;
    }
    const rows = await uldk("GetParcelById", id, "id,county,commune,region,parcel,geom_area,geom_extent,geom_wkt");
    if (!rows?.length) return { status: "not_found", parcel: null };
    const [pid, county, commune, region, number, area, extent, wkt] = rows[0].split("|");
    const [x1, y1, x2, y2] = (extent ?? "").split(",").map(Number);
    return {
      status: "found",
      parcel: {
        id: pid,
        county,
        commune,
        region,
        number,
        areaM2: Number.isFinite(Number(area)) ? Math.round(Number(area)) : null,
        centroid: [x1, y1, x2, y2].every(Number.isFinite) ? { x: (x1 + x2) / 2, y: (y1 + y2) / 2 } : null,
        outline: wkt ? parseOutline(wkt.replace(/^SRID=\d+;/, "")) : null,
      },
    };
  } catch (err) {
    console.error("[ULDK] błąd wyszukiwania:", err);
    return { status: "error", parcel: null };
  }
}

export const geoportalUrl = (parcelId: string) =>
  `https://mapy.geoportal.gov.pl/imap/Imgp_2.html?identifyParcel=${enc(parcelId)}`;
