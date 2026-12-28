# Przegląd korzyści nowych funkcji marzdom.pl

Data: 2026-12-28. Gałąź `naprawy-i-dzialki` (commity 470443d, c329076, 52ff577).
Perspektywy: właściciel biura, pośrednik od działek, specjalista od konwersji/UX.
Tryb: tylko analiza kodu i odczyt strony produkcyjnej (GET). Nie wysyłano formularzy, nie wywoływano API aplikacji ani rejestrów (ULDK/WMS).

Potwierdzone fakty o firmie: założona 2015, „ponad 100 klientów”, 10 rekomendacji na FB, 1 opinia Google 5/5. Pozostałe liczby to **[szacunek]** albo dane z kodu.

Stan produkcji w dniu przeglądu (odczyt www.marzdom.pl):
- pasek „Zadzwoń / WhatsApp” i honeypot `website` są już w HTML produkcji;
- `/dzialki/sprawdz` zwraca 404, a CTA „Sprawdź moją działkę” na `/dzialki` prowadzi dziś do `/kontakt?cel=sprzedaz&temat=dzialka`, więc CTA i strona muszą wejść na produkcję razem;
- `/inwestycja-barczewo` zwraca 404.

---

## 0. Werdykty w skrócie

| Funkcja | Werdykt | Jednym zdaniem |
|---|---|---|
| Karta zgłoszenia (reguły pilności, mail z kartą, zapis w `leads`) | **Realna korzyść** | Najtańsza „rura” w całym projekcie: zgłoszenie trudniej zgubić, a sprzedający są na górze skrzynki. Ma jednak jeden twardy punkt awarii (sekret) i nikt nie dostaje powiadomienia na telefon. |
| Szkic SMS | **Realna, ale mała korzyść** | Oszczędza minutę i daje gotowy tekst, gdy pośrednik nie może zadzwonić. Przy GORĄCYCH proponuje termin za 2–3 h, a to opóźnia kontakt. |
| Link „Skontaktowałem się” | **Wątpliwa (dziś)** | Pomiar jest dobrze zrobiony technicznie (POST, odporny na skanery poczty), ale wyników nikt nie widzi: nie ma raportu ani przypomnienia. Bez tego ludzie przestaną klikać. |
| Paszport działki (`/dzialki/sprawdz`) | **Realna korzyść, pod warunkami** | Dobry pretekst do rozmowy z właścicielem po wejściu planu ogólnego Barczewa. Bez dystrybucji poza stronę da mało zgłoszeń, a długie czekanie na rejestry i możliwy błąd „nie ta działka” trzeba poprawić przed startem. |
| Pasek Zadzwoń/WhatsApp na telefonie | **Realna korzyść** | Usuwa największą barierę na komórce (numer był ukryty). Ryzyko: WhatsApp i telefony po godzinach omijają kartę i nikt ich nie liczy jako leadów. |
| Pomiar kliknięć (`ContactTracker`, `/api/zdarzenie`) | **Wątpliwa (dziś)** | Dane zbierane, ale bez raportu. Liczy kliknięcia, nie rozmowy. Endpoint jest otwarty i łatwo go zaśmiecić. |
| Honeypot i pułapka czasowa | **Realna korzyść, z jedną wadą** | Tani filtr botów. Odrzucone zgłoszenia znikają bez śladu, więc pomyłek (prawdziwy klient uznany za bota) nie da się wykryć. |

Żadnej z funkcji nie oceniam jako szkodliwej. Dwie rzeczy mogą jednak realnie zgubić leady, jeśli się ich nie sprawdzi: sekret do podpisu linków (sekcja 1.3, R1) i klasyfikacja „SPAM” dla wiadomości z linkiem (R4).

---

## 1. Karta zgłoszenia / „agent” oceny zgłoszeń

Pliki: `app/api/kontakt/route.ts`, `lib/leads/{rules,sms,emails,token,store,asari,mailer}.ts`, `app/api/lead/[id]/kontakt/route.ts`.

