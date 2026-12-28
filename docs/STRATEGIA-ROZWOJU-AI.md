# Strategia rozwoju Marzdom / PRYZMAT z wykorzystaniem AI

Data: 2026-12-28. Raport z pracy zespołu 5 agentów (audytor strony, analityk rynku, strateg SEO/GEO, architekt produktów AI, wizjoner modelu biznesowego) z krytyczną syntezą koordynatora.

Zasady: to tylko analiza i plan, kod aplikacji nie był zmieniany. Fakty o firmie ograniczono do potwierdzonych (od 2015 r., ponad 100 klientów, 10 rekomendacji FB = 100% poleca, 1 opinia Google 5/5). Liczby rynkowe są podane ze źródłem i, gdzie trzeba, oznaczone jako szacunek. Wyszukiwarka agentów działała spoza Polski, więc wyniki mogą odbiegać od polskiego Google.

---

## 1. Diagnoza w 10 punktach

1. **Solidny fundament techniczny.** Next.js 14, oferty z ASARI w Neon z codzienną synchronizacją (`vercel.json`, cron 4:00), leady trafiają do ASARI (`app/api/kontakt/route.ts`), są Telegram, Postfly i seo-agent z fact-checkiem oraz białą listą źródeł (`scripts/seo-agent/`). Taka automatyzacja to rzadkość wśród lokalnych biur. Infrastruktura jest, brakuje produktu i dystrybucji.
2. **Strony ofert są wolne i niecache'owane.** `export const dynamic = "force-dynamic"` wyłącza `revalidate = 1800` w `app/oferty/page.tsx:10`, `app/oferty/[slug]/page.tsx:27` i `app/dzialki/page.tsx:11`. Na żywo widać `Cache-Control: no-store` i `X-Vercel-Cache: MISS`. Funkcja działa w regionie iad1 (USA), bo w `vercel.json` brakuje `regions`.
3. **Oferty są niewidoczne dla Google i AI.** Ofert nie ma w sitemapie (10 URL-i, w tym śmieciowy `/poradnik/.../opengraph-image`). Strony ofert nie mają żadnego JSON-LD. Nieistniejąca oferta zwraca 200 z `index,follow` (miękki 404). Nie ma `/llms.txt`.
4. **Konwersja na telefonie jest słaba, a strona niczego nie mierzy.** Na smartfonie numer i CTA w nagłówku są ukryte (`components/layout/Navbar.tsx:63,71`). Nie ma WhatsApp ani przyklejonego paska kontaktu. Nie ma też analityki (brak GA4, Vercel Analytics, pikseli), więc nie wiadomo, ile leadów przynosi strona.
5. **Leady mogą ginąć po cichu.** Bez SMTP zgłoszenie trafia tylko do logów, a użytkownik i tak widzi sukces (`app/api/kontakt/route.ts:161-170`). Do ASARI idą tylko imię, telefon i e-mail, bez treści i oferty. Nie ma honeypota ani limitu zapytań. Konfiguracji SMTP na produkcji nie sprawdzaliśmy.
6. **Drobne błędy osłabiają wiarygodność.** Tytuł ma „| PRYZMAT | PRYZMAT”, bo `lib/seo.ts:10` i szablon w `app/layout.tsx:20` dopisują markę dwa razy. Liczniki renderują się jako „0 lat / 0+ klientów” bez JS (`components/sections/Stats.tsx`, `About.tsx`), tak widzą je boty i AI. OG strony głównej to SVG, a favicon.png zwraca 404. Hero ma zdjęcia z Unsplash. Na stronie głównej nie ma ani jednej oferty.
7. **Encja marki jest rozmyta.** Domena to „Marzdom”, firma to „PRYZMAT”, a profil Otodom nazywa się ogólnie „Biuro Nieruchomości”. W wynikach pojawia się obca firma „PPHU Mar-Dom”. Profil Google Business nie jest przejęty, jest 1 opinia Google. Liderzy w Olsztynie mają od 99 do 1624 opinii według sonarhome.pl (to nie Google Maps).
8. **Treści prawie nie ma.** Poradnik ma 1 artykuł (`content/blog/czy-mozna-budowac-dzialka-gmina-barczewo.mdx`, ok. 465 słów, poniżej progu `MIN_WORDS=1000` z `lib/blog-checks.ts`). Seo-agent skleja frazy mechanicznie (`lib/topic-picker.ts`) i rozkłada tematy równo na 13 gmin, zamiast skupić się na Barczewie i Olsztynie.
9. **Rynek otwiera okno na niszę.** Otodom zmienił cennik dla agencji (od 31.03.2026 opłata zależy od portfela, a 5.05.2026 UOKiK wszczął postępowanie wyjaśniające, źródło: blog.ongeo.pl), więc własny kanał jest coraz cenniejszy. W Olsztynie silne online są 2–3 agencje (Digital Broker, TreeHouse, Good Life). Żadna z oglądanych nie ma wersji obcojęzycznej ani narzędzi AI. W gminach podmiejskich (Barczewo, Purda, Jeziorany) nie znaleźliśmy agencji z silną marką online. Stawiguda ma +17,7% mieszkańców wobec 2011 r. (rp.pl, GUS), co pokazuje postępującą suburbanizację.
10. **Specjalizacja w działkach to największy atut.** Profil Otodom ma 7 ofert i wszystkie to działki (Barczewo, Maruny, Biesówko, Gady). Strona `/dzialki` opisuje stan prawny po reformie planistycznej, a reforma (plany ogólne, nowe zasady WZ) tworzy u właścicieli działek realną niepewność. To naturalna pozycja eksperta: „biuro od działek pod Olsztynem”. Wniosek: home staging i wideo wnętrz nie są priorytetem przy obecnym portfelu.

