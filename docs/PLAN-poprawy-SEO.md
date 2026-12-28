# Plan poprawy SEO marzdom.pl

Źródło: `docs/SEO-zadania-programisty-marzdom.xlsx` (audyt z 28.12.2026, 26 zadań w arkuszu „Do wdrożenia”).
Stan sprawdzony 28.12.2026 ok. 13:00 w kodzie (gałąź `naprawy-i-dzialki`, HEAD `52ff577`) i na produkcji (`curl`, tylko odczyt).
Godziny to szacunki programisty, bez czasu biura na treści.

---

## 0. Uwaga przed startem: lokalne zmiany cofają poprawki

W katalogu roboczym są niezatwierdzone zmiany, które **cofają** już wdrożone poprawki:

| Plik | Zmiana w katalogu roboczym | Skutek, gdyby trafiła na produkcję |
|---|---|---|
| `next.config.js` | usunięte `images.unoptimized: true` | wraca błąd 402 z Vercel Image Optimization (T1) |
| `app/oferty/page.tsx` | dodane `export const dynamic = "force-dynamic"` | `/oferty` przestaje korzystać z cache ISR, wolniejszy TTFB |
| `.env.example` | powrót opisu Supabase zamiast Neon | myląca dokumentacja (baza to Neon) |

Jest też nieśledzony plik `pryzmat-naprawy-i-dzialki.patch`. Przed pierwszym sprintem trzeba ustalić, skąd są te zmiany (inna sesja albo stary patch) i je odrzucić. **Nie wdrażać z obecnego katalogu roboczego.** Produkcja ma dziś wersję z HEAD: zdjęcia bez `/_next/image`, działa `/dzialki/sprawdz`.

---

## 1. Status zadań z raportu

Legenda: ✅ zrobione · 🟡 częściowo · ⬜ do zrobienia