### 1.1 Co działa dobrze (perspektywa właściciela)
- **Kolejność ważności jest właściwa.** Zapis w bazie (`insertLead`) nigdy nie rzuca błędu. Mail i ASARI idą równolegle. Jeśli nie wyszło ani jedno, ani drugie, klient dostaje komunikat „Zadzwoń: +48 503 397 360” zamiast fałszywego „wysłano” (`route.ts:152-157`). To naprawia problem z diagnozy w STRATEGII (pkt 5).
- **Zasada „sprzedający przed kupującym” jest w kodzie.** `cel/szukasz=sprzedaz` zawsze daje GORĄCY, a reguła spamu nie dotyka sprzedających (`rules.ts:115`).
- **Temat maila nadaje się do sortowania na telefonie:** `[GORĄCY] Sprzedający – działka – Jan, 601…`. Pośrednik widzi priorytet bez otwierania maila.
- **Karta jest zwięzła:** pilność, termin reakcji, do 3 powodów, 3 pytania do rozmowy, przyciski `tel:`, `sms:`, oryginalna treść pod spodem. Nie ma „scoringu” ani profilowania, co jest dobre także ze względu na RODO.
- **Bez AI.** Reguły są deterministyczne, tanie i przewidywalne. Na tym etapie to właściwy wybór.
- **Spam nie jest kasowany.** Mail dociera z szarą etykietą, a do ASARI i do potwierdzenia dla klienta nie trafia.
- **Link „Skontaktowałem się”:** GET pokazuje tylko przycisk, zapis robi POST. Dzięki temu skanery linków w Outlooku i Gmailu nie „klikają” za pośrednika. Liczy się pierwsze kliknięcie.

### 1.2 Słabe miejsca, które kosztują leady albo czas

**(a) Nikt nie dostaje powiadomienia „teraz”.** Termin dla GORĄCEGO to „oddzwoń w ciągu 1 godziny”, ale karta idzie tylko mailem na `biuro@marzdom.pl` (lub `SMTP_TO`). Telegram służy tylko do alarmu, gdy mail nie wyszedł. Jeśli nikt nie ma tej skrzynki z powiadomieniami w telefonie, karta niczego nie przyspiesza, a jedynie ładniej wygląda. Telegram jest już skonfigurowany w projekcie (`pr-notify`, `webhook`), więc wysłanie GORĄCYCH i CIEPŁYCH kart na Telegram to mały koszt i największy wpływ na czas reakcji.

**(b) Błędna pilność w górę (fałszywie GORĄCY).** W `RE.urgent` wzorzec daty `\b\d{1,2}[./]\d{1,2}…` łapie też:
- numery działek: „dz. 12/3”, „Maruny 45/2”;
- liczby dziesiętne: „48.5 m2”, „3.5 tys.”;
- grzecznościowe „szybk…” („proszę o szybki kontakt”).

Skutek: jeśli większość kart będzie GORĄCA, etykieta straci znaczenie. To mniej groźne niż odwrotna pomyłka, ale osłabia całą ideę.

**(c) Błędna pilność w dół (sprzedający uznany za kupującego lub „inne”).**
- `detectIntent` najpierw patrzy na pola wyboru. Klient, który wybrał „kupno” i napisał „chcę sprzedać mieszkanie i kupić dom”, dostaje etykietę *Kupujący*. To w praktyce częsty przypadek (sprzedaż jednej nieruchomości, żeby kupić drugą), a taki klient jest wart dwie prowizje.
- `sellWords` nie łapie form „do sprzedania”, „sprzedaj…”, „wycena”, „wycenić”, „ile jest warte”, „oddać w pośrednictwo” (łapie tylko „oddam w pośredn”). Wiadomość „ile może być warte moje mieszkanie?” z polem „inne” dostaje ZIMNY.

**(d) Fałszywy spam (najgroźniejsze dla przychodu).** Gdy intencja nie jest sprzedażą:
- każdy link w treści bez `ofertaId` oznacza SPAM, np. kupujący wkleja link do ogłoszenia z Otodom albo mapy Google;
- słowo „pożyczk…” oznacza SPAM, a klienci pytają o pożyczkę lub kredyt na wkład własny; „reklam…” łapie też „reklamacja”.

Skutek dla SPAM: brak leada w ASARI, brak potwierdzenia dla klienta, a mail ma etykietę „prawdopodobnie spam — sprawdź i zignoruj”. Realny klient może zostać zignorowany.

**(e) ASARI dalej dostaje tylko imię, telefon i e-mail** (`asari.ts`, TODO). Spec (§1.1) zakładał „lead w ASARI z pełną treścią”. Jeśli mail z kartą nie dotrze albo zginie w skrzynce, w CRM zostaje „pusty” kontakt bez informacji, czego dotyczył.