---

## 2. Top 5 quick wins (7–14 dni)

| # | Co | Pliki | Nakład | Efekt |
|---|---|---|---|---|
| 1 | **Szybkość ofert.** Usunąć `force-dynamic` (ISR 1800 s zacznie działać), dodać `"regions": ["fra1"]` w `vercel.json` (Neon też powinien być w UE, do sprawdzenia). Po synchronizacji wywołać `revalidatePath`. | `app/oferty/page.tsx`, `app/oferty/[slug]/page.tsx`, `app/dzialki/page.tsx`, `vercel.json`, `app/api/sync` | S | TTFB i LCP, SEO, konwersja |
| 2 | **Indeksacja ofert.** Dodać slugi ofert do sitemapy (z bazy albo przez `app/sitemap.ts`), wykluczyć `*/opengraph-image`, zwracać prawdziwe 404 (sprawdzenie przed Suspense), dodać JSON-LD `RealEstateListing` + `Offer` + `BreadcrumbList` i zdjęcie oferty jako `og:image`. | `next-sitemap.config.js`, `app/oferty/[slug]/page.tsx`, `lib/seo.ts` | S/M | Oferty w Google, AI i podglądach linków |
| 3 | **Kontakt na telefonie i pomiar.** Przyklejony pasek „Zadzwoń / WhatsApp / SMS”, Vercel Analytics lub GA4 ze zdarzeniami `tel:`, submit i WhatsApp. Alarm na Telegram, gdy SMTP nie działa. Pełna treść i oferta w leadzie ASARI. Honeypot. | `app/layout.tsx`, nowy `components/layout/MobileContactBar.tsx`, `app/api/kontakt/route.ts`, `lib/telegram.ts` | S | Więcej leadów i wiadomo, skąd przychodzą |
| 4 | **Higiena encji.** Usunąć podwójne „PRYZMAT” (`lib/seo.ts:10`), renderować liczniki na serwerze, OG w PNG, poprawić favicon. Dodać `alternateName: "Marzdom"`, `sameAs` (FB, Otodom, GBP) i `foundingDate` do schema. Dodać `public/llms.txt` i `FAQPage` na `/dzialki`. | `lib/seo.ts`, `app/page.tsx`, `components/sections/Stats.tsx`, `About.tsx`, `public/` | S | SEO, GEO, wiarygodność |
| 5 | **Przejęcie Google Business Profile i maszyna opinii.** Weryfikacja GBP (adres Barczewko 126B), kategorie, obszar obsługi, zdjęcia własne. Ujednolicić NAP (najpierw nazwa profilu Otodom). Poprosić 10 osób rekomendujących na FB o opinię Google. Automatyczny SMS lub Telegram z linkiem do opinii 7 dni po akcie notarialnym. | poza repo (opcjonalnie później cron w `vercel.json`) | S | Mapy Google, zaufanie, cel 15–20 opinii w 90 dni |

---

## 3. Nieszablonowe inicjatywy AI i growth (po syntezie, wg priorytetu)