| ID | Zadanie | Prio | Status | Co pokazuje weryfikacja |
|---|---|---|---|---|
| T1 | Obrazy 402 z Vercel Image Optimization | Wysoki | 🟡 | `unoptimized: true` w HEAD i na produkcji, w HTML nie ma `/_next/image`. **Skutek uboczny:** zdjęcia nie są już skalowane. Hero na `/` pobiera Unsplash `w=1920` (AVIF 453 KB, JPEG 636 KB) także na telefonie. `/logo.png` (450 KB) ma `fetchPriority="high"` na każdej stronie. Zdjęcie główne oferty to `normal` z ASARI (~310 KB). Unsplash nadal jest używany na `/`, `/oferty`, `/o-nas`, `/zarzadzanie-najmem` |
| T2 | `/zespol`: błąd, brak cache | Wysoki | 🟡 | Dziś ASARI zwraca agenta (Jerzy Sawczuk), komunikatu błędu nie ma. Kod jest bez zmian: `force-dynamic` i `revalidate`, publiczny tekst „Sprawdź konfigurację ASARI API”, brak noindex przy pustej liście, brak JSON-LD Person, brak linku ze stopki. Na produkcji `Cache-Control: private, no-store`, MISS, 1,2 s |
| T3 | Wolna oferta na telefonie (LCP 5,9 s) | Wysoki | 🟡 | Miniatury to teraz `thumbnail` z ASARI (~10 KB, `loading="lazy"`), więc problem `sizes=100vw` zniknął. Zostało: `animate-fade-in` na całej stronie (`PageTransition`), ciężkie logo z wysokim priorytetem, zdjęcie główne 310 KB bez wariantu mobilnego. Nowego pomiaru Lighthouse nie było |
| A1 | Brak analityki | Wysoki | 🟡 | Jest własny pomiar: tabela `contact_events` (tel, WhatsApp, formularz plus źródło) i `leads` (z `source`, `page_path`, `listing_id`). Brak odsłon i źródeł ruchu dla całej strony |
| K1 | Strony lokalne | Wysoki | ⬜ | Brak tras lokalnych. Filtry działają tylko po stronie klienta |
| K2 | Podstrony usług | Wysoki | ⬜ | Menu „Usługi” → `/#uslugi` (`Navbar.tsx:12`) |
| T4 | Sitemapy, lastmod, Host | Średni | ⬜ | Oferty dalej są w `sitemap-0.xml` i w `sitemap-oferty.xml`. `lastmod` = czas builda, w `sitemap-oferty.xml` brak `lastmod`. W robots.txt jest `Host:`. W `public/` leżą stare `robots.txt`, `sitemap.xml` i `sitemap-0.xml` z domeną **pryzmatnieruchomosci.pl** (na produkcji nadpisuje je build) |
| T5 | Opisy meta ofert | Średni | ⬜ | Bez zmian: „… — 11021 m² w Faryny. Cena: 250 000 zł.” (zła odmiana, powierzchnia działki podana jako metraż domu w opisie meta) |
| T6 | Stopka ASARI z martwą domeną | Średni | 🟡 | W kodzie jest `replaceOldDomains()` (`lib/asari.ts:196`), ale na produkcji 5 ofert nadal ma „www.pryzmatnieruchomosci.pl”. Przyczyna: `/api/sync` pobiera tylko oferty, którym w ASARI zmieniło się `lastUpdated`, więc nowy mapper nie dotyka starych rekordów. Stopka (telefon stacjonarny, e-mail) nie jest wycinana |
| T7 | Własna strona 404 | Średni | ⬜ | Brak `app/not-found.tsx`. Na produkcji dwa `<title>` i dwa meta robots (`noindex` i `index, follow`) |
| T8 | Zdjęcie LCP z Unsplash na `/oferty` i `/` | Średni | ⬜ | `app/oferty/page.tsx:37` nadal ma Unsplash z `priority` pod nakładką 90%, a po T1 bez skalowania |
| T9 | Linkowanie wewnętrzne | Średni | 🟡 | `/dzialki` i strona główna linkują do `/dzialki/sprawdz`. Reszta bez zmian: okruszek bez typu i miejscowości, brak bloku „Przed zakupem sprawdź”, brak `/zespol` w stopce |
| G1 | `/oferty`: ItemList, tekst, opis meta | Średni | ⬜ | Brak JSON-LD, opis meta „Mieszkania, domy, działki” |
| G2 | Pełniejszy JSON-LD ofert | Średni | ⬜ | `seller` bez `@id` (na `/` jest `#biuro`), 1 zdjęcie, brak `datePosted` i powierzchni |
| K3 | Tytuły wersalikami, oferta zbiorcza Radosty | Średni | ⬜ | Bez zmian |
| K4 | Poradnik | Średni | ⬜ | 1 artykuł, `/poradnik` bez JSON-LD |
| T10 | `/kontakt` bez treści w HTML | Niski | ⬜ | Formularz renderuje się tylko w przeglądarce (`useSearchParams` w Suspense), w HTML 0 `<form>` |
| T11 | Nagłówki bezpieczeństwa | Niski | ⬜ | Tylko HSTS, `Access-Control-Allow-Origin: *` na HTML |
| T12 | Przekierowanie w dwóch krokach | Niski | ⬜ | `http://marzdom.pl/` → `https://marzdom.pl/` → www |
| T13 | `/oferty/{id}` → 308 na slug | Niski | ⬜ | Dalej 200 z canonical |
| T14 | favicon.png, apple-touch-icon, logo 450 KB | Niski | ⬜ | Oba pliki 404, logo 450 KB |
| T15 | Kontrast, pola dotyku, `tel:` | Niski | ⬜ | Na ofercie `href="tel:503 397 360"` (numer agenta z ASARI), 20× `text-gray-400` |
| T16 | og:image dynamiczny | Niski | ⬜ | `/opengraph-image` 195 KB, 4,5 s (edge, `force-dynamic`) |
| T17 | Dłuższy revalidate ofert | Niski | ⬜ | Nadal `revalidate = 1800` |
| G3 | sameAs, Google Business | Niski | ⬜ | `sameAs` zawiera tylko Facebook. Zależy od przejęcia profilu (biuro) |