**(f) Szkic SMS przy GORĄCYCH opóźnia kontakt.** `nextCallSlots` proponuje najbliższą pełną godzinę plus jedną. Zgłoszenie o 10:05 dostaje propozycję „dziś o 12:00 albo o 14:00”. To kłóci się z terminem „w ciągu 1 godziny”. Dla GORĄCYCH karta powinna mówić „zadzwoń teraz; SMS tylko gdy nie odbiera” i proponować „za 15–30 minut”.
Drobne: szablon sprzedaży mówi „co wynika z planu gminy” także przy mieszkaniu, a podpis „biuro Marzdom” jest bezosobowy, choć spec zaleca imię pośrednika.

**(g) Pomiar bez odbiorcy.** `contacted_at`, `outcome` i `delete_after` są w tabeli, ale nie ma widoku, raportu, przypomnienia „GORĄCY bez kontaktu po 2 h” ani mechanizmu wpisywania wyniku. Spec (§1.10) sam wskazuje ryzyko „nikt nie klika i pomiar jest martwy”. Bez cotygodniowego raportu to ryzyko jest prawie pewne **[szacunek]**.

**(h) Najcenniejszy formularz jest poza systemem.** `app/api/kontakt-barczewo/route.ts` (inwestor, działka wielorodzinna) nie zapisuje do `leads`, nie ma karty, honeypota, limitu ani linku „Skontaktowałem się”. Wymaga też e-maila, którego reszta formularzy nie wymaga. Reguła `barczewo_lead` w `rules.ts:127` jest dziś martwa. Strona `/inwestycja-barczewo` daje 404, więc to problem na później, ale trzeba go rozwiązać przed ponownym włączeniem landingu.

### 1.3 Ryzyka techniczne utraty leada
- **R1, sekret do podpisu linków: KRYTYCZNE, do sprawdzenia w Vercelu.** `signLeadId` i `hashIp` rzucają błąd, gdy brak `LEAD_LINK_SECRET` i `CRON_SECRET` (`token.ts:4-7`). Dzieje się to *przed* zapisem w bazie i wysłaniem maila (`route.ts:72,92`). Bez sekretu **każde** zgłoszenie kończy się błędem 500. Klient widzi „Zadzwoń do nas”, a biuro nie dostaje nic: ani maila, ani wpisu w bazie, ani ASARI. `CRON_SECRET` prawdopodobnie jest ustawiony (cron `/api/sync`), ale trzeba to potwierdzić dla środowisk Production i Preview. Poprawka w kodzie: brak sekretu nie może blokować maila (karta bez linku albo z linkiem niepodpisanym i zapisem ostrzeżenia).
- **R2: brak SMTP oznacza „sukces” bez maila.** Gdy `transport` jest `null`, klient widzi sukces, a zgłoszenie trafia tylko do bazy (której nikt nie czyta) i ewentualnie do ASARI. Na produkcji trzeba potwierdzić SMTP. Warto dodać alarm Telegram także w tej gałęzi.
- **R3: honeypot i pułapka czasowa odrzucają po cichu** (szczegóły w sekcji 3.3).
- **R4: fałszywy spam**, opisany w 1.2(d).
- **R5: limit 5 zgłoszeń na IP na godzinę.** Liczy także zgłoszenia oznaczone jako spam. Przy wspólnym IP (sieć komórkowa za NAT-em operatora, biuro klienta) w praktyce nie powinien przeszkadzać **[szacunek]**. Komunikat 429 zawiera numer telefonu, ale `ContactPageForm` go nie pokazuje (pokazuje ogólne „Zadzwoń do nas bezpośrednio.” bez numeru).

### 1.4 Ryzyka prawne (karta)
- **Niespójne okresy przechowywania danych:** `/rodo` mówi „dane z formularzy do 12 miesięcy”, `/polityka-prywatnosci` mówi „maks. 3 lata”, a baza ma `delete_after = +3 lata`, przy czym nic tych danych nie usuwa. Formularze linkują do `/rodo`, a mail potwierdzający do `/polityka-prywatnosci`. Trzeba wybrać jeden okres, jeden dokument i dodać comiesięczne czyszczenie.
- **Odbiorcy danych** są opisani ogólnie („CRM, hosting”). Spec (§3) zalecał wymienienie ASARI, Vercel, Neon i dostawcy poczty oraz informację o porządkowaniu zgłoszeń (art. 6 ust. 1 lit. f) i prawie sprzeciwu. W `/rodo` tego brak.
- **Hero (główny formularz sprzedającego) nie ma żadnej klauzuli informacyjnej** pod przyciskiem. Formularze `Contact` i `ContactPageForm` ją mają.
- **Mail potwierdzający idzie na dowolny adres** podany w formularzu. Treść jest stała, a limit IP i honeypot ograniczają nadużycia. Ryzyko jest niskie, ale warto mieć je na uwadze przy reputacji domeny nadawcy (SPF/DKIM do sprawdzenia).