Wspólna baza dla inicjatyw A–H: katalog `lib/ai/` z AI SDK i Vercel AI Gateway (budżety, fallback modeli), Claude Haiku do klasyfikacji i czatu, Sonnet do treści. Do tego **`lib/ai/guards.ts`**, czyli wydzielony z Postfly „strażnik liczb”: każda cena, metraż lub odległość podana przez AI musi pochodzić z bazy albo z API. Pakiet `ai` nie jest dziś zainstalowany. Przy około 30 ofertach cały katalog mieści się w kontekście modelu z cache promptów, więc pgvector nie jest potrzebny.

### A. „Paszport działki”: raport AI z danych publicznych (flagowy wyróżnik)
- **Opis:** dla każdej oferty działki oraz jako formularz „sprawdź swoją działkę” (numer działki lub punkt na mapie). Raport składa się z danych publicznych:
  - ULDK GUGiK: geometria i powierzchnia;
  - Krajowa Integracja MPZP i status planu ogólnego gminy: przeznaczenie terenu;
  - GESUT: uzbrojenie, orientacyjnie;
  - OSM/ORS: odległości do Olsztyna, szkoły i jeziora.
  Claude pisze z tego raport zrozumiałym językiem, z linkami do źródeł i datą pobrania danych, a pośrednik go zatwierdza. Wersja premium to płatny audyt działki (propozycja do sprawdzenia: 300–800 zł, zaliczane na poczet prowizji).
- **Dlaczego:** łączy obecną specjalizację (działki), lukę rynkową (nikt w regionie tego nie robi) i niepewność po reformie planistycznej. Raport jest też treścią, którą cytują wyszukiwarki AI. Formularz „sprawdź swoją działkę” przyciąga właścicieli, czyli przyszłych sprzedających.
- **Nakład:** M. **Ryzyko:** dane publiczne bywają nieaktualne, a raport nie może twierdzić „można budować”. Potrzebne zastrzeżenie „nie jest opinią prawną” i sprawdzenie zakresu OC. Endpointy API trzeba zweryfikować, bo architekt podał je z pamięci.
- **Miara:** liczba raportów miesięcznie, leady sprzedających z formularza, pozycje na frazy „działka [gmina] MPZP”.
- **Pliki:** `lib/geo/uldk.ts`, `lib/geo/mpzp.ts`, `app/dzialki/analiza/page.tsx`, `app/api/dzialka/route.ts`, sekcja w `app/oferty/[slug]/page.tsx`, kolumna `parcel_report jsonb` w `listings`.
- **Pierwszy krok:** ręcznie zrobić jeden wzorcowy raport dla działki z oferty i sprawdzić w BIP stan planów ogólnych w gminach Barczewo, Purda, Dywity i Jonkowo.

### B. Agent kwalifikujący leady z odpowiedzią w kilka minut
- **Opis:** każde zapytanie (formularz, czat, Telegram) analizuje Haiku i zwraca strukturę: intencja (kupno, sprzedaż, najem), budżet, finansowanie, termin, oferta. Na Telegram agenta trafia karta z oceną i szkicem odpowiedzi oraz przyciskami „Oddzwonię” i „Wyślij szkic”. Wiadomość do klienta zawsze wysyła człowiek.
- **Dlaczego:** w nieruchomościach wygrywa ten, kto pierwszy oddzwoni. Mały zespół zyskuje „recepcję” bez etatu.
- **Nakład:** S/M. **Ryzyko:** RODO (informacja o profilowaniu w polityce prywatności). Bez automatycznego wysyłania do klientów.
- **Miara:** mediana czasu do pierwszego kontaktu, odsetek leadów zamienionych na prezentację.
- **Pliki:** `lib/ai/qualifyLead.ts`, `app/api/kontakt/route.ts`, `app/api/telegram/webhook/route.ts`, tabela `leads`.
- **Pierwszy krok:** wydzielić `createAsariLead` do `lib/asari-leads.ts` i dodać pełną treść zapytania do leada.