Zrobione poza listą (potwierdzone): marka „| Marzdom” w tytułach, FAQPage na `/dzialki`, `/llms.txt` (200), JSON-LD RealEstateListing i BreadcrumbList, `sitemap-oferty.xml` w robots, pasek Zadzwoń/WhatsApp, liczniki w HTML, karta zgłoszenia, `/dzialki/sprawdz` (Paszport działki, 200, w sitemapie, linki z `/` i `/dzialki`).

Nowe znaleziska spoza raportu:
- **N1.** Skutki T1: brak skalowania Unsplash na telefonie, logo 450 KB z `fetchPriority="high"`, `public/images/pryzmat-miejsce.jpeg` 500 KB. To dziś największe ryzyko dla LCP mobile.
- **N2.** Sync nie stosuje zmian mappera do starych ofert (patrz T6). Dotyczy też T5 i K3.
- **N3.** Stare wygenerowane pliki w `public/` z domeną pryzmatnieruchomosci.pl (T4).

---

## 2. Plan techniczny dla zadań otwartych

### Etap 1: błędy i wydajność mobile (ok. 11–15 h)

**1.1 Własny loader obrazów (T1 dokończenie, T3, T8, N1), 3–4 h**
- `next.config.js`: zamiast `unoptimized: true` ustawić `images: { loader: "custom", loaderFile: "./lib/image-loader.ts" }`. Vercel Image Optimization nadal nie jest używany, a `next/image` znów generuje `srcset`.
- `lib/image-loader.ts`: dla `images.unsplash.com` podmienić `w` i `q` w URL. Dla `img.asariweb.pl`: szerokość do 400 px daje `/thumbnail/`, większa `/normal/`. Pliki lokalne bez zmian.
- Unsplash na `/oferty` (T8): usunąć zdjęcie i zostawić gradient CSS, bo nakładka i tak kryje 90%. Na `/`, `/o-nas` i `/zarzadzanie-najmem` Unsplash zostaje do czasu własnych zdjęć od biura, już ze skalowaniem.
- Logo: wygenerować `public/logo.webp` i mniejszy `logo.png` (ok. 280 px szerokości, 20–40 KB). Usunąć `priority` z logo w `Navbar.tsx`, bo to nie jest element LCP. `pryzmat-miejsce.jpeg` przekonwertować do WebP ok. 120 KB.
- Ryzyko: loader działa też w OG i JSON-LD tylko przez `next/image`. URL-e w metadanych są bez zmian. Sprawdzić, czy ASARI `thumbnail` nie jest za mały na kartach ofert (`OffersClient`, `/dzialki`).
- Weryfikacja: `curl` HTML i szukanie `srcset` z `w=640/828` dla Unsplash. DevTools na telefonie (Slow 4G): hero ≤150 KB, w konsoli brak 402.

**1.2 Fade-in i LCP oferty (T3), 1–2 h**
- `components/ui/PageTransition.tsx`: animacja tylko przy nawigacji klienta. Przy pierwszym renderze bez klasy (`useRef` z flagą pierwszego montowania) albo animacja samą `transform` bez `opacity: 0`.
- `components/ui/AnimateIn.tsx`: elementy nad zgięciem bez `opacity-0`. Dodać `@media (prefers-reduced-motion)`.
- `ImageGallery.tsx`: `sizes` zdjęcia głównego zostaje. Po 1.1 telefon dostanie `normal` (ASARI nie ma pośredniego rozmiaru, więc to limit). Ewentualnie renderować miniatury tylko dla pierwszych 8 zdjęć, resztę po kliknięciu „+N”.
- Weryfikacja: PageSpeed Insights mobile na `/oferty/dom-sprzedaz-faryny-11658222`, `/`, `/oferty`. Cel: LCP < 2,5 s, wydajność ≥ 85.