---

## 2. Paszport działki

Pliki: `app/dzialki/sprawdz/page.tsx`, `components/forms/ParcelCheckForm.tsx`, `app/api/dzialka/route.ts`, `lib/geo/{uldk,mpzp,plany-ogolne,paszport}.ts`, CTA w `app/dzialki/page.tsx` i `components/sections/Services.tsx`.

### 2.1 Dlaczego to ma sens biznesowy
- Hak jest prawdziwy i lokalny: plan ogólny Barczewa obowiązuje od 27.05.2026 (źródło w kodzie i specyfikacji: e-mapa.net). Właściciel działki ma realne pytanie „co teraz z moją działką?”, a biuro ma uzasadnienie telefonu.
- **Model „wynik za kontakt”** (telefon i zgoda są wymagane przed pokazaniem mini-wyniku) zamienia ciekawość w lead. Pytanie „Co planujesz?” od razu daje pilność: sprzedaż = GORĄCY, wartość = CIEPŁY, budowa i kupno = ZIMNY.
- **Ostrożność prawna jest dobra:** mini-wynik nigdy nie pisze „można budować”. Są źródła, data stanu, zastrzeżenie „nie jest wypisem ani wyrysem… ani operatem szacunkowym”, atrybucja GUGiK, a plany ogólne innych gmin opisano uczciwie („figuruje… potwierdzimy w BIP”).
- Gdy rejestr nie znajdzie działki, zgłoszenie i tak przechodzi z komunikatem „Nic straconego — zgłoszenie mamy”.
- Karta dla biura zawiera szkic paszportu i listę „do ustalenia”, w tym plan follow-upu (dzień 1–2, 7, 30, 90).

Konkurencja (OnGeo, raport ok. 29 zł według specyfikacji) daje same dane. Przewaga biura to interpretacja lokalnego pośrednika i orientacyjna cena. Kod dobrze to oddaje: cenę podaje tylko człowiek.

### 2.2 Problemy do poprawienia przed startem

**(a) Czas oczekiwania i ryzyko porzucenia.** Rejestry są odpytywane *przed* zapisem leada i wysłaniem maila, sekwencyjnie:
- do 3 zapytań o obręb (`findRegionId`, każde z limitem 8 s);
- zapytanie o działkę (8 s);
- zapytanie MPZP (5 s);
- potem ASARI (5 s) i SMTP.

W najgorszym razie to ok. 40 s z napisem „Sprawdzamy w rejestrach…”. Spec zakładał limit 5 s. Użytkownik na telefonie może zamknąć stronę albo wysłać formularz drugi raz (duplikat, a przy kilku próbach limit 5/h). Komentarz „awaria ULDK nigdy nie blokuje leada” jest prawdziwy dla błędów, ale nie dla powolnych odpowiedzi.
Poprawka: łączny budżet ok. 6 s na rejestry (równolegle, gdzie się da), a zapis do bazy i mail z kartą niezależnie od wyniku. Ewentualnie mail od razu, a szkic paszportu w drugim mailu.

**(b) Ryzyko „nie ta działka”.** Wpis typu „Barczewo 321/2” szuka obrębu „Barczewo”. Miasto ma obręby numerowane („Barczewo 3”, przykład w komentarzu `uldk.ts:40`), więc wynik może wskazać działkę o tym samym numerze w innym obrębie. Wtedy mini-wynik pewnym tonem pokaże cudzy zarys i powierzchnię. Nie sprawdzałem tego na żywo (zakaz wywołań), więc to ryzyko do przetestowania na preview. Poprawka: przy wyniku nagłówek „Czy to Twoja działka? nr X, obręb Y” i link do geoportalu; przy niejednoznacznym obrębie wynik „ambiguous” zamiast zgadywania.

**(c) MPZP sprawdzany w środku prostokąta otaczającego działkę, nie w działce.** Dla działek w kształcie litery L albo długich i ukośnych ten punkt może leżeć poza działką. Wtedy wynik to „plan jest” albo „planu nie ma” dla sąsiedniego gruntu. Działka może też leżeć w planie tylko częściowo. Tekst dla klienta mówi „działka leży w obszarze planu miejscowego”. Poprawka minimum: zmienić tekst na „środek działki leży…” albo „w miejscu działki figuruje plan…”, a punkt brać z wnętrza poligonu.