### C. „Agent-ready Marzdom”: oferty dla ChatGPT, Perplexity i Claude
- **Opis:** publiczny serwer MCP tylko do odczytu (`search_listings`, `get_listing`, `request_viewing` z potwierdzeniem przez człowieka), `llms.txt`, pełne schema ofert i strona „Fakty o firmie” z potwierdzonymi danymi.
- **Dlaczego:** kupujący coraz częściej pytają asystentów AI, a dziś AI odsyła do Otodom. To niszowy ruch, w którym Marzdom może być pierwszy w regionie, przy niskim koszcie.
- **Nakład:** S. **Ryzyko:** scraping (dane i tak są publiczne), nadużycia, więc potrzebny limit zapytań i BotID.
- **Miara:** ruch z referrerów AI, wywołania MCP, cytowania marki w odpowiedziach AI (ręczny test co miesiąc na 20 pytaniach).
- **Pliki:** `app/api/mcp/[transport]/route.ts`, `public/llms.txt`, `lib/seo.ts`.
- **Pierwszy krok:** `llms.txt` i schema ofert (quick wins 2 i 4), potem MCP.

### D. Asystent ofert z rozmową zamiast filtrów
- **Opis:** czat na `/oferty` i stronie głównej, np. „dom z ogrodem do 700 tys., 20 minut od Olsztyna, blisko jeziora”. Narzędzie `searchListings` przekłada pytanie na SQL, czas dojazdu liczy przez izochrony (ORS), a odpowiedź to karty ofert. Pytania bez pasującej oferty trafiają do pośrednika jako sygnał popytu.
- **Dlaczego:** dodatkowo zbiera dane o tym, czego klienci szukają, a czego biuro nie ma, czyli wskazówki, jakie oferty pozyskiwać.
- **Nakład:** M. **Ryzyko:** zmyślone oferty (odpowiedzi tylko z wyników narzędzia), AI Act art. 50 (komunikat „rozmawiasz z AI”), koszt (Haiku i limit zapytań).
- **Miara:** odsetek rozmów zakończonych kontaktem, liczba zebranych zapytań bez dopasowania.
- **Pliki:** `app/api/chat/route.ts`, `components/ai/OfferAssistant.tsx`, `lib/ai/tools/searchListings.ts`, tabela `ai_queries`.
- **Pierwszy krok:** zbudować najpierw narzędzie `searchListings` jako zwykły endpoint, przyda się też w C i F.

### E. Własne dane rynkowe: „Indeks działek Barczewo–Olsztyn” i orientacyjna wycena
- **Opis:** kwartalny raport cen z ofert ASARI w Neon (mediana zł/m², podział budowlane i rolne, czas sprzedaży), docelowo z cenami transakcyjnymi z Rejestru Cen Nieruchomości. Na tej bazie formularz „ile jest warta moja działka lub dom” zwraca widełki liczone przez kod, a model tylko je opisuje. Pełny raport przychodzi mailem i zakłada lead sprzedającego w ASARI.
- **Dlaczego:** AI chętnie cytuje unikalne liczby (GEO). Lead sprzedającego to najcenniejszy lead w branży. Raport płatny odrzucamy (patrz sekcja 5), za to darmowy jest świetnym magnesem na kontakty.
- **Nakład:** M/L. **Ryzyko:** nie nazywać tego „wyceną” (formuła „szacunek orientacyjny, nie operat rzeczoznawcy”). Przy małej próbie trzeba pokazywać przedziały i liczbę obserwacji. Dostępność i format danych RCN do weryfikacji.
- **Miara:** leady sprzedających miesięcznie, odsetek podpisanych umów pośrednictwa, cytowania raportu.
- **Pliki:** `lib/valuation/comparables.ts`, `app/wycena/`, `app/raport-cen/`, tabela `valuation_requests`.
- **Pierwszy krok:** zapytanie SQL na tabeli `listings` i jedna strona z wykresem dla gminy Barczewo.

### F. „Kupujesz z daleka”: Warszawa, Trójmiasto, Polonia, cudzoziemcy
- **Opis:** pakiet zdalnego zakupu: oglądanie na żywo przez wideo z nagraniem, Paszport działki, checklista dokumentów, umowa pośrednictwa w formie elektronicznej, koordynacja z notariuszem i pełnomocnikiem, a po zakupie zarządzanie najmem (usługa już istnieje). Wersje oferty EN, DE i UK generuje workflow po synchronizacji, a pośrednik je zatwierdza. Strony `/en/...` z hreflang.
- **Dlaczego:** żadna z oglądanych agencji w okolicy nie ma wersji obcojęzycznej. W 2025 r. cudzoziemcy kupili w Polsce około 17,7 tys. mieszkań, głównie Ukraińcy i Białorusini (GetHome przez comparic.pl). Skali Polonii nie potwierdziliśmy, to luka w danych.
- **Nakład:** M. **Ryzyko:** AML (pośrednik jest instytucją obowiązaną, więc zdalna identyfikacja musi być rzetelna), błędne tłumaczenia (strażnik faktów PL do tłumaczenia).
- **Miara:** zapytania spoza województwa i spoza Polski, ruch organiczny na stronach obcojęzycznych.
- **Pliki:** `workflows/listing-enrich.ts`, tabela `listing_translations`, `app/[locale]/oferty/[slug]`, `next-sitemap.config.js`. Pole `englishDescription` z ASARI (`lib/asari.ts`) nie jest dziś zapisywane.
- **Pierwszy krok:** landing „Kupujesz z zagranicy lub z innego miasta” w PL i EN oraz zapis `englishDescription` w bazie.

