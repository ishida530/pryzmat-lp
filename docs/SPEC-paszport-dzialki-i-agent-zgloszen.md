# Specyfikacja: „Paszport działki” (A) i agent wstępnej oceny zgłoszeń (B)

Data: 2026-12-28. Dokument powstał jako analiza z perspektywy prezesa biura (przychód z prowizji 2,5%, pozyskanie ofert, czas zespołu, ryzyko prawne). Przy pisaniu nie zmieniano kodu. Fakty z sieci mają źródło. Wartości oznaczone **[szacunek]** lub **[cel]** to założenia do potwierdzenia, a nie dane.

---

## 0. Werdykt prezesa w skrócie

1. **Pieniądze przynoszą nowe umowy pośrednictwa od właścicieli działek, a nie raporty dla kupujących.** Mamy 9 ofert, prawie same działki po 52–250 tys. zł. Jedna sprzedana działka za 150 tys. zł daje ok. 3 750 zł prowizji **[przykład]**. Działka wielorodzinna w Barczewie (1,75 mln zł) daje ok. 43 750 zł. Każdy projekt mierzymy liczbą nowych ofert, a nie liczbą wygenerowanych raportów.
2. **Kolejność: najpierw B w wersji „bez AI” (2–3 dni), potem A jako formularz dla właścicieli z ręcznie dopracowanym paszportem (4–5 dni), a AI dokładamy do obu na końcu.** B to tania „rura”, przez którą przejdą też zgłoszenia z A. Bez niej lead z paszportu wylądowałby w skrzynce tak samo jak dziś i mógłby zginąć.
3. **Paszport jest dla sprzedającego.** Dla kupujących wystarczy raz, ręcznie (z pomocą AI offline), opisać 9 obecnych ofert. Automat do tego jest niepotrzebny.
4. **Raport za rozmowę.** Właściciel od razu dostaje darmowy „mini-wynik” (granice, powierzchnia, status planu ogólnego gminy). Pełny paszport z orientacyjną ceną przygotowuje pośrednik po krótkiej rozmowie telefonicznej. Tak chronimy czas zespołu i mamy uzasadnienie do telefonu.
5. **Moment jest dobry, i to jest fakt, a nie marketing.** Plan ogólny gminy Barczewo obowiązuje od 27.05.2026 (uchwała XXVII(238)2026 z 30.04.2026, Dz. Urz. Woj. Warm.-Maz. 2026 poz. 1997, źródło: [e-mapa.net](https://e-mapa.net/plan_ogolny/281401-barczewo)). Plany ogólne Dywit, Jonkowa, Gietrzwałdu i Olsztyna figurują jako obowiązujące, Jezioran jako uchwalony (źródło: [e-mapa.net, lista](https://e-mapa.net/plan_ogolny/)). Dla Purdy i Stawigudy nie ustaliłem statusu, trzeba to sprawdzić w BIP. Po wejściu planu ogólnego decyzję WZ da się wydać tylko w obszarze uzupełnienia zabudowy (źródło: [blog.ongeo.pl](https://blog.ongeo.pl/jak-wyznaczyc-obszary-uzupelnienia-zabudowy)). Właściciele naprawdę nie wiedzą, „co teraz z ich działką”, i to jest nasz pretekst do rozmowy.
6. **Bez dystrybucji formularz dostanie 0 zgłoszeń.** Ruch na stronie jest mały (pomiar dopiero startuje). Paszport trzeba wypchnąć poza stronę: lokalne grupy FB, wpis w Google Business, ulotka lub list do właścicieli. To zadanie biura, nie programisty.

---

## 1. Projekt B: agent wstępnej oceny zgłoszeń („karta zgłoszenia”)

### 1.1 Cel biznesowy
- Żadne zgłoszenie nie ginie. Każde ma zapis w bazie, lead w ASARI z pełną treścią i kartę w mailu.
- Pośrednik w 10 sekund widzi, kogo oddzwonić najpierw i co powiedzieć.
- Mierzymy czas do pierwszego kontaktu i to, ile zgłoszeń zamienia się w spotkanie lub umowę.

Czego B nie robi: nie pisze do klienta, nie umawia terminów i nie odpowiada w imieniu biura.

### 1.2 Stan obecny (z kodu)
- `app/api/kontakt/route.ts` wysyła mail (SMTP) i lead do ASARI. Do ASARI trafiają tylko imię, telefon i e-mail, bez treści, źródła i oferty (linie 34–40).
- Źródła formularzy: `hero_lead` (Hero, cel: sprzedaż/wynajem/zarządzanie), `contact_section`, `contact_page`, `barczewo_lead` (osobny endpoint `app/api/kontakt-barczewo/route.ts`).
- Zgłoszenia nie są zapisywane w bazie. Jest tylko licznik w `contact_events` (typ, ścieżka, źródło, bez danych osobowych).
- **Błąd do poprawki przy okazji:** `app/api/kontakt-barczewo/route.ts` wstawia `body.imie`, `body.telefon` i `body.email` do HTML maila bez escapowania (linie 34–42). Trzeba użyć tego samego `escapeHtml` co w `kontakt/route.ts` (najlepiej wydzielić do `lib/`). Sprawdzić też, czy ten endpoint zapisuje `contact_events` i ma honeypot.

### 1.3 MVP (2–3 dni programisty)

**Krok 1. Wydzielenie wspólnej logiki (bez zmiany zachowania)**
- `lib/leads/asari.ts`: przenieść tu `createAsariLead`, a funkcja ma zwracać ID klienta z ASARI (`json.data`), nie tylko true/false.
- `lib/leads/escape.ts`: `escapeHtml`.
- Oba endpointy (`kontakt`, `kontakt-barczewo`) korzystają z tych modułów.

**Krok 2. Tabela `leads` w Neon** (dopisać do `db/schema.sql`):

| kolumna | typ | uwagi |
|---|---|---|
| id | uuid pk | |
| created_at | timestamptz | |
| source | text | hero_lead / contact_section / contact_page / barczewo_lead / paszport / oferta |
| page_path | text | z nagłówka referer |
| listing_id | text null | gdy formularz jest na stronie oferty |
| name, phone, email | text | dane osobowe |
| payload | jsonb | wszystkie pola formularza |
| card | jsonb | wynik reguł i AI (sekcja 1.4) |
| priority | text | goracy / cieply / zimny / spam |
| ai_used | boolean | czy kartę uzupełniło AI |
| asari_customer_id | text null | |
| contacted_at | timestamptz null | kliknięcie „Skontaktowałem się” |
| outcome | text null | spotkanie / umowa / brak / nieaktualne (wpisuje człowiek, później) |
| delete_after | date | created_at + 3 lata (zgodnie z polityką prywatności) |

**Krok 3. Reguły (bez AI, działają od pierwszego dnia).** Funkcja `lib/leads/rules.ts` → `scoreLead(payload, source)` zwraca intencję, pilność i powody (lista tekstów widoczna na karcie).

**Krok 4. AI (włącza się tylko, gdy w Vercelu jest `ANTHROPIC_API_KEY`).** `lib/leads/qualify.ts` używa Claude Haiku ze structured output (schemat zod jak w 1.4). Limit czasu 6 s. Po przekroczeniu albo przy błędzie karta idzie bez części AI z dopiskiem „AI niedostępne”. Formularz nigdy nie czeka na AI dłużej niż limit i nigdy nie zwraca przez nie błędu.
- **Do AI nie wysyłamy telefonu ani e-maila.** Model dostaje tylko: źródło, stronę, pola wyboru, treść wiadomości, imię (do szkicu) i dane oferty z bazy (tytuł, cena, lokalizacja), jeśli jest `listing_id`.
- System prompt: AI wyciąga fakty z treści, nie zgaduje. Brak informacji to `null`. Nie wymyśla cen ani faktów o ofercie, korzysta tylko z przekazanych danych oferty. Pilność może tylko **podnieść** względem reguł, nigdy obniżyć (wyjątek: oznaczenie „spam”, które pośrednik widzi z powodem).

**Krok 5. Karta mailem na biuro@marzdom.pl** (zastępuje dzisiejszy mail, dane formularza zostają pod kartą):
- Temat: `[GORĄCY] Sprzedaż działki – Maruny – Jan, 601 234 567`. Pilność i intencja w temacie pozwalają sortować skrzynkę na telefonie.
- Przycisk `tel:` „Zadzwoń teraz”, przycisk „Odpisz SMS-em” (`sms:` z wypełnionym szkicem), link „Skontaktowałem się” (podpisany token → `GET /api/lead/[id]/kontakt?t=...` zapisuje `contacted_at` i pokazuje „Zapisano”).

**Krok 6. ASARI.** Lead z dopisanym źródłem, treścią wiadomości i streszczeniem karty. **Do sprawdzenia przez programistę:** dokumentacja w repo (`ASARI CRM API Documentation.md`) nie opisuje pola notatki w `customer/create`. Jeśli API ma pole opisu lub notatki, wpisujemy tam: `[Strona] {pilność} | {intencja} | {lokalizacja} | {treść do 1000 znaków} | karta: {link}`. Jeśli nie ma, zostaje mail z kartą i ID klienta ASARI zapisane w `leads`. Opcja do sprawdzenia: utworzenie zadania (Task) w ASARI przypisanego do pośrednika.

**Krok 7. Automatyczne potwierdzenie dla klienta: TAK, ale jako stały szablon** (nie generuje go AI). Wysyłamy tylko, gdy klient podał e-mail. Na ekranie „dziękujemy” pokazujemy to samo plus numer telefonu.

**Krok 8. Pomiar.** `recordContactEvent("formularz", ...)` zostaje. Liczby zgłoszeń, pilności i czasu reakcji liczymy z tabeli `leads`.

### 1.4 Treść karty (pola, które są naprawdę potrzebne pośrednikowi)

Kolejność pól na karcie jest celowa: najpierw to, co decyduje „dzwonię teraz czy później”.

1. **Pilność** (GORĄCY / CIEPŁY / ZIMNY / SPAM) i **1–3 powody**, np. „chce sprzedać”, „termin: do 3 mies.”, „pyta o konkretną ofertę”.
2. **Kim jest:** sprzedający / kupujący / najemca / wynajmujący / inwestor / inne (usługodawca, spam).
3. **Nieruchomość:** rodzaj (działka budowlana/rolna/inwestycyjna, dom, mieszkanie), **lokalizacja** (gmina, miejscowość, numer działki, jeśli podany), powierzchnia, jeśli podana.
4. **Oferta, której dotyczy:** tytuł, cena i link (tylko z bazy, gdy jest `listing_id`).
5. **Pieniądze i czas** (tylko gdy klient je podał): budżet lub oczekiwana cena, termin, finansowanie (gotówka / kredyt z decyzją / kredyt do załatwienia → sygnał dla bezpłatnej pomocy kredytowej).
6. **Czego brakuje i o co dopytać w rozmowie** (maks. 3 pytania), np. „czy działka ma księgę wieczystą i jednego właściciela?”, „czy jest dojazd do drogi publicznej?”.
7. **Szkic SMS-a** do 300 znaków (sekcja 1.6).
8. **Treść oryginalna** klienta bez zmian. Pośrednik zawsze widzi źródło, nie tylko streszczenie.

Celowo pomijamy na karcie: „scoring” w punktach, ocenę zamożności, profil psychologiczny i szacowanie wieku. Są bezużyteczne i ryzykowne z punktu widzenia RODO.

### 1.5 Reguły pilności (deterministyczne, w kodzie)

**GORĄCY** (oddzwonić w ciągu 1 godziny w godzinach pracy, poza nimi do 9:00 następnego dnia roboczego), gdy spełniony jest którykolwiek warunek:
- osoba chce **sprzedać** lub oddać w pośrednictwo (`cel=sprzedaz`, `szukasz=sprzedaz`, źródło `hero_lead` z celem sprzedaży, źródło `paszport` z intencją „chcę sprzedać”);
- źródło `barczewo_lead` (inwestor przy działce za 1,75 mln zł);
- pyta o **konkretną ofertę** i chce ją obejrzeć albo pyta o cenę lub negocjacje;
- termin „pilne”, „do 3 miesięcy”, „w tym miesiącu” albo konkretna data;
- gotówka lub kredyt z decyzją.

**CIEPŁY** (kontakt tego samego dnia roboczego):
- kupno bez terminu, ale z lokalizacją lub budżetem;
- wynajem lub zarządzanie najmem;
- „sprawdzam wartość działki” (paszport bez deklaracji sprzedaży);
- pytanie o kredyt lub dokumenty.

**ZIMNY** (kontakt do 2 dni roboczych, a w szkicu odpowiedzi zaproszenie do alertu ofert):
- ogólne pytanie bez lokalizacji, budżetu i terminu;
- lokalizacja poza obszarem działania biura (poza powiatem olsztyńskim i Olsztynem), chyba że chodzi o sprzedaż.

**SPAM**: oferty usług (SEO, zdjęcia, reklamy), linki w treści, treść niezwiązana z nieruchomościami. Oznaczamy, nie kasujemy, i karta trafia na koniec.

Zasada nadrzędna: **sprzedający zawsze ma pierwszeństwo przed kupującym**, bo to on daje nam towar.

### 1.6 Szkic SMS-a (wysyła człowiek, ze swojego telefonu)

Zasady dla AI i szablonu zapasowego: maks. 300 znaków, na „Pan/Pani” (jeśli płeć nie wynika z imienia, forma bezosobowa), podpis imieniem pośrednika i „Marzdom”, **jedna** propozycja dwóch terminów rozmowy, bez cen, bez obietnic („na pewno sprzedamy”), bez emotikonów.

Szablony zapasowe (gdy AI niedostępne):
- **Sprzedaż:** „Dzień dobry, tu Jerzy z biura Marzdom. Dziękuję za zgłoszenie działki w {miejscowość}. Czy mogę zadzwonić dziś o {godz.} albo jutro o {godz.}? Potrzebuję 10 minut, żeby powiedzieć, co wynika z planu gminy i ile można realnie uzyskać.” [ok. 240 znaków]
- **Kupno / oferta:** „Dzień dobry, tu Jerzy z Marzdom. Dziękuję za pytanie o {oferta}. Działka jest dostępna. Mogę zadzwonić dziś o {godz.} albo umówić oglądanie w {dzień}. Który termin pasuje?” *(„dostępna” wstawiamy tylko, gdy oferta jest aktywna w bazie.)*
- **Ogólne:** „Dzień dobry, tu Jerzy z biura Marzdom. Dziękuję za wiadomość. Zadzwonię dziś do {godz.}, a jeśli woli Pan/Pani inny termin, proszę odpisać.”

Godziny {godz.} wylicza kod: najbliższe dwa pełne sloty w godzinach pracy biura (do ustalenia przez właściciela, np. pn–pt 9–17).

### 1.7 Stały szablon potwierdzenia mailem (bez AI)

Temat: `Otrzymaliśmy Twoje zgłoszenie – Biuro Nieruchomości PRYZMAT (Marzdom)`

> Dzień dobry {imię},
> dziękujemy za wiadomość. Oddzwonimy najpóźniej w następnym dniu roboczym, zwykle szybciej.
> Jeśli sprawa jest pilna, zadzwoń: +48 503 397 360.
> Biuro Nieruchomości PRYZMAT · Marzdom · Barczewko 126B, 11-010 Barczewo · www.marzdom.pl
> Twoje dane przetwarzamy, żeby odpowiedzieć na zgłoszenie. Szczegóły: www.marzdom.pl/polityka-prywatnosci

Nie obiecujemy „w ciągu godziny”, dopóki nie zmierzymy, że to realne.

### 1.8 Później (nie w MVP)
- Telegram z przyciskami „Oddzwonię” i „Wyślij szkic” (po dodaniu kluczy w Vercelu).
- Prosty widok `/admin/leady` z polem „wynik” (spotkanie/umowa/brak).
- Przypomnienie: GORĄCY bez `contacted_at` po 2 godzinach → drugi mail lub Telegram.
- Odpowiedzi na Otodom i Facebook w tej samej karcie (wymaga integracji, nie teraz).

### 1.9 Wskaźniki B
- **30 dni [cel]:** 100% zgłoszeń w `leads` z kartą, 0 zgłoszeń bez śladu w ASARI lub mailu, mediana `contacted_at − created_at` dla GORĄCYCH < 2 h w godzinach pracy, odsetek kart z kliknięciem „Skontaktowałem się” > 80% (inaczej pomiar nie działa).
- **90 dni [cel]:** odsetek zgłoszeń zakończonych spotkaniem lub prezentacją (pole `outcome` albo ręcznie z ASARI), liczba umów pośrednictwa ze źródłem „Strona”, porównanie: ile zgłoszeń przyszło formularzem, a ile kliknięć `tel` i `whatsapp` w `contact_events`.

### 1.10 Ryzyka B
| Ryzyko | Ograniczenie |
|---|---|
| AI źle oceni i pilny lead czeka | Reguły w kodzie są podstawą, AI może tylko podnieść pilność, oryginalna treść jest zawsze na karcie |
| AI wymyśli fakt o ofercie w szkicu | Dane oferty tylko z bazy, szkic czyta i wysyła człowiek, zakaz cen w szkicu |
| Wyciek danych do dostawcy AI | Do AI nie trafia telefon ani e-mail, umowa powierzenia (DPA) z dostawcą, wpis w polityce |
| Awaria AI blokuje formularz | Limit 6 s i fallback na same reguły |
| Nikt nie klika „Skontaktowałem się” i pomiar jest martwy | Link w temacie i na górze karty, przegląd co tydzień przez prezesa |

---

## 2. Projekt A: „Paszport działki”

### 2.1 Cel biznesowy (po korekcie)
**Główny cel: pozyskać nowe umowy pośrednictwa od właścicieli działek w gminie Barczewo i gminach ościennych.** Paszport jest pretekstem do rozmowy i dowodem kompetencji („biuro od działek”). Nie jest celem samym w sobie.

Cel poboczny: lepsze opisy 9 obecnych ofert. Robimy to ręcznie, raz, bez budowy systemu.

Czego nie robimy: masowych darmowych raportów dla każdego, kto „tylko sprawdza”. OnGeo sprzedaje „Raport o terenie” z planem ogólnym i parametrami stref, a w abonamencie płaci się 29 zł za raport (źródło: [blog.ongeo.pl](https://blog.ongeo.pl/plany-roczne-raport-o-terenie), [blog.ongeo.pl](https://blog.ongeo.pl/plan-ogolny-gminy-w-raporcie-ongeo)). Na samych danych nie wygramy. Wygrywamy interpretacją lokalnego pośrednika i **orientacyjną ceną**, czyli tym, czego OnGeo nie da.

### 2.2 Dla kogo
| Odbiorca | Co dostaje | Decyzja |
|---|---|---|
| Właściciel działki (potencjalny sprzedający) | mini-wynik od razu, pełny paszport z ceną po rozmowie | **MVP** |
| Kupujący oglądający nasze oferty | sekcja „Co wiemy o tej działce” na stronie oferty | ręcznie dla 9 ofert, bez automatu |
| Inwestor, deweloper | jak kupujący, plus rozmowa | bez zmian (`/inwestycja-barczewo`) |
| Płatny audyt działki | odłożony | wrócić po 90 dniach, jeśli będą pytania |

### 2.3 Model „raport za rozmowę”
1. Właściciel wypełnia krótki formularz.
2. **Od razu** (automatycznie, bez AI) widzi **mini-wynik**: zarys działki na mapie, powierzchnię z ULDK, gminę i obręb, status planu ogólnego gminy z datą (z naszej ręcznie prowadzonej tabeli) oraz linki do geoportalu gminy i do wniosku o wypis/wyrys. Tekst: „Pełny paszport z oceną, co wolno na działce, i orientacyjną ceną przygotuje nasz pośrednik po krótkiej rozmowie (ok. 10 minut). Zadzwonimy w ciągu 1 dnia roboczego.”
3. Zgłoszenie idzie przez agenta B jako `source=paszport` (pilność z reguł: „chcę sprzedać” = GORĄCY, „sprawdzam wartość” = CIEPŁY, „chcę budować” lub „kupuję” = ZIMNY).
4. Pośrednik dzwoni, dopytuje (księga wieczysta, współwłaściciele, dojazd, plany) i dopiero wtedy kompletuje paszport. Do tego dostaje szkic od AI (z danymi ULDK i strefą planu, jeśli dostępne), uzupełnia go i wysyła mailem jako PDF lub link.
5. Paszport kończy się propozycją: bezpłatne spotkanie na działce i omówienie umowy pośrednictwa.

Dlaczego tak: (a) osoba, która nie chce sprzedawać, dostaje mini-wynik i nie zabiera czasu pośrednika (pełny paszport robimy tylko po rozmowie i tylko w naszym obszarze); (b) telefon jest uzasadniony, bo klient sam czeka na raport; (c) pośrednik sprawdza dane przed wysłaniem, co ogranicza ryzyko prawne.

### 2.4 Formularz „Sprawdź swoją działkę” (`/dzialki/sprawdz`)

Minimum tarcia: 4 pola obowiązkowe, reszta opcjonalna.

| Pole | Typ | Wymagane | Po co |
|---|---|---|---|
| Gmina | lista: Barczewo, Purda, Dywity, Jonkowo, Gietrzwałd, Stawiguda, Olsztyn, Jeziorany, inna | tak | zakres obsługi, TERYT do ULDK |
| Gdzie jest działka | tekst: „obręb/miejscowość i numer działki, np. Maruny 123/4” albo adres | tak | zapytanie do ULDK |
| Co planujesz | wybór: chcę sprzedać (do 12 mies.) / sprawdzam, ile jest warta / chcę budować / chcę ją kupić | tak | pilność i decyzja „robimy pełny paszport czy nie” |
| Telefon | tel | tak | rozmowa |
| Imię | tekst | nie (zalecane) | szkic SMS-a |
| E-mail | e-mail | nie | wysyłka PDF |
| Uwagi | tekst do 500 znaków | nie | np. „współwłasność z bratem” |
| Zgoda | checkbox | tak | informacja RODO + zgoda na kontakt telefoniczny |
| honeypot `website` | ukryte | — | jak w obecnych formularzach |

Nie pytamy o numer księgi wieczystej ani nazwisko w formularzu. To zbędne dane osobowe, o które pośrednik zapyta w rozmowie.

Opcja „wskaż na mapie” jest odłożona. ULDK obsługuje `GetParcelByXY`, ale mapa to dodatkowy front-end. W MVP wystarczy tekst. Jeśli ULDK nie znajdzie działki, i tak przyjmujemy zgłoszenie, bo lead jest ważniejszy niż mini-wynik.

### 2.5 Źródła danych w MVP (tylko to, co da się zrobić rzetelnie)

| Dane | Źródło | MVP | Uwagi |
|---|---|---|---|
| Granice, powierzchnia, TERYT, obręb | ULDK GUGiK (`GetParcelById`, wynik `geom_wkt,teryt,commune,region,parcel`) | **tak, automatycznie** | bez klucza, użycie komercyjne dozwolone, limit 10 000 zapytań/dobę z IP, wymagana atrybucja „Źródło: GUGiK, ULDK” (źródło: [uldk.gugik.gov.pl/opis.html](https://uldk.gugik.gov.pl/opis.html)). Wyszukiwanie po nazwie obrębu i numerze (`GetParcelByIdOrNr`) zweryfikować na żywo. |
| Status planu ogólnego gminy | ręczna tabela `lib/geo/plany-ogolne.ts` (gmina, status, uchwała, data wejścia w życie, link) | **tak, ręcznie** | Barczewo: obowiązuje od 27.05.2026. Pozostałe gminy uzupełnić z BIP przed startem. Przegląd raz w miesiącu. |
| Strefa planu ogólnego, MPZP i obszar uzupełnienia zabudowy dla działki | geoportal gminy, Krajowa Integracja MPZP (WMS) | **ręcznie przez pośrednika** w MVP | automatyczne odczytanie strefy to etap 2, po sprawdzeniu, czy gminy publikują dane w usłudze |
| Uzbrojenie | GESUT (WMS) / obserwacja na miejscu | **ręcznie, opis „orientacyjnie”** | nigdy jako pewnik |
| Odległości (centrum Olsztyna, Barczewo, szkoła, jezioro, DK16/S16) | odczyt z mapy przez pośrednika | ręcznie | automat (OSRM/ORS) w etapie 2 |
| Orientacyjna cena | **pośrednik**: nasze oferty i transakcje, ewentualnie RCN | **tylko człowiek** | AI nie podaje cen |

### 2.6 Treść pełnego paszportu (szablon, 1–2 strony A4)

Nagłówek: „Paszport działki {obręb} {nr} – gmina {gmina}”, data przygotowania, imię i telefon pośrednika.

1. **Podsumowanie w 3 zdaniach** (prosty język): co to za działka, co wynika z planu gminy, co realnie można z nią zrobić (sprzedać jako budowlaną, rolną, podzielić).
2. **Dane ewidencyjne:** identyfikator, powierzchnia (ewidencyjna, jeśli znana, i z geometrii ULDK), mapa z zarysem, źródło i data pobrania.
3. **Plan gminy:**
   - plan ogólny: status w gminie, strefa planistyczna działki i jej parametry (jeśli pośrednik ustalił), czy działka jest w obszarze uzupełnienia zabudowy;
   - MPZP: czy obowiązuje, symbol przeznaczenia, numer uchwały i link;
   - wniosek praktyczny, np. „Jeśli nie ma MPZP i działka nie leży w obszarze uzupełnienia zabudowy, uzyskanie WZ nie będzie możliwe. Kupujący zapłacą za nią jak za rolną.” Tylko w formie warunkowej.
4. **Dojazd i media (orientacyjnie):** droga publiczna lub służebność, prąd, woda, kanalizacja albo szambo, gaz. Każda pozycja ma status „potwierdzone / do sprawdzenia”.
5. **Ograniczenia do sprawdzenia:** las, wody, linie energetyczne, ochrona przyrody, sąsiedztwo uciążliwych obiektów. Wymieniamy tylko te, które pośrednik zauważył.
6. **Położenie:** odległości do Olsztyna, Barczewa, szkoły i jeziora (zaokrąglone, z adnotacją „orientacyjnie”).
7. **Orientacyjna cena** (wypełnia wyłącznie pośrednik): przedział w zł i krótkie uzasadnienie, np. „podobne działki w {obręb} oferowaliśmy w cenach…”. Tylko zakres, z dopiskiem „nie jest to operat szacunkowy”.
8. **Co podnosi wartość przy sprzedaży:** np. wypis/wyrys z MPZP, aktualna mapa, uregulowany dojazd, warunki przyłączenia prądu, ewentualny podział.
9. **Dokumenty potrzebne do sprzedaży (lista kontrolna):** numer księgi wieczystej, wypis z rejestru gruntów, wypis i wyrys z MPZP albo zaświadczenie z gminy, podstawa nabycia (akt, postanowienie spadkowe), dokumenty współwłaścicieli. Biuro pomaga je skompletować (usługa „dokumenty” z `SERVICES`).
10. **Następny krok:** „Proponuję spotkanie na działce w {dzień}. Omówimy strategię sprzedaży i warunki współpracy.”
11. **Zastrzeżenie** (stały tekst, sekcja 2.9) i lista źródeł z datami.

Ton: zwykły język, bez żargonu. Jeśli trzeba użyć skrótu (MPZP, WZ), wyjaśniamy go w nawiasie przy pierwszym użyciu.

### 2.7 Przepływ danych (MVP)

```
/dzialki/sprawdz (formularz)
  → POST /api/dzialka
      1. walidacja (zod) + honeypot
      2. ULDK lookup (limit czasu 5 s, błąd nie blokuje)
      3. zapis do leads (source=paszport, payload: gmina, opis lokalizacji, intencja, wynik ULDK)
      4. reguły pilności (B) [+ AI: szkic paszportu i SMS-a, jeśli jest klucz]
      5. lead w ASARI (źródło „Strona – paszport działki”, notatka z opisem działki)
      6. mail z kartą na biuro@marzdom.pl (karta B + sekcja „Paszport – szkic” + link do geoportalu gminy)
      7. contact_events: type="formularz", source="paszport"
  ← odpowiedź: mini-wynik (zarys, powierzchnia, status planu ogólnego, linki)
```

Pośrednik: dzwoni → uzupełnia szkic (w MVP w Google Docs albo Wordzie, PDF wysyła z własnej poczty) → wpisuje w ASARI wynik rozmowy.

**Follow-up** (w MVP ręczny, z przypomnieniem w karcie):
- dzień 0: telefon (GORĄCY w ciągu 1 h);
- dzień 1–2: paszport mailem i propozycja spotkania;
- dzień 7: telefon „czy ma Pan/Pani pytania do paszportu?”;
- dzień 30: SMS, jeśli właściciel „sprawdzał wartość”;
- dzień 90: krótka wiadomość ze zmianą na rynku lub w planie gminy.

Automatyczne przypomnienia (cron) dopiero w etapie 2.

Zmiany w kodzie: `app/dzialki/sprawdz/page.tsx`, `app/api/dzialka/route.ts`, `lib/geo/uldk.ts`, `lib/geo/plany-ogolne.ts`, wspólne moduły z B (`lib/leads/*`), CTA „Sprawdź swoją działkę” na `/dzialki`, na stronie głównej i w FAQ działek. Kolumna `parcel_report jsonb` w `listings` jest odłożona.

### 2.8 Paszporty dla 9 obecnych ofert (zadanie dla biura, nie dla programisty)
Pośrednik z pomocą AI (np. w Claude.ai) przygotowuje dla każdej oferty sekcję „Co wiemy o tej działce” według punktów 2–6 szablonu, bez ceny, bo ta jest w ofercie. Wkleja ją do opisu w ASARI, skąd trafi na stronę przez synchronizację. Szacowany koszt to 30–45 min na ofertę **[szacunek]**. Kod nie jest potrzebny.

### 2.9 Ryzyko prawne i stałe zastrzeżenie
Zasady:
- Nigdy nie piszemy „można budować” ani „działka budowlana”, jeśli nie wynika to wprost z MPZP. Używamy formy „według {dokument} teren oznaczono jako {symbol}”.
- Każda informacja ma źródło i datę. Pole niepotwierdzone oznaczamy „do sprawdzenia”.
- Paszport przygotowujemy w ramach czynności pośrednictwa, nie jako płatną opinię. Do sprawdzenia przez właściciela: czy polisa OC pośrednika obejmuje informacje przekazywane klientom przed podpisaniem umowy.
- Cena jest zawsze przedziałem z dopiskiem „orientacyjnie, nie jest to operat szacunkowy”.

Tekst zastrzeżenia (stopka paszportu i mini-wyniku):
> Paszport ma charakter informacyjny. Przygotowaliśmy go na podstawie publicznych rejestrów (GUGiK, gmina) według stanu z dnia {data} oraz oględzin i wiedzy pośrednika. Nie jest wypisem ani wyrysem z planu, decyzją administracyjną, opinią prawną ani operatem szacunkowym. Wiążące informacje wydaje urząd gminy i sąd wieczystoksięgowy. Przed decyzją o zakupie, sprzedaży lub budowie sprawdź je w urzędzie.

### 2.10 Co odłożyć lub wyciąć
- **Wyciąć z MVP:** automatyczne PDF, panel administracyjny, mapę „kliknij działkę”, automatyczne odczytywanie MPZP i stref planu, GESUT, automatyczne odległości, paszport generowany automatycznie dla każdej oferty, raport wysyłany bez udziału człowieka.
- **Odłożyć na 90+ dni:** płatny audyt (300–800 zł, zaliczany na poczet prowizji). Wracamy do tematu, jeśli pojawią się pytania od osób, które nie chcą umowy pośrednictwa, na przykład od kupujących spoza naszych ofert.
- **Nie robić wcale:** „automatycznej wyceny AI” na stronie. Zła liczba zrazi sprzedającego albo da mu nierealne oczekiwania.

### 2.11 Dystrybucja (bez niej projekt nie ma sensu)
- Post w lokalnych grupach FB (Barczewo, Purda, Dywity): „Plan ogólny gminy Barczewo obowiązuje od 27 maja 2026. Sprawdź, co to znaczy dla Twojej działki.”
- Wpis w profilu Google Business, gdy zostanie przejęty.
- Ulotka lub list do właścicieli niezabudowanych działek przy naszych ofertach (sąsiedzi często też chcą sprzedać). Koszt druku zatwierdza właściciel.
- Artykuł w poradniku o planie ogólnym Barczewa (seo-agent albo ręcznie) z CTA do formularza.

### 2.12 Wskaźniki A
- **30 dni od startu [cel]:** ≥ 8 zgłoszeń paszportu, ≥ 5 rozmów, ≥ 3 wysłane paszporty, ≥ 1 spotkanie na działce. Mediana czasu do telefonu (z `leads.contacted_at`) poniżej 4 h.
- **90 dni [cel]:** ≥ 25 zgłoszeń, ≥ 2 nowe umowy pośrednictwa ze źródłem „paszport” (wpis w ASARI), ≥ 1 nowa oferta działki opublikowana na stronie. Koszt czasu: średnio poniżej 60 min pośrednika na wysłany paszport (notowane ręcznie).
- **Decyzja po 90 dniach:** jeśli będzie mniej niż 1 umowa, zmieniamy dystrybucję albo zamykamy projekt. Nie rozbudowujemy automatu.

### 2.13 Ryzyka A
| Ryzyko | Ograniczenie |
|---|---|
| Brak zgłoszeń (mały ruch) | dystrybucja z sekcji 2.11, CTA na `/dzialki` i w FAQ |
| Darmowa praca dla osób, które nie sprzedają | mini-wynik automatycznie, pełny paszport tylko po rozmowie i dla intencji „sprzedaż” lub „wartość” w naszym obszarze |
| Błędna informacja o przeznaczeniu i roszczenie | zasady z 2.9, weryfikacja przez pośrednika, zastrzeżenie, sprawdzenie OC |
| Nieaktualny status planów ogólnych | ręczna tabela z datą przeglądu, przegląd raz w miesiącu |
| ULDK niedostępne | formularz działa bez mini-wyniku („prześlemy wynik po rozmowie”) |
| Właściciel oczekuje zbyt wysokiej ceny | przedział cen tylko od pośrednika, z uzasadnieniem z rynku |

---

## 3. Wspólne: RODO i polityka prywatności

Obecna polityka (`app/polityka-prywatnosci/page.tsx`) nie wymienia odbiorców danych ani narzędzi. Do dopisania (treść do akceptacji przez właściciela, najlepiej po konsultacji prawnika):

1. **Zakres danych:** dopisać dane o nieruchomości podane w formularzu (lokalizacja, numer działki, plany wobec nieruchomości).
2. **Podstawa:** odpowiedź na zgłoszenie i przygotowanie informacji o działce na żądanie (art. 6 ust. 1 lit. b RODO). Porządkowanie zgłoszeń i ustalanie kolejności kontaktu to prawnie uzasadniony interes administratora (art. 6 ust. 1 lit. f), czyli sprawna obsługa zapytań.
3. **Odbiorcy (podmioty przetwarzające):** dostawca CRM (ASARI), hosting (Vercel), baza danych (Neon), dostawca poczty, dostawca narzędzia AI (Anthropic), jeśli włączone.
4. **Przekazywanie poza EOG:** jeśli dostawca AI lub hosting przetwarza dane w USA, to na podstawie standardowych klauzul umownych lub decyzji o adekwatności (EU–US Data Privacy Framework). Do sprawdzenia: DPA Anthropic i Vercel oraz region Neon. Alternatywa: model Claude przez dostawcę z regionem UE.
5. **Narzędzie AI:** „Treść zgłoszenia (bez numeru telefonu i adresu e-mail) może być wstępnie uporządkowana przez narzędzie AI, żeby pośrednik szybciej się z Tobą skontaktował. Każdą decyzję o kontakcie i każdą odpowiedź przygotowuje i wysyła człowiek. Nie podejmujemy wobec Ciebie decyzji opartych wyłącznie na zautomatyzowanym przetwarzaniu.”
6. **Okres przechowywania:** bez zmian (3 lata od ostatniego kontaktu), a kolumna `delete_after` i miesięczne czyszczenie wdrażają tę zasadę w praktyce.
7. **Prawo sprzeciwu** wobec przetwarzania na podstawie art. 6 ust. 1 lit. f.

Pod przyciskiem w formularzach krótka klauzula: „Wysyłając formularz, zgadzasz się na kontakt telefoniczny w sprawie zgłoszenia. Zasady przetwarzania danych: polityka prywatności.”

---

## 4. Plan wdrożenia

| Etap | Zakres | Nakład [szacunek] | Warunek startu |
|---|---|---|---|
| 1 | B-MVP bez AI: `lib/leads/*`, tabela `leads`, reguły, karta mailem, „Skontaktowałem się”, ASARI z treścią, potwierdzenie dla klienta, poprawka escapowania w `kontakt-barczewo`, polityka prywatności | 2–3 dni | działające SMTP w Vercelu (sprawdzić) |
| 2 | A-MVP: `/dzialki/sprawdz`, ULDK, tabela planów ogólnych, mini-wynik, karta „paszport”, szablon paszportu (dokument) | 4–5 dni | tabela planów ogólnych uzupełniona z BIP |
| 3 | AI: Haiku do karty i szkicu SMS-a, szkic paszportu | 1–2 dni | `ANTHROPIC_API_KEY` w Vercelu + DPA |
| 4 | Etap 2 (po 30 dniach danych): Telegram z przyciskami, przypomnienia cron, automatyczny odczyt strefy planu, PDF | według wyników | wskaźniki z 2.12 |

Równolegle (biuro): paszporty dla 9 ofert, przejęcie Google Business, dystrybucja z 2.11.

---

## 5. Czego NIE robić
- Nie wysyłać niczego do klienta automatycznie poza stałym potwierdzeniem przyjęcia.
- Nie pokazywać automatycznej wyceny AI ani „szansy na zabudowę w %”.
- Nie budować panelu, PDF-ów i map przed pierwszą umową z paszportu.
- Nie robić pełnych paszportów dla każdego zgłoszenia ani spoza obszaru działania.
- Nie wysyłać telefonów i e-maili klientów do modelu AI.
- Nie obiecywać na stronie „oddzwonimy w 15 minut”, dopóki pomiar tego nie potwierdzi.
- Nie mierzyć sukcesu liczbą raportów. Liczą się rozmowy, spotkania i umowy pośrednictwa.

---

## 6. Decyzje do podjęcia przez właściciela
1. Kto odbiera karty i dzwoni (jeden pośrednik czy rotacja) oraz jakie są godziny pracy do wyliczania terminów w szkicu SMS-a?
2. Czyje imię i numer podpisują SMS-y i paszporty (np. Jerzy Sawczuk, +48 607 677 034, czy numer biura)?
3. Obszar pełnego paszportu: które gminy obsługujemy (proponuję: Barczewo, Purda, Dywity, Jonkowo, Gietrzwałd, Stawiguda, Olsztyn i Jeziorany)?
4. Czy podajemy w paszporcie przedział cenowy (zalecam tak, to główny magnes), czy tylko na spotkaniu?
5. Potwierdzenie u ubezpieczyciela, że OC obejmuje informacje z paszportu.
6. Zgoda na wysyłanie treści zgłoszeń (bez danych kontaktowych) do Anthropic i dodanie `ANTHROPIC_API_KEY` w Vercelu. Albo decyzja: na razie same reguły.
7. Budżet na dystrybucję (druk ulotek lub listów, ewentualnie promowany post FB) i kto publikuje w grupach lokalnych.
8. Czy wpisujemy do ASARI wynik każdego leada (spotkanie/umowa/brak)? Bez tego wskaźniki 90-dniowe są niemożliwe.

---

## Źródła
- e-mapa.net, plan ogólny gminy Barczewo: https://e-mapa.net/plan_ogolny/281401-barczewo
- e-mapa.net, lista planów ogólnych: https://e-mapa.net/plan_ogolny/
- BIP Barczewo, uzasadnienie planu ogólnego: https://bip.barczewo.pl/download/attachment/4925/iii_uzasadnienie_pog_barczewo.pdf
- ULDK GUGiK, opis usługi: https://uldk.gugik.gov.pl/opis.html
- OnGeo, obszary uzupełnienia zabudowy: https://www.blog.ongeo.pl/jak-wyznaczyc-obszary-uzupelnienia-zabudowy
- OnGeo, plan ogólny w raporcie i cennik planów rocznych: https://blog.ongeo.pl/plan-ogolny-gminy-w-raporcie-ongeo, https://blog.ongeo.pl/plany-roczne-raport-o-terenie
- Murator, termin planów ogólnych i WZ: https://muratordom.pl/prawo/formalnosci-budowlane/tylko-co-trzecia-gmina-ma-plan-ogolny-pozostale-nie-moga-wydawac-nowych-wuzetek-ani-przyjmowac-planow-miejscowych-aa-Fk4g-GFrs-TUQQ.html