**1.3 `/zespol` (T2), 2 h**
- `app/zespol/page.tsx`: usunąć `force-dynamic`, zostawić `revalidate = 3600`. Usunąć Suspense albo zostawić go z danymi z cache `getUsers`.
- Fallback: gdy ASARI zawiedzie albo lista jest pusta, pokazać stałe dane biura z `lib/constants.ts` (telefon, e-mail, link do kontaktu) i ustawić `robots: noindex` przez `generateMetadata`. Bez tekstu technicznego. Błąd tylko w `console.error`.
- JSON-LD `Person` dla każdego agenta z `worksFor: {"@id": ".../#biuro"}`.
- Link „Zespół” w `Footer.tsx` i na `/o-nas`.
- Ryzyko: ISR zapamięta pustą listę na godzinę. Przy błędzie rzucić wyjątek w `getUsers`, żeby Next zachował poprzednią wersję (ISR nie nadpisuje strony po błędzie).
- Weryfikacja: `curl -I /zespol` daje `X-Vercel-Cache: HIT`. Lokalnie z błędnym `ASARI_TOKEN`: brak komunikatu technicznego i `noindex`.

**1.4 Czyszczenie opisów przy odczycie (T6, N2), 2 h**
- Nowa `cleanListingText()` w `lib/asari.ts`: wycina stopkę od „Więcej naszych ofert” do końca bloku z telefonem i e-mailem, plus `replaceOldDomains`. Wywoływana w `lib/db.ts` przy mapowaniu wiersza na `Offer`, czyli przy odczycie, a nie tylko przy syncu. Dzięki temu działa od razu na starych rekordach, bez pełnej resynchronizacji.
- Test (skrypt `tsx` albo prosty test) na 5 obecnych opisach z produkcji: stopka wycięta, reszta treści bez zmian.
- Alternatywa: parametr `?full=1` w `/api/sync`, który ignoruje `lastUpdated`. Uruchamia go wyłącznie właściciel.
- Weryfikacja: po wdrożeniu i rewalidacji (`revalidateTag("listings")` przez sync właściciela albo upływ TTL) `curl` 5 ofert nie zwraca `pryzmatnieruchomosci`.

**1.5 Strona 404 (T7), 1 h**
- `app/not-found.tsx` po polsku: linki do `/oferty`, `/dzialki`, `/dzialki/sprawdz`, `/poradnik`, `/kontakt`. `metadata` z `robots: { index: false }` i jednym tytułem.
- Weryfikacja: `curl /nie-ma-takiej` daje 404, jeden `<title>` i tylko `noindex`.

**1.6 Sitemapy i robots (T4, N3), 1 h**
- `next-sitemap.config.js`: dodać `/oferty/*` do `exclude` (oferty tylko w `sitemap-oferty.xml`). W `transform` usunąć `lastmod: new Date()` (artykuły mają datę z frontmattera). Usunąć `Host` (w next-sitemap 4 przez własny `transformRobotsTxt` albo zostawić `host` niezdefiniowany).
- `app/sitemap-oferty.xml/route.ts`: `lastmod` z `asari_last_updated` (kolumna już jest w `listings`).
- Usunąć z repo `public/robots.txt`, `public/sitemap.xml`, `public/sitemap-0.xml` i dodać je do `.gitignore`. Generuje je `postbuild`.
- Weryfikacja: `sitemap-0.xml` bez `/oferty/`, `sitemap-oferty.xml` z `<lastmod>`, robots bez `Host`. Ponowne przesłanie w GSC.

**1.7 Drobne szybkie (T13, T14, T17, T12), 1,5 h**
- T13: w `app/oferty/[slug]/page.tsx`, gdy `params.slug !== offer.slug`, wywołać `permanentRedirect(`/oferty/${offer.slug}`)`.
- T14: `app/icon.png` (32 px) i `app/apple-icon.png` (180 px), usunąć ręczne wpisy z `app/layout.tsx:26–31`.
- T17: `revalidate = 21600` (6 h) w ofertach i `/oferty` (tag „listings” odświeża od razu po syncu).
- T12: w panelu Vercel → Domains ustawić `marzdom.pl` jako redirect 308 na `www.marzdom.pl`. Jeśli dwa kroki zostaną (HTTP→HTTPS robi Vercel), zostawić, bo wpływ jest pomijalny.

### Etap 2: strony usługowe i lokalne (ok. 3,5–6 dni programisty plus treści biura)