### G. Przejrzysty sprzedający: teczka oferty i tygodniowy raport AI
- **Opis:** (1) „Teczka oferty” wzorowana na brytyjskim „material information”: KW, MPZP/WZ, media, koszty utrzymania, znane wady, publikowane dobrowolnie. (2) Co poniedziałek każdy sprzedający dostaje raport: wyświetlenia oferty, zapytania, czas na rynku, porównanie z konkurencją i rekomendację napisaną przez Claude, którą pośrednik akceptuje przed wysłaniem.
- **Dlaczego:** to argument przy pozyskiwaniu umów na wyłączność („widzisz wszystko co tydzień”) i podstawa rozmowy o korekcie ceny. Buduje zaufanie, którego dziś nie widać w opiniach.
- **Nakład:** M. **Ryzyko:** rekomendacje cenowe tylko na danych ze źródłem, RODO.
- **Miara:** liczba umów na wyłączność, odnowienia, polecenia.
- **Pliki:** `app/api/cron/seller-report/route.ts`, cron w `vercel.json`, tabele `listing_views` i `seller_reports`.
- **Pierwszy krok:** zbieranie wyświetleń ofert (quick win 3) i ręczny raport dla jednego sprzedającego.

### H. Strony gmin i wsi z danymi, bez thin content
- **Opis:** 13 stron gmin (lista z `scripts/seo-agent/config.ts`), potem wybrane wsie (Barczewko, Wójtowo, Ramsowo, Maruny). Na każdej: status planu ogólnego, aktualne i archiwalne oferty, mediana cen z E, dojazd do Olsztyna, lokalne FAQ. Strona jest publikowana tylko przy N unikalnych faktach i co najmniej 1 ofercie, w przeciwnym razie dostaje `noindex`. Do tego test podobieństwa między stronami i akceptacja przez Telegram, tak jak w seo-agencie.
- **Dlaczego:** na frazy „działki Barczewo” czy „domy pod Olsztynem” rankują dziś tylko portale. Lokalne dane to przewaga, której portale nie mają.
- **Nakład:** M. **Ryzyko:** kara za treści szablonowe, stąd progi jakości.
- **Miara:** liczba zaindeksowanych stron, ruch z fraz lokalnych.
- **Pliki:** `app/[gmina]/page.tsx` albo `app/okolice/[gmina]`, `lib/blog.ts`, `next-sitemap.config.js`.
- **Pierwszy krok:** strony dla Barczewa i Purdy jako pilot.

### I. Seo-agent 2.0: popyt zamiast sklejania fraz
- **Opis:** fraz z kolejki opartej na realnym popycie (eksport z Search Console do `content/keywords.csv`) zamiast `buildTargetKeyword` (`lib/topic-picker.ts`). Rotacja ważona: Barczewo i Olsztyn około 50%. Kontrola kanibalizacji, wstrzykiwanie danych z ASARI i E, automatyczne `FAQPage` i `og:type=article`, comiesięczny tryb „odśwież stary tekst”, post na GBP przez Postfly po każdej publikacji.
- **Nakład:** S/M. **Ryzyko:** niskie, pipeline z fact-checkiem już istnieje.
- **Miara:** 1–2 teksty tygodniowo przechodzące fact-check, kliknięcia z Search Console.
- **Pliki:** `scripts/seo-agent/*`, `lib/topic-picker.ts`, `lib/blog-checks.ts`, `app/poradnik/[slug]/page.tsx`.
- **Pierwszy krok:** podpiąć Search Console i rozbudować obecny artykuł powyżej 1000 słów.