**(d) Tabela planów ogólnych:** Purda i Stawiguda mają status „do sprawdzenia”, a Dywity, Jonkowo, Gietrzwałd i Olsztyn bez uchwały i daty. Spec stawiał warunek startu „tabela uzupełniona z BIP”. To praca biura na ok. 1–2 h **[szacunek]**, a od niej zależy wiarygodność narzędzia poza Barczewem.

**(e) Niespójna obietnica czasu.** Ekran sukcesu mówi „Zadzwonimy w ciągu 1 dnia roboczego”, a karta GORĄCEGO wymaga „w ciągu 1 godziny”. Niedoobiecywanie jest bezpieczne, ale dla „chcę sprzedać” lepiej napisać „zwykle oddzwaniamy tego samego dnia”, gdy pomiar to potwierdzi.

**(f) CTA w `Services.tsx`.** Cała karta „Działki i grunty” („Sprzedajemy działki budowlane…”) prowadzi do `/dzialki/sprawdz`, czyli do narzędzia dla właściciela. Kupujący, który chce zobaczyć działki na sprzedaż, trafi na formularz sprawdzania. Poprawka: karta prowadzi do `/dzialki`, a CTA „Sprawdź swoją działkę →” to osobny link.

**(g) Opcje „Chcę na niej budować” i „Chcę ją kupić”** przyciągają osoby, które nie dadzą biuru oferty. Pilność ZIMNY to dobrze ogranicza. Opcja „kupno” daje jednak pretekst do kontaktu z kupującym działkę spoza oferty biura, a to też szansa (pośrednictwo kupującego, pomoc kredytowa). Zostawić, ale nie robić dla nich pełnego paszportu (zgodnie ze specyfikacją).

**(h) Dystrybucja.** Spec (§0 pkt 6 i §2.11) mówi wprost, że bez niej formularz dostanie mało zgłoszeń, i to się nie zmieniło. Kod nie rozwiąże tego zadania. Najtańsze kanały: lokalne grupy FB, Google Business (po przejęciu), list lub ulotka do sąsiadów działek z oferty, artykuł w poradniku o planie ogólnym Barczewa.

### 2.3 Ryzyka prawne (paszport)
- **Zgoda ma zbyt wąski zakres na planowany follow-up.** Checkbox mówi „Zgadzam się na kontakt telefoniczny w sprawie mojej działki”. Plan follow-upu w karcie obejmuje SMS w dniu 30 i „wiadomość o zmianach” w dniu 90. Wiadomości, które nie są odpowiedzią na zgłoszenie, to marketing bezpośredni. Prawo komunikacji elektronicznej wymaga na nie zgody dla danego kanału (telefon, SMS, e-mail). Poprawka: rozszerzyć zgodę na „telefon i SMS w sprawie zgłoszenia” i dodać osobny, nieobowiązkowy checkbox „informacje o zmianach planu i rynku (SMS/e-mail)”. Treść do akceptacji prawnika.
- **Orientacyjna cena** od pośrednika jest dopuszczalna jako opinia w ramach pośrednictwa, pod warunkiem zastrzeżenia „nie jest to operat szacunkowy”, które już jest w kodzie i specyfikacji. Do potwierdzenia przez właściciela: czy OC pośrednika obejmuje informacje z paszportu (spec, decyzja 5).
- **„Bezpłatnie i bez zobowiązań”** musi być prawdą w praktyce, bez naciskania na podpisanie umowy jako warunku wydania paszportu. W przeciwnym razie grozi zarzut wprowadzenia w błąd.
- Odpowiedzialność za błędny mini-wynik ogranicza dobre zastrzeżenie. Ryzyka z 2.2(b) i (c) trzeba jednak usunąć, bo zastrzeżenie nie chroni przed utratą zaufania klienta.

---

## 3. Pasek Zadzwoń/WhatsApp, pomiar kontaktów, ochrona przed botami

### 3.1 Pasek `MobileContactBar`: realna korzyść
- Na telefonie numer w nagłówku był ukryty (diagnoza ze STRATEGII, pkt 4). Pasek daje kontakt jednym kciukiem na każdej podstronie. Dla lokalnego biura telefon jest zwykle najsilniejszym kanałem **[szacunek]**.
- `body` ma `pb-16`, więc pasek nie zasłania stopki na końcu strony. Nie znalazłem innego elementu `fixed bottom`, z którym by kolidował.