**2.1 Podstrony usług (K2), 1–1,5 dnia**
- Trasy: `/uslugi` (lista), `/sprzedaz-nieruchomosci`, `/kupno-nieruchomosci`. Wynajem jest już pod `/zarzadzanie-najmem`. Pomoc kredytowa i dokumenty jako sekcje albo podstrony **tylko jeśli biuro potwierdzi zakres**.
- Wspólny komponent `components/sections/ServicePage.tsx` (zakres, etapy, FAQ, CTA do `/kontakt?cel=sprzedaz` i do paszportu działki) na wzór `app/zarzadzanie-najmem/page.tsx`. JSON-LD `Service` (`provider: {"@id": "#biuro"}`, `areaServed`) plus `FAQPage`.
- `Navbar.tsx:12`: „Usługi” → `/uslugi`. Linki w `Footer.tsx`, `Services.tsx` i sitemapie (`additionalPaths` albo automatycznie, bo to strony statyczne).
- Fakty: tylko potwierdzone (założona w 2015, „ponad 100 klientów”, 10 rekomendacji na FB, 1 opinia Google 5/5). Prowizja, czas sprzedaży, liczba transakcji i wycena: wyłącznie z treści od biura.

**2.2 Strony lokalne (K1), 1,5–3 dni**
- Dane: `content/lokalizacje/*.mdx` (frontmatter: `slug`, `nazwa`, `gmina`, `miejscowosci[]`, `opis`, `faq[]`, `lat/lng`). Strona powstaje **tylko** dla pliku z treścią od biura (300–500 słów), żeby nie tworzyć stron różniących się samą nazwą.
- Trasa `app/nieruchomosci/[lokalizacja]/page.tsx` z `generateStaticParams` z plików i `dynamicParams = false` (prawdziwe 404). Start: Barczewo (gmina), potem Olsztyn i gminy ościenne z listy biura.
- Oferty: `getListingsByLocalities(miejscowosci[])` w `lib/db.ts`. Mapowanie miejscowość → gmina trzymać w pliku danych, bo ASARI daje tylko `locality`.
- JSON-LD: `Place`, `ItemList` (oferty), `FAQPage`, `BreadcrumbList`. Linki w stopce, z ofert (okruszek Oferty › Działki › Miejscowość, T9) i z artykułów.
- Ryzyko: mało ofert, czyli puste strony. Przy 0 ofert pokazać CTA „Sprzedajesz działkę w …?” i paszport działki, bez `noindex`, jeśli jest własna treść.

**2.3 Strona oferty i `/oferty` (T5, K3, G1, G2, T9), 6–9 h**
- T5 (2–3 h): `lib/asari.ts` rozdziela `buildingArea` i `lotArea` w `Offer`. Nowy `offerMetaDescription()` (140–155 znaków): typ, powierzchnia (ha powyżej 10 000 m²), „Maruny (gm. Barczewo)”, cena i jedna cecha. Ten sam tekst w `/llms.txt`. Działa przy odczycie (jak 1.4), żeby objąć stare rekordy.
- K3 (1–2 h): `normalizeTitle()`: gdy >60% liter to wersaliki, zamienić na zdaniowe, zachować nazwy miejscowości (lista z danych lokalizacji), usunąć wielokrotne „!”. Test na 9 tytułach.
- G2 (1–2 h): `seller: {"@id": "https://www.marzdom.pl/#biuro"}`, `image` do 10 zdjęć, `datePosted` (data dodania; jeśli ASARI jej nie daje, dodać kolumnę `first_seen_at` w `listings`), `floorSize` i `additionalProperty` z powierzchnią działki. Sprawdzić w Rich Results Test.
- G1 (1–2 h): `/oferty` z JSON-LD `ItemList`, akapitem od biura i `generateMetadata` z liczby i typów ofert („8 działek i 1 dom…”).
- T9 (2 h): blok „Przed zakupem sprawdź” na ofertach działek (artykuł, `/dzialki`, `/dzialki/sprawdz`), okruszek z typem, „Podobne oferty” po gminie i typie.