### J. Alerty „opisz swoje życie”
- **Opis:** zamiast filtrów kupujący opisuje sytuację, np. „dwoje dzieci, praca w Olsztynie, pies, budżet 600 tys.”. Po każdej synchronizacji Haiku ocenia dopasowanie nowych ofert i wysyła mail lub wiadomość na Telegram z uzasadnieniem, co pasuje, a czego brakuje, oraz linkiem do umówienia prezentacji.
- **Nakład:** S/M. **Ryzyko:** RODO (double opt-in).
- **Miara:** liczba zapisanych profili, odsetek otwarć, prezentacje.
- **Pliki:** `app/api/alerts/`, tabela `buyer_profiles`, hook w `app/api/sync`.
- **Pierwszy krok:** formularz zapisu przy pustych wynikach wyszukiwania.

### K. „Działka pod klucz” z partnerami
- **Opis:** pakiet działka + geodeta + architekt (projekt gotowy) + wykonawca domu modułowego lub szkieletowego + doradca kredytowy. Paszport działki (A) dodaje do raportu przykładową wizualizację zabudowy, wyraźnie oznaczoną jako poglądowa.
- **Dlaczego:** kupujący z miasta kupują dom, a nie ziemię. Opłata za polecenie od partnerów, jawna wobec klienta, to nowy przychód.
- **Nakład:** M. **Ryzyko:** wpadka partnera uderza w markę. Konflikt interesów trzeba ujawnić na piśmie.
- **Miara:** liczba sprzedanych pakietów, przychód z poleceń.
- **Pierwszy krok:** 3 rozmowy z wykonawcami domów modułowych i 1 z doradcą kredytowym.

### L. Twarze regionu: wideo z mieszkańcami i krótkie filmy ofert
- **Opis:** cykl „Dlaczego tu mieszkam” z mieszkańcami gmin, sołtysami i KGW. Krótkie filmy ofert (Remotion: zdjęcia z ASARI, parametry z bazy, lektor TTS z oznaczeniem „głos AI”) publikowane przez obecny Postfly. Przy działkach ujęcia z drona zamiast generowanych wnętrz.
- **Nakład:** S (treści ludzkie) / M (automatyczne wideo). **Ryzyko:** regularność, oznaczanie treści AI.
- **Miara:** wyświetlenia i kliknięcia z social mediów, zapytania z social mediów.
- **Pliki:** `video/`, `workflows/listing-video.ts`, `lib/postfly-client.ts`.
- **Pierwszy krok:** nagrać 1 rozmowę i 1 lot dronem nad działką z oferty.

Na później, po uchwaleniu ustawy: **pakiet zgodności i zarządzania najmem krótkoterminowym nad jeziorami.** Rządowy projekt centralnego wykazu z karami do 50 tys. zł (gazetaprawna.pl, druk 2353) nie ma potwierdzonego uchwalenia. Teraz wystarczy artykuł-checklista w poradniku.

---

## 4. Roadmapa na 90 dni (sprinty dwutygodniowe, start 2027-01-04)

| Sprint | Termin | Zakres | Rezultat |
|---|---|---|---|
| 0 | 4–15.01 | Quick wins 1–5. Decyzja o SMTP i analityce. Weryfikacja GBP. Prośby o opinie. | Szybkie, zaindeksowane oferty, pomiar leadów, GBP w toku |
| 1 | 18–29.01 | Fundament `lib/ai/` (Gateway, budżety, `guards.ts`). B: kwalifikacja leadów na Telegram. `llms.txt` i strona „Fakty o firmie”. Strona „Jak używamy AI” połączona z polityką prywatności. | Odpowiedź na lead w kilka minut |
| 2 | 1–12.02 | I: seo-agent 2.0 i Search Console. Rozbudowa artykułu o działkach. Pierwsze zapytanie SQL do indeksu cen (E). Ręczny wzorcowy Paszport działki (A). | 2 teksty tygodniowo, pierwszy indeks cen |
| 3 | 15–26.02 | A: automatyczny Paszport działki w ofertach (ULDK, MPZP, odległości). Strony gmin Barczewo i Purda (H, pilot). | Wyróżnik gotowy przed sezonem działkowym (marzec–wrzesień) |
| 4 | 1–12.03 | D: asystent ofert. C: serwer MCP. Formularz „sprawdź swoją działkę” (wersja A dla sprzedających). | Kanał AI i magnes na sprzedających |
| 5 | 15–26.03 | E: orientacyjna wycena z leadem sprzedającego. Publikacja raportu kwartalnego. F: landing „Kupujesz z daleka” i zapis `englishDescription`. | Pierwsze leady sprzedających z wyceny |
| 6 | 29.03–9.04 | G: tygodniowy raport sprzedającego (pilot na 3 ofertach). J: alerty dopasowane do profilu. Kolejne 3–4 strony gmin. Przegląd KPI i decyzja o K i L. | Pełny lejek: przyciąganie, kwalifikacja, utrzymanie |