Do poprawy:
- **Telefon po godzinach.** Pasek pokazuje „Zadzwoń” o 22:00 tak samo jak o 10:00. Jeśli nikt nie odbiera i nie ma poczty głosowej, lead przepada bez śladu. Propozycja: poza godzinami z `COMPANY.openingHours` wyróżnić WhatsApp albo „Zostaw numer — oddzwonimy rano” (link do krótkiego formularza).
- **WhatsApp jest poza systemem kart.** Wiadomości z WhatsApp nie trafiają do `leads` ani do ASARI. Liczy się tylko kliknięcie. Trzeba ustalić, kto ma WhatsApp na +48 503 397 360 (najlepiej WhatsApp Business z autoodpowiedzią poza godzinami) i jak taki lead wpisuje się do ASARI.
- Pasek widać także w trakcie wypełniania formularza. Na części telefonów przy otwartej klawiaturze może zasłaniać pole. Warto go chować, gdy pole formularza ma fokus (drobna zmiana).
- Rozważyć trzeci przycisk „SMS” (był w STRATEGII), bo część starszych właścicieli działek nie używa WhatsAppa **[szacunek]**.

### 3.2 Pomiar `ContactTracker` + `/api/zdarzenie`: wątpliwy, dopóki nie ma raportu
- Plusy: jeden nasłuch na całą stronę, `sendBeacon`, źródło wejścia (utm lub referrer), brak danych osobowych, formularze liczy serwer.
- Minusy:
  - liczy **kliknięcia**, nie połączenia (kliknięcie `tel:` na komputerze, rezygnacja z połączenia i podwójne kliknięcie liczą się tak samo);
  - **brak raportu** — `contact_events` nikt nie czyta, więc nie da się odpowiedzieć na pytanie „ile leadów daje strona i skąd”;
  - `/api/zdarzenie` jest otwarty i bez limitu, więc każdy może zaśmiecić tabelę albo zawyżyć liczby (ryzyko niskie, ale dane mogą być niewiarygodne);
  - zapis źródła w `sessionStorage` to formalnie przechowywanie informacji w urządzeniu użytkownika. Przy celach analitycznych przepisy wymagają co do zasady zgody albo informacji w polityce cookies. Ryzyko niskie, do odnotowania w polityce prywatności.
- Wartość pojawi się dopiero po zestawieniu trzech liczb raz w tygodniu: kliknięcia tel/WhatsApp, zgłoszenia z formularzy (`leads`) i umowy ze źródłem „Strona” w ASARI.

### 3.3 Honeypot i pułapka czasowa
- Działają poprawnie: pole `website` jest poza ekranem, ma `tabIndex=-1` i `autocomplete=off`, a próg 3 s liczy się od załadowania formularza (człowiek prawie nigdy go nie przekroczy, bo najpierw czyta stronę).
- **Wada:** odrzucone zgłoszenie zwraca botowi „sukces”, ale **nie zostawia żadnego śladu** (ani logu, ani wpisu w bazie). Jeśli menedżer haseł lub autouzupełnianie wypełni pole `website` (rzadkie, ale możliwe) albo ktoś bardzo szybko wyśle formularz z autouzupełnianiem, prawdziwy klient zobaczy „wysłano”, a biuro nic nie dostanie. Nie da się tego nawet zmierzyć. Poprawka: zapisywać takie próby (np. `contact_events` typu „bot” albo wiersz `leads` z `priority=spam` i powodem „honeypot”) bez wysyłania maila.
- Formularz Barczewo (`kontakt-barczewo`) nie ma ani honeypota, ani limitu.

---

## 4. Poprawki uszeregowane według wpływu na przychód i nakładu

Nakład: S = do 2 h, M = pół dnia do dnia, L = więcej. Wszystkie oceny wpływu to **[szacunek]**.