### Etap 3: analityka i pomiar (2–4 h plus decyzja)

| Opcja | Koszt | Cookies / RODO | Ograniczenia |
|---|---|---|---|
| **Vercel Web Analytics** | 0 zł na Hobby (limit zdarzeń w miesiącu; sprawdzić aktualny w panelu) | bez cookies, bez banera; wzmianka w polityce prywatności | Na Hobby zdarzenia własne (custom events) mogą być niedostępne, a retencja krótka; sprawdzić w panelu. Hobby jest formalnie tylko do użytku niekomercyjnego (patrz `docs/HOSTING-OVH-vs-VERCEL.md`, Pro ok. 80 zł/mies.) |
| **GA4 + Consent Mode v2** | 0 zł | cookies, wymagany baner zgód (CMP) i aktualizacja polityki; bez zgody dane modelowane | Najwięcej funkcji i integracja z GSC/Ads; najwięcej pracy (baner +2–3 h) i wpływ banera na LCP |
| **Plausible** | ok. 9 €/mies. (najniższy plan, do sprawdzenia) | bez cookies, serwery w UE, bez banera | Płatne, mniej funkcji niż GA4 |

Rekomendacja: zostawić własne `contact_events` i `leads` jako źródło prawdy o leadach (już działa). Do odsłon i źródeł dodać Vercel Web Analytics (`@vercel/analytics`, `<Analytics />` w `app/layout.tsx`, 1 h). Jeśli właściciel planuje Google Ads, wtedy GA4 z banerem (3–4 h). Uzupełnić `ContactTracker` o `mailto:` (0,5 h) i prosty raport `/api/diag` albo zapytanie SQL: leady i kliknięcia na podstronę i źródło, tydzień do tygodnia.

### Etap 4: porządki niskiego priorytetu (ok. 4–5 h)

- T10 (1 h): na `/kontakt` blok renderowany na serwerze z adresem, godzinami (`COMPANY.hours`), dojazdem i linkiem do mapy, H2 i krótkim FAQ. Formularz bez zmian.
- T11 (1 h): `next.config.js headers()`: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Content-Security-Policy: frame-ancestors 'self'`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`. Sprawdzić, skąd jest `Access-Control-Allow-Origin: *` (`vercel.json` go nie ustawia, więc to prawdopodobnie domyślne zachowanie Vercel dla zasobów statycznych lub ISR). Uważać, żeby nie zablokować mapy i iframe ASARI.
- T15 (1–2 h): `text-gray-400` → `text-gray-500/600` na białym tle, pola dotyku min. 24×24 px, normalizacja numeru agenta do `+48XXXXXXXXX` w mapperze (`AgentCard`).
- T16 (1 h): `app/opengraph-image.tsx` bez `force-dynamic` (statyczny przy buildzie) albo plik PNG. Osobne grafiki dla `/dzialki` i `/zarzadzanie-najmem`.
- K4 (2–3 h): `/poradnik` z kategoriami według `pillar`, JSON-LD `CollectionPage` i `ItemList`. Artykuły: biuro i agent SEO (`npm run seo-agent`).
- G3 (0,5 h, po przejęciu profilu): URL profilu Google w `sameAs` (`app/page.tsx:50`) i link „Opinie w Google” na `/kontakt`.

---

## 3. Kolejność i harmonogram

| Sprint | Zakres | Godziny | Wpływ |
|---|---|---|---|
| **0 (przed startem)** | Wyjaśnić niezatwierdzone zmiany w katalogu roboczym (sekcja 0) | 0,25 | Chroni T1 przed cofnięciem |
| **1: błędy** (tydzień 1) | 1.1 loader i obrazy · 1.2 fade-in · 1.3 `/zespol` · 1.4 opisy · 1.5 404 · 1.6 sitemapy · 1.7 drobne | 11–15 | LCP mobile, zdjęcia w Google Grafika, brak martwych linków, czysty indeks |
| **2a: pomiar** (tydzień 1, równolegle) | Vercel Web Analytics plus `mailto:` w trackerze | 1,5 | Bazowe dane przed zmianami treści |
| **2b: oferty** (tydzień 2) | T5, K3, G2, G1, T9 | 6–9 | CTR z wyników, rich results, linkowanie |
| **3: usługi** (tydzień 2–3, po treściach biura) | K2 | 8–12 | Zapytania „sprzedaż mieszkania Olsztyn/Barczewo”, leady od sprzedających |
| **4: lokalne** (tydzień 3–5, po treściach biura) | K1 (start: Barczewo, Olsztyn, 2–3 gminy) | 12–24 | Zapytania „działki Barczewo”, „nieruchomości Dywity” itd. |
| **5: porządki** | T10, T11, T15, T16, K4 (szablon), G3 | 7–9 | Drobne sygnały jakości |