KPI po 90 dniach (cele do ustalenia z właścicielem po pierwszym miesiącu pomiaru): leady ze strony miesięcznie, mediana czasu odpowiedzi, liczba opinii Google, zaindeksowane oferty i strony gmin, leady sprzedających, cytowania marki w AI.

---

## 5. Pomysły odrzucone i powód

- **pgvector i embeddingi ofert:** przy około 30 ofertach to przerost. Wystarczy katalog w kontekście modelu z cache promptów. Wrócić do tematu powyżej 300 ofert.
- **Wirtualny home staging jako priorytet:** portfel to głównie działki, a ryzyko UOKiK i AI Act jest wysokie. Najwyżej później, przy domach, z obowiązkowym oryginałem i znakiem wodnym.
- **Wideo wnętrz generowane przez AI:** wprowadza w błąd co do stanu nieruchomości.
- **Głosowy recepcjonista AI:** nakład L i wątpliwa polszczyzna. Mniejszym kosztem to samo da B plus przekierowanie po godzinach na SMS z linkiem.
- **Autopilot odpowiedzi do klientów bez człowieka:** ryzyko wizerunkowe i prawne.
- **Flipping lub iBuying na własny kapitał:** wiąże gotówkę i tworzy konflikt interesów wobec sprzedających (przykład Zillow Offers, do weryfikacji w źródle).
- **Ogólnopolski model online z niską stałą opłatą:** przewagą biura jest lokalność, nie cena (przykład Purplebricks, do weryfikacji).
- **Płatne raporty i subskrypcja danych:** lokalnie za mało płacących odbiorców. Raport ma sens tylko jako darmowy magnes (E).
- **„Sprzedaj teraz, zapłać przy akcie” z finansowaniem przez biuro:** ryzyko działalności kredytowej. Zostaje lżejszy wariant: partnerskie ekipy z odroczoną płatnością, do rozważenia później.
- **Partnerstwo z gminą przy terenach inwestycyjnych:** długie procedury i zamówienia publiczne, nie w 90 dni.

---

## 6. Pytania do właściciela

1. Czy SMTP jest skonfigurowany na produkcji (Vercel) i czy zgłoszenia z formularza na pewno docierają? Kto i jak szybko je dziś obsługuje?
2. Kto może przejąć Google Business Profile (dostęp do adresu Barczewko 126B do weryfikacji, konto Google firmy)? Czy profil jest zgłoszony na kogoś innego?
3. Jaka marka ma być główna: „Marzdom” czy „PRYZMAT”? Od tego zależą GBP, schema, Otodom i całe GEO.
4. Ile ofert jest dziś aktywnych w ASARI, jakich typów, i czy oferty w przyszłości mają być głównie działkami?
5. Czy jest zgoda na mierzenie ruchu (GA4 albo Vercel Analytics) i aktualizację polityki prywatności o AI i profilowanie leadów?
6. Miesięczny budżet na AI (modele, Gateway, API map) i na płatne narzędzia (np. ORS, drona)?
7. Czy OC pośrednika obejmuje raporty o działkach? Czy jest prawnik do konsultacji AML, umów elektronicznych i zastrzeżeń przy wycenie?
8. Czy biuro chce i może obsługiwać klientów po angielsku, niemiecku lub ukraińsku? Kto prowadziłby rozmowy?
9. Którzy partnerzy są już w kontakcie (geodeci, notariusze, doradcy kredytowi, wykonawcy domów)?
10. Kto zatwierdza treści generowane przez AI (artykuły, raporty, tłumaczenia) i ile czasu tygodniowo może na to poświęcić?
11. Czy landing inwestycji Barczewo (`components/barczewo/*`, `/api/kontakt-barczewo`, dziś 404 pod `/inwestycja-barczewo`) ma wrócić, czy można go usunąć?
12. Jakie są dziś główne źródła klientów (polecenia, Otodom, FB, strona) i jaki cel przychodowy na 2027?