| # | Poprawka | Wpływ | Nakład | Pliki |
|---|---|---|---|---|
| 1 | **Sprawdzić w Vercelu (Production i Preview): `LEAD_LINK_SECRET` lub `CRON_SECRET`, SMTP, `SMTP_TO`, `TELEGRAM_*`.** Potem zmienić kod tak, żeby brak sekretu nie blokował maila. | Krytyczny: bez sekretu 100% zgłoszeń przepada | S | Vercel, `lib/leads/token.ts`, `app/api/kontakt/route.ts`, `app/api/dzialka/route.ts` |
| 2 | **Karta GORĄCA i CIEPŁA także na Telegram** (z przyciskiem tel i linkiem „Skontaktowałem się”). Alarm Telegram także przy braku SMTP. | Bardzo duży: czas reakcji na sprzedających | S | `app/api/kontakt/route.ts`, `app/api/dzialka/route.ts`, `lib/telegram.ts` |
| 3 | **Fałszywy spam:** sam link w treści daje ZIMNY z flagą „link”, a nie SPAM. Usunąć „pożyczk” i „reklam” z listy spamu (albo zawęzić do „reklama Twojej firmy”, „pozycjonowanie” itd.). | Duży: realni klienci nie lądują w „zignoruj” | S | `lib/leads/rules.ts` |
| 4 | **Sprzedający w treści zawsze wygrywa:** `sellWords` sprawdzać zawsze, nie tylko gdy brak pól wyboru, i dodać „sprzedania”, „sprzedaj”, „wycen”, „ile (jest\|może być) wart”, „pośrednictw”. | Duży: sprzedający nie trafią do ZIMNYCH | S | `lib/leads/rules.ts` |
| 5 | **Paszport: budżet czasu ok. 6 s na rejestry**, a zapis do bazy i mail z kartą niezależnie od wyniku rejestrów. | Duży przy starcie paszportu: brak porzuceń i duplikatów | M | `app/api/dzialka/route.ts`, `lib/geo/uldk.ts` |
| 6 | **Paszport: potwierdzenie „Czy to Twoja działka?”**, test obrębów miejskich (Barczewo, Olsztyn) na preview i tekst MPZP „w miejscu działki / jej środka”. | Średni (zaufanie, ryzyko prawne) | S–M | `components/forms/ParcelCheckForm.tsx`, `lib/geo/uldk.ts`, `lib/geo/mpzp.ts` |
| 7 | **Cotygodniowy raport mailem (cron):** liczba zgłoszeń według pilności i źródła, odsetek z kliknięciem „Skontaktowałem się”, mediana czasu reakcji, lista GORĄCYCH bez kontaktu, kliknięcia tel/WhatsApp. Plus przypomnienie „GORĄCY bez kontaktu po 2 h”. | Duży w średnim okresie: bez tego pomiar jest martwy | M | nowy endpoint cron, `vercel.json`, `lib/leads/store.ts`, `lib/contact-events.ts` |
| 8 | **Pełna treść i źródło zgłoszenia w ASARI** (pole notatki lub zadanie, do potwierdzenia w dokumentacji ASARI). | Średni: kontakt w CRM nie jest „pusty” | M | `lib/leads/asari.ts` |
| 9 | **Fałszywie GORĄCE:** wzorzec daty tylko z kontekstem („do 15.03”, „przed 1.02”) albo pełna data dd.mm.rrrr; usunąć gołe „szybk”. | Średni: etykieta zachowuje znaczenie | S | `lib/leads/rules.ts` |
| 10 | **Szkic SMS dla GORĄCYCH:** „zadzwonię za kilka minut / za pół godziny” zamiast slotu za 2–3 h; bez „planu gminy” przy mieszkaniu i domu; podpis imieniem pośrednika (po decyzji właściciela). | Średni | S | `lib/leads/sms.ts`, `lib/constants.ts` |
| 11 | **Honeypot i pułapka czasowa zostawiają ślad** (wpis lub licznik), bez maila. | Mały, ale pozwala wykryć cichą utratę | S | `app/api/kontakt/route.ts`, `app/api/dzialka/route.ts` |
| 12 | **RODO:** jeden okres przechowywania (12 mies. czy 3 lata), wymienieni odbiorcy (ASARI, Vercel, Neon, poczta), klauzula pod formularzem Hero, szersza zgoda w paszporcie (telefon + SMS) i osobna zgoda marketingowa na follow-up 30/90 dni, comiesięczne czyszczenie po `delete_after`. | Ochrona przed ryzykiem prawnym; follow-up bez zgody jest ryzykowny | M (+ prawnik) | `app/rodo/page.tsx`, `app/polityka-prywatnosci/page.tsx`, `components/sections/Hero.tsx`, `components/forms/ParcelCheckForm.tsx`, `lib/schemas.ts` |
| 13 | **Pasek po godzinach:** wyróżnić WhatsApp lub „Zostaw numer”, chować pasek przy fokusie na polu formularza. | Średni (telefony wieczorem i w weekend) | S | `components/layout/MobileContactBar.tsx` |
| 14 | **`Services.tsx`:** karta „Działki i grunty” prowadzi do `/dzialki`, a CTA paszportu jest osobnym linkiem. | Mały–średni (kupujący nie gubią ofert) | S | `components/sections/Services.tsx` |
| 15 | **Tabela planów ogólnych** uzupełniona z BIP (Purda, Stawiguda, daty i uchwały pozostałych). | Średni dla wiarygodności poza Barczewem | S (praca biura) | `lib/geo/plany-ogolne.ts` |
| 16 | **`ContactPageForm`:** pokazywać komunikat z serwera (z numerem telefonu), np. przy 429 i 502. | Mały | S | `components/forms/ContactPageForm.tsx` |
| 17 | **`kontakt-barczewo` w tym samym systemie** (karta, `leads`, honeypot, limit, e-mail opcjonalny) przed ponownym włączeniem `/inwestycja-barczewo`. | Duży, ale tylko gdy landing wróci | M | `app/api/kontakt-barczewo/route.ts`, `components/barczewo/KontaktSection.tsx` |
| 18 | Ograniczyć nadużycia `/api/zdarzenie` (prosty limit lub filtr). | Mały (wiarygodność danych) | S | `app/api/zdarzenie/route.ts` |

