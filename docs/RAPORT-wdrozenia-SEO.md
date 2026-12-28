# Raport wdrożenia SEO: kroki 1–4 planu

Dotyczy `docs/PLAN-poprawy-SEO.md`. Gałąź `zespol-seo`, 28.12.2026. Nic nie jest wypchnięte ani wdrożone.

## Commity

| Commit | Zakres |
|---|---|
| `5bc8030` | Krok 1: lżejsze obrazy (T1, T3, T8, N1) |
| `032e71b` | Krok 2: czyszczenie opisów ofert przy odczycie (T6, N2) |
| `4378295` | Krok 3: `/zespol` z ISR i treścią zastępczą, strona 404 (T2, T7) |
| `58f10fa` | Krok 4: fade-in, sitemap i robots, 308 ze starych adresów ofert (T3, T4, T13) |

## 1. Obrazy (bez Vercel Image Optimization)

`images.unoptimized: true` zostało w `next.config.js`. Przy tej opcji `next/image` nie tworzy `srcset`, więc:

- **Unsplash**: nowy komponent `components/ui/BgImage.tsx` (zwykły `<img>` z `srcset` 640/960/1280/1920 i parametrami `w` i `q` w URL). Używają go `/` (hero, q=70), `/o-nas`, `/zarzadzanie-najmem`, `/kontakt` i `/poradnik` (q=50 pod nakładką 90%) oraz `NajemCTA` (q=45, lazy).
- **`/oferty`**: nagłówek bez zdjęcia. Granatowe tło z tym samym gradientem, bo nakładka i tak kryła 90%.
- **Logo**: `public/logo.webp` (420×280) w menu, bez `priority`, z `loading="eager"`. `public/logo.png` zmniejszony do 600×400; zostaje dla JSON-LD (`logo`).
- **`pryzmat-miejsce`**: JPEG 1600×1200 zamieniony na WebP 900×675 (`About`, `/o-nas`).
- **ASARI**: serwer ma tylko dwa rozmiary, `thumbnail` 180×120 i `normal` 1024×768. `large` i `original` to te same 1024 px, innych nazw nie ma. Zdjęcie główne oferty musi więc zostać w `normal`, bo wariantu mobilnego nie ma. Awatar agenta w `AgentCard` (56 px) bierze teraz `thumbnail` zamiast `normal`.

Konwersje zrobił `ffmpeg` (libwebp). `sharp` nie jest zainstalowany w `node_modules`.

| Plik | Przed | Po |
|---|---|---|
| Logo w menu | `logo.png` 450 509 B, `fetchPriority=high` | `logo.webp` 23 868 B, zwykły priorytet |
| `logo.png` (JSON-LD) | 450 509 B (1536×1024) | 94 000 B (600×400) |
| `pryzmat-miejsce` | `.jpeg` 501 111 B | `.webp` 140 626 B |
| Hero `/` (AVIF), telefon | 453 005 B (w=1920, q=80) | 57 KB (640 w), 117 KB (960 w, DPR 2), 204 KB (1280 w, DPR 3) |
| Hero `/zarzadzanie-najmem` | 143 079 B (w=1920) | 32 803 B (w=960, q=50) |
| Nagłówek `/oferty` | zdjęcie Unsplash 1920 px z `priority` | brak zdjęcia |
| Awatar agenta na ofercie | ASARI `normal` (~80–300 KB) | ASARI `thumbnail` (~2–10 KB) |

## 2. Opisy ofert

- `lib/listing-text.ts` zawiera `cleanListingText()`. Funkcja wycina stopkę z końca opisu („więcej naszych ofert … na stronie: …” oraz „Biuro Nieruchomości "PRYZMAT" tel. 89 674 04 94 kom. … email: …”). Wycina ją tylko wtedy, gdy stopka jest krótka (do 320 znaków) i wygląda na dane kontaktowe. Robi kilka przebiegów, bo w ofercie Biesówko są dwie stopki. Potem zamienia stare domeny na www.marzdom.pl. Znalezione warianty: `pryzmatnieruchomosci.pl`, `pryzmatnieruchomości.pl`, `pryzmat.nieruchomości.pl`, `nieruchomoscipryzmat.pl`.
- Funkcja działa przy odczycie z bazy, w `lib/db.ts → toOffer()`, więc obejmuje wszystkie strony, `/llms.txt` i JSON-LD. Działa też na starych rekordach bez resynchronizacji. Sync (`lib/asari.ts`) używa tej samej funkcji.
- Test na 9 opisach z produkcji: stopka wycięta we wszystkich (usunięte 149–221 znaków), początek i treść opisu bez zmian. Lokalnie po buildzie strony ofert mają 0 wystąpień `pryzmatnieruchomo` i `89 674 04 94`.

## 3. `/zespol` i strona 404