Razem programista: ok. 46–70 h. Zależności: K1 → okruszek w T9 i linki w stopce. 1.1 → T8. Treści od biura → K2, K1, G1. Przejęcie GBP → G3. Analityka przed etapami 3–4, żeby było z czym porównać.

---

## 4. Zadania dla biura (bez programisty)

**B1. Stopka i tytuły w ASARI (T6, K3), ok. 1 h**
1. W ASARI otwórz Ustawienia → szablony opisu/stopki oferty (lub edytuj każdą z 5 ofert: Radosty 13013991, Barczewo 12702229, Maruny 12381784, Wilczkowo 11183626, Barczewo 10979954).
2. Usuń zdanie „Więcej naszych ofert znajdziesz na stronie: www.pryzmatnieruchomosci.pl” albo zamień domenę na www.marzdom.pl.
3. Popraw tytuły pisane wersalikami na zdaniowe: typ, miejscowość, powierzchnia, np. „Działka budowlana 1200 m², Biesówko (gm. Barczewo), z warunkami zabudowy”. Bez wykrzykników.
4. Ofertę zbiorczą Radosty rozbij na osobne oferty (każda z własną ceną i powierzchnią).
5. Zapisz. Strona pobierze zmiany przy nocnej synchronizacji (4:00).

**B2. Domena pryzmatnieruchomosci.pl**
1. Sprawdź u rejestratora (OVH?), czy domena nadal należy do firmy.
2. Jeśli tak: włącz DNS i przekierowanie 301 na https://www.marzdom.pl (zrobi to programista w 0,5 h po dodaniu domeny do Vercel). Jeśli nie: tylko B1.

**B3. Profil Google Business (G3)**
1. Wejdź na business.google.com na koncie Google firmy i wyszukaj „PRYZMAT Barczewko 126B”.
2. Kliknij „Zgłoś własność firmy” lub „Poproś o dostęp”, jeśli ktoś inny zarządza profilem.
3. Zweryfikuj (wideo, kartka pocztowa lub telefon, zależnie od oferty Google).
4. Ustaw nazwę taką jak na stronie, kategorię „Agencja nieruchomości”, obszar działania (Barczewo, Olsztyn, gminy ościenne), godziny **identyczne jak na stronie** (Pon–Pt 9–20, Sob 10–15, Niedz 9–16; jeśli inne, zgłoś programiście zmianę w `lib/constants.ts`), stronę www.marzdom.pl i własne zdjęcia biura.
5. Prześlij programiście link do profilu (do `sameAs`).

**B4. Opinie**
1. Po przejęciu profilu skopiuj link „Poproś o opinię” z panelu GBP.
2. Wyślij go osobiście 10 osobom, które wystawiły rekomendację na Facebooku, i każdemu klientowi po transakcji.
3. Odpowiadaj na każdą opinię w ciągu kilku dni. Nie kupuj opinii i nie proś o nie w zamian za rabat (regulamin Google i UOKiK).

