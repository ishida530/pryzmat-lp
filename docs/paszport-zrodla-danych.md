# Paszport działki — źródła danych (sprawdzone 2026-12-28)

Test na działce z oferty: Barczewo, ul. Graniczna, dz. 321/2 (oferta podaje 4370 m²).

## ULDK GUGiK — DZIAŁA, bez klucza
- Po obrębie i numerze: `https://uldk.gugik.gov.pl/?request=GetParcelByIdOrNr&id=Miasto%20Barczewo%203%20321/2&result=id,commune,region,parcel`
  → `281401_4.0003.321/2|Barczewo|Miasto Barczewo 3|321/2`
  - Nazwa obrębu musi być dokładna („Miasto Barczewo 3”, nie „Barczewo”). Formularz: lista obrębów gminy albo wyszukiwanie po współrzędnych / kliknięciu na mapie.
- Po współrzędnych: `?request=GetParcelByXY&xy=<lon>,<lat>,4326&result=id,commune,region,parcel` — dla ofert z `geo_lat/geo_lng`.
- Geometria: `?request=GetParcelById&id=<teryt>&result=geom_wkt&srid=2180` → POLYGON w EPSG:2180; powierzchnia z geometrii = **4366 m²** (zgodne z ofertą).
- Odpowiedź tekstowa: pierwsza linia `0` = OK, `-1 brak wyników` = brak.

## Krajowa Integracja MPZP (WMS) — DZIAŁA CZĘŚCIOWO
- Endpoint (302 z integracja.gugik.gov.pl): `https://mapy.geoportal.gov.pl/wss/ext/KrajowaIntegracjaMiejscowychPlanowZagospodarowaniaPrzestrzennego`
- `GetFeatureInfo` na warstwie `plany_granice` (EPSG:2180, BBOX wokół centroidu) zwraca plan obejmujący działkę:
  uchwała VI(67)2019 z 2019-03-28, Dz. Urz. Woj. W-M 2019 poz. 2543, plan nr 26, link do treści uchwały (PDF, barczewo.e-mapa.net) i rysunku.
- Warstwy z przeznaczeniem terenu (`wektor-pow`, `raster`) dla tego miejsca: „Barczewo: brak wyniku”. **Symbolu przeznaczenia (np. MN) nie da się pobrać automatycznie** z krajowej integracji dla Barczewa.
  - Opcje: (1) raport podaje plan + link do uchwały i rysunku, a symbol przeznaczenia wpisuje pośrednik przy zatwierdzaniu; (2) sprawdzić WMS gminnego e-mapa (barczewo.e-mapa.net) — może mieć warstwę przeznaczenia.
- Brak planu w punkcie → raport mówi „brak planu miejscowego w krajowej integracji — sprawdź WZ i plan ogólny gminy”.

## Do sprawdzenia
- Plan ogólny gminy (status w gminach Barczewo, Purda, Dywity, Jonkowo, Gietrzwałd, Stawiguda) — BIP / rejestr urbanistyczny.
- Uzbrojenie (GESUT) — WMS powiatowy, orientacyjnie.
- Odległości (OSM) — do Olsztyna, szkoły, sklepu, jeziora.