- `/zespol` nie ma już `force-dynamic` i jest statyczny z `revalidate = 3600`. W buildzie strona ma znaczek ○, a lokalnie odpowiada `Cache-Control: s-maxage=3600, stale-while-revalidate`. Aby to zadziałało, lista agentów (`lib/asari.ts`, `_fetchUsers`) pobiera dane z `next.revalidate` zamiast `no-store`. Sync nadal używa `no-store`.
- Gdy lista agentów jest pusta albo ASARI zawiedzie przy buildzie, strona pokazuje dane biura (telefon, e-mail, przycisk „Przejdź do kontaktu”) i ma `noindex, follow`. Komunikatu technicznego już nie ma. Błąd przy odświeżaniu ISR rzuca wyjątek, więc Next zostawia poprzednią, poprawną wersję. Pierwszy build trafił na timeout ASARI: strona zastępcza zbudowała się bez błędu.
- Dodatki z planu (1.3): JSON-LD `Person` (imię i nazwisko, rola, `worksFor: #biuro`) i link „Zespół” w stopce.
- `app/not-found.tsx` to polska strona 404 w stylu serwisu z linkami do ofert, działek, paszportu działki, poradnika i kontaktu. Ma jeden `<title>` i `noindex`. Next sam dokleja `noindex`, my dodajemy `noindex, follow`; oba są spójne.

## 4. Porządki

- **Fade-in**: `PageTransition` animuje tylko przy nawigacji w przeglądarce. HTML z serwera nie ma `opacity: 0`. Karta zgłoszenia w hero ma animację samym `transform` (`rise-in`). Przy `prefers-reduced-motion` animacje są wyłączone.
- **Stare `robots.txt` i `sitemap*.xml` w `public/`**: nie są w repo, bo `.gitignore` je pomija. To lokalne pozostałości w `C:\pryzmat\przymat-claude\public\`, którego zgodnie z poleceniem nie ruszałem. `postbuild` (`next-sitemap`) generuje je od nowa przy każdym buildzie: sprawdzone `npx next-sitemap`.
- **`next-sitemap.config.js`** (plan 1.6):
  - `/oferty/*` wykluczone, więc oferty są tylko w `sitemap-oferty.xml`.
  - Usunięte `lastmod` = czas builda. Artykuły mają datę publikacji.
  - `robots.txt` bez linii `Host` (przez `transformRobotsTxt`).
- **`/oferty/{id}`**: odpowiada 308 na adres ze slugiem (`permanentRedirect`). Żeby był to prawdziwy kod 308, a nie 200 z `meta refresh`, usunąłem `app/oferty/loading.tsx` i `app/oferty/[slug]/loading.tsx`. Granica Suspense wysyłała nagłówki 200 przed renderem. Efekt uboczny korzystny dla SEO: brakująca oferta daje teraz prawdziwe 404 zamiast 200 (na produkcji dziś 200, czyli soft 404). Lista ofert ma własny Suspense ze szkieletem. Przy przejściu na ofertę nie ma już szkieletu, strona czeka na gotową treść (oferty są ISR i prefetchowane).
- Weryfikacja lokalna (`next start`):
  - `/oferty/11658222` daje 308 na `/oferty/dom-sprzedaz-faryny-11658222`.
  - `/oferty/nie-ma-takiej-oferty-1` daje 404.
  - `/nie-ma` daje 404 z jednym tytułem.

## Build

- `npx tsc --noEmit -p .` i `npx next lint`: bez błędów po każdym kroku.
- `npx next build` **nie przechodzi lokalnie na Windows** z powodu błędu, który był w kodzie już wcześniej. Pada `app/poradnik/[slug]/opengraph-image.tsx`, a dokładnie `@vercel/og` (`index.node.js`), które robi `path.join(import.meta.url, …)`. Na Windows to daje nieprawidłowy URL (`TypeError: Invalid URL`). Pliku nie zmieniałem. Vercel buduje na Linuksie, gdzie ten błąd nie występuje.
- Kontrolnie zbudowałem projekt z tym jednym plikiem tymczasowo odsuniętym (bez commita). Build przeszedł (exit 0), wszystkie strony się wygenerowały, `/zespol` jest statyczny.

## Co zostało (poza krokami 1–4)

- **Karty ofert na `/oferty`**: używają ASARI `thumbnail` 180×120 na kartach szerokich na ok. 400 px. Na ekranach o wysokiej gęstości pikseli zdjęcie jest wyraźnie rozmyte. ASARI nie ma rozmiaru pośredniego. Do decyzji: rozmyte i lekkie (dziś) albo `normal` 1024 px i ostre (~80–300 KB na kartę, lazy).
- **Zdjęcie główne oferty**: zostaje `normal` (~80–310 KB). Mniejszy wariant wymagałby własnego skalowania, na przykład Vercel Pro z Image Optimization albo obrazów skalowanych przy syncu i trzymanych w Blob.
- **Hero `/` na telefonach z DPR 3**: przeglądarka bierze wariant 1280 px (204 KB). Mniej da tylko niższa jakość albo własne zdjęcie biura.
- Z planu nie robiłem:
  - `lastmod` w `sitemap-oferty.xml` z `asari_last_updated` (T4, wymaga kolumny w typie `DbListing`),
  - T5, T14 (favicon.png i apple-touch-icon nadal 404),
  - T17, G1, G2, K1–K4, T9–T12, T15, T16.
- Po wdrożeniu:
  - `curl -I /zespol` powinno dać `X-Vercel-Cache: HIT`.
  - `curl` 5 ofert z B1 nie powinien zawierać `pryzmatnieruchomosci`. Czyszczenie działa przy odczycie, ale cache danych (`unstable_cache`, tag `listings`) odświeża się po syncu albo po 30 minutach.
  - `robots.txt` bez `Host`.
  - PageSpeed mobile dla `/`, `/oferty` i jednej oferty.
- Na Windows `next build` będzie padać na OG artykułów, dopóki `@vercel/og` tego nie naprawi. Obejście lokalne: tymczasowo `runtime = "edge"` w tym pliku albo budowanie w WSL.