**B5. Treści i materiały**
- Zdjęcia: 3–5 własnych zdjęć (biuro, Barczewo, okolica, zespół) w poziomie, min. 1920 px. Programista przygotuje WebP.
- Zespół: imię, rola, zdjęcie, telefon i zgoda na publikację każdej osoby (`/zespol`).
- Usługi (K2): zakres każdej usługi, etapy, czy jest wycena, pomoc kredytowa, prowizja (czy podawać), 5–8 pytań FAQ.
- Strony lokalne (K1): lista miejscowości i gmin oraz 300–500 słów o każdej (rynek, dojazd, plan ogólny lub MPZP, media). Tylko fakty, które biuro zna z własnej praktyki.
- `/oferty`: akapit 80–150 słów. Poradnik: temat i akceptacja 2 artykułów w miesiącu.
- Polityka prywatności: aktualizacja po wyborze analityki (A1).

**B6. Synchronizacja**
Po wdrożeniu sprintu 1 właściciel uruchamia `/api/sync` (lub czeka na nocny cron) i sprawdza 5 ofert z B1.

---

## 5. Decyzje właściciela

1. **Analityka:** Vercel Web Analytics (bez banera, 0 zł) czy GA4 z banerem zgód (więcej danych, więcej pracy, wpływ na wygląd). Czy planowane są Google Ads (wtedy GA4)?
2. **Plan Vercel:** zostać na Hobby (limity, warunki tylko niekomercyjne, ryzyko kolejnych 402 lub blokady) czy Pro (ok. 80 zł/mies.). Wpływa na analitykę i Image Optimization.
3. **Domena pryzmatnieruchomosci.pl:** odnowić i przekierować czy porzucić.
4. **Zespół:** dane z ASARI (automatycznie) czy wpisane na stałe (pewniejsze, z opisami).
5. **Lista miejscowości i gmin** na strony lokalne i kolejność publikacji.
6. **Zakres usług** na podstrony (czy pomoc kredytowa i wycena są oferowane, czy publikować prowizję).
7. **Kto pisze treści** (biuro, agent SEO z akceptacją biura, copywriter) i jaki budżet godzin w miesiącu.
8. Czy publikować numer i e-mail agenta na ofertach i `/zespol` (zgoda RODO pracownika).

---

## 6. KPI w Google Search Console

Mierzyć co tydzień, porównując 28 dni do poprzednich 28 dni. Punkt zero: tydzień wdrożenia sprintu 1.

| KPI | Gdzie w GSC | Cel orientacyjny |
|---|---|---|
| Kliknięcia i wyświetlenia (całość) | Skuteczność → Wyniki wyszukiwania | stały wzrost miesiąc do miesiąca |
| CTR stron `/oferty/*` | Skuteczność, filtr strony „/oferty/” | wzrost po T5 i K3 |
| Zapytania niebrandowe (bez „pryzmat”, „marzdom”) | Skuteczność, filtr zapytań (regex, wykluczenie) | udział rośnie |
| Pozycja dla fraz: „działki Barczewo”, „biuro nieruchomości Barczewo”, „nieruchomości Olsztyn”, „sprzedaż mieszkania Olsztyn” | Skuteczność, filtr zapytania | wejście do top 10 dla fraz lokalnych |
| Strony zaindeksowane / niezaindeksowane | Indeksowanie → Strony | wszystkie oferty i strony usług zaindeksowane; `/zespol` zaindeksowany lub świadomie noindex |
| Stan sitemap (`sitemap.xml`, `sitemap-oferty.xml`) | Indeksowanie → Mapy witryn | 0 błędów, wykryte = przesłane |
| Core Web Vitals mobile (LCP, INP, CLS) | Wrażenia → Podstawowe wskaźniki internetowe | 100% adresów „dobre” (LCP < 2,5 s) |
| Wyniki z elementami rozszerzonymi (FAQ, okruszki, Breadcrumb) | Ulepszenia | 0 błędów, brak ostrzeżeń krytycznych |
| Obrazy (wyniki „Grafika”) | Skuteczność → typ wyszukiwania: Grafika | wyświetlenia > 0 po T1 |
| Strony 404 / soft 404 | Indeksowanie → Strony | brak soft 404 na aktywnych ofertach |

Poza GSC (z bazy): liczba zgłoszeń (`leads`, bez spamu) i kliknięć tel/WhatsApp (`contact_events`) tygodniowo, według `page_path` i `source`, oraz odsetek zgłoszeń z `/dzialki/sprawdz`.