Kolejność wdrożenia: punkty 1–4 jednym małym commitem przed wypchnięciem paszportu na produkcję. Potem punkty 5, 6 i 14 razem z paszportem (CTA i strona razem, bo dziś CTA na produkcji prowadzi do `/kontakt`). Na koniec punkty 7 i 12 w pierwszym tygodniu po starcie.

---

## 5. Decyzje do podjęcia przez właściciela

1. **Kto odbiera karty na telefonie i w jakim kanale:** Telegram, powiadomienia z `biuro@marzdom.pl` czy oba? Bez tej decyzji termin „1 godzina” jest tylko napisem.
2. **Czy na produkcji są ustawione SMTP, `CRON_SECRET`/`LEAD_LINK_SECRET` i Telegram?** Prośba o zrobienie jednego testowego zgłoszenia na preview i sprawdzenie, czy przyszedł mail i wpis w ASARI (tego przeglądu nie wolno było robić).
3. **Kto obsługuje WhatsApp** na +48 503 397 360, czy jest WhatsApp Business z autoodpowiedzią i jak te rozmowy trafiają do ASARI?
4. **Co z telefonami po godzinach:** poczta głosowa, przekierowanie, a może zmiana przycisku poza godzinami?
5. **Czyje imię podpisuje SMS-y i paszporty** (dziś „biuro Marzdom”).
6. **Okres przechowywania danych z formularzy:** 12 miesięcy (`/rodo`) czy 3 lata (`/polityka-prywatnosci`, baza)? Do tego zgoda na konsultację prawną treści klauzul i zgód marketingowych.
7. **Czy follow-up z dnia 30 i 90 ma działać?** Jeśli tak, potrzebna jest osobna zgoda marketingowa w formularzu.
8. **Czy w paszporcie podajemy przedział cenowy** i czy OC pośrednika to obejmuje (decyzje 4 i 5 ze specyfikacji, nadal otwarte).
9. **Budżet i osoba od dystrybucji paszportu:** grupy FB, ulotki lub listy do sąsiadów działek, Google Business.
10. **Czy wpisujemy wynik każdego leada** (spotkanie / umowa / brak) w ASARI albo w `leads.outcome`? Bez tego nie da się ocenić, czy funkcje przynoszą umowy (próg decyzji po 90 dniach ze specyfikacji, §2.12).
11. **Landing `/inwestycja-barczewo`:** wraca (wtedy najpierw punkt 17) czy usuwamy kod?

---

## 6. Jak ocenić korzyść po 30 i 90 dniach

Te funkcje mają sens tylko wtedy, gdy przekładają się na umowy pośrednictwa. Minimalny zestaw do comiesięcznego przeglądu:
- liczba zgłoszeń według źródła (`leads.source`) i pilności, osobno sprzedający;
- mediana czasu `contacted_at − created_at` dla GORĄCYCH w godzinach pracy oraz odsetek kart z kliknięciem „Skontaktowałem się”;
- kliknięcia tel/WhatsApp (`contact_events`) w porównaniu ze zgłoszeniami z formularzy;
- paszport: zgłoszenia, rozmowy, wysłane paszporty, spotkania na działce, umowy (cele z SPEC §2.12 to **[cel]**, nie prognoza).

Bez punktu 7 z tabeli (raport) i decyzji 10 (wpisywanie wyniku) tych liczb nie będzie. Wtedy po 90 dniach nie da się uczciwie powiedzieć, czy funkcje się opłaciły.
