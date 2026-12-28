# Przegląd tekstów: paszport działki, karta zgłoszenia, formularze

Data: 28.12.2026 · Gałąź: `naprawy-i-dzialki` · Charakter: tylko analiza, kod bez zmian.
Kryteria: SPEC §1.6, §1.7, §2.9 (`docs/SPEC-paszport-dzialki-i-agent-zgloszen.md`), poprawna polszczyzna, ostrożność w obietnicach, spójna marka.

Waga: **P** – prawne · **M** – wprowadza w błąd lub obiecuje coś niepewnego · **K** – konwersja · **S** – styl i język.

Uwaga ogólna: punkty prawne oznaczone „do sprawdzenia” to ryzyka do potwierdzenia z prawnikiem lub właścicielem (np. wpis do rejestru KNF, nazwa administratora). Nie są to rozstrzygnięcia.

---

## 0. Najważniejszy problem: obietnica czasu oddzwonienia jest niespójna w całym serwisie

| Miejsce | Obietnica dla klienta |
|---|---|
| `components/sections/Hero.tsx:170` | „Oddzwonimy w ciągu 2 godzin w godzinach pracy biura.” |
| `components/sections/Hero.tsx:307` | „Oddzwaniamy w ciągu 2 godzin · bez zobowiązań” (bez zastrzeżenia o godzinach pracy) |
| `components/sections/Contact.tsx:69` | „Odpiszemy lub oddzwonimy w ciągu 2 godzin w godzinach pracy biura.” |
| `components/sections/Contact.tsx:87`, `components/forms/ContactPageForm.tsx:108` | „Skontaktujemy się z Tobą wkrótce.” |
| `app/kontakt/page.tsx:19` (meta) i `:73` | „Odpowiadamy w ciągu 2 godzin.” / „odpiszemy lub oddzwonimy w ciągu 2 godzin.” |
| `components/barczewo/KontaktSection.tsx:378`, `app/api/kontakt-barczewo/route.ts:244` | „w ciągu 2 godzin” |
| `components/forms/ParcelCheckForm.tsx:118`, `:177` | „Zadzwonimy w ciągu 1 dnia roboczego.” |
| `lib/leads/emails.ts:135` (mail do klienta) | „Oddzwonimy najpóźniej w następnym dniu roboczym, zwykle szybciej.” |
| `lib/leads/rules.ts:36` (karta dla biura, ZIMNY) | „kontakt do 2 dni roboczych” |

Skutki:
1. Ten sam klient może w ciągu minuty przeczytać „2 godziny” na stronie i „następny dzień roboczy” w mailu.
2. Wewnętrzny termin dla zgłoszeń ZIMNYCH (2 dni robocze) jest dłuższy niż każda obietnica dla klienta. Dotyczy to np. paszportu z intencją „chcę budować” albo „chcę ją kupić”: strona obiecuje 1 dzień roboczy, karta daje pośrednikowi 2 dni.
3. SPEC §1.7 mówi wprost: nie obiecujemy krótkich terminów, dopóki ich nie zmierzymy. „2 godziny” nie jest zmierzone (pomiar `contacted_at` dopiero rusza).
4. „Dzień roboczy” przy biurze czynnym 7 dni w tygodniu (`COMPANY.stats`: „7 dni w tygodniu jesteśmy pod telefonem”) jest nieostry. Bezpieczny i zrozumiały wariant: „najpóźniej następnego dnia”.

**Propozycja jednej formuły dla całego serwisu** (strona, potwierdzenie na ekranie, mail):
> „Oddzwonimy najpóźniej następnego dnia, zwykle szybciej. Pilna sprawa? Zadzwoń: +48 503 397 360.”

oraz w `lib/leads/rules.ts:36` termin ZIMNY: „kontakt najpóźniej następnego dnia (tak obiecujemy klientowi)”. Jeśli właściciel chce zostawić 2 dni robocze dla ZIMNYCH, strona nie może obiecywać krótszego terminu.

---

## 1. Tabela poprawek (posortowana wg wagi)

| # | Waga | plik:linia | Obecny tekst | Problem | Proponowany tekst |
|---|---|---|---|---|---|
| 1 | P | `components/sections/Hero.tsx:184-304` (cały formularz) | brak jakiejkolwiek informacji o danych osobowych | Formularz zbiera imię i telefon bez informacji z art. 13 RODO (kto jest administratorem, gdzie są szczegóły). Pozostałe formularze mają przynajmniej link. | Pod przyciskiem: „Wysyłając formularz, zgadzasz się na kontakt telefoniczny w sprawie zgłoszenia. Administrator danych: {pełna nazwa firmy}. Szczegóły: [polityka prywatności].” (klauzula z SPEC §3) |
| 2 | P | `components/forms/ParcelCheckForm.tsx:255` i `lib/geo/paszport.ts:88` | „Zgadzam się na kontakt telefoniczny w sprawie mojej działki.” + w karcie follow-up „dzień 30 SMS…; dzień 90 wiadomość o zmianach” | Zgoda obejmuje tylko telefon w sprawie zgłoszenia. SMS z dnia 30 i wiadomość z dnia 90 to już marketing bezpośredni (telefon/SMS/e-mail wymaga osobnej, dobrowolnej zgody, Prawo komunikacji elektronicznej). Karta każe je wysyłać każdemu. Do potwierdzenia z prawnikiem. | Zgoda obowiązkowa: „Zgadzam się na kontakt telefoniczny i SMS w sprawie tego zgłoszenia.” Osobny, nieobowiązkowy checkbox: „Chcę dostawać informacje o zmianach w planie gminy i cenach działek (SMS/e-mail). Mogę zrezygnować w każdej chwili.” W karcie: „dzień 30 i 90 – tylko jeśli klient zaznaczył zgodę na informacje”. |
| 3 | P | `components/forms/ParcelCheckForm.tsx:255`, `app/rodo/page.tsx:20` | „Administratorem danych jest Biuro Nieruchomości PRYZMAT.” | Nazwa handlowa zamiast pełnego oznaczenia administratora (imię i nazwisko przedsiębiorcy lub nazwa spółki, NIP). Do sprawdzenia w CEIDG/KRS. | „Administratorem danych jest {imię i nazwisko}, prowadzący działalność pod firmą {pełna nazwa z CEIDG}, NIP …, Barczewko 126B, 11-010 Barczewo.” (w `COMPANY` dodać pole `legalName`) |
| 4 | P | `components/sections/Services.tsx:58-60`, `components/sections/TrustBar.tsx:20` | „Pomoc kredytowa (gratis)” / „Bezpłatne pośrednictwo kredytowe. Porównamy oferty banków…” | „Pośrednictwo kredytowe” (zwłaszcza hipoteczne) wymaga wpisu do rejestru KNF. Jeśli biuro go nie ma, a jedynie poleca doradcę, tekst jest ryzykowny. Do sprawdzenia. | Bez wpisu: „Pomoc przy kredycie (bez opłat). Skontaktujemy Cię ze sprawdzonym doradcą kredytowym i pomożemy przygotować dokumenty.” Z wpisem: zostawić i dodać numer wpisu. |
| 5 | P | `components/forms/ParcelCheckForm.tsx:117`, `app/dzialki/sprawdz/page.tsx:17` | „Pełny paszport z oceną, co wolno na działce, i orientacyjną ceną…” | „Ocena, co wolno” brzmi jak opinia prawna, a zastrzeżenie mówi, że paszport nią nie jest. SPEC §2.9: tylko forma „według {dokumentu} teren oznaczono jako {symbol}”. | „Pełny paszport: co wynika z planów gminy dla tej działki i orientacyjny przedział ceny. Przygotuje go nasz pośrednik po krótkiej rozmowie (ok. 10 minut).” |
| 6 | P | `app/dzialki/page.tsx:68` (FAQ, też w danych FAQPage dla Google) | „…bezpłatnie przygotujemy paszport działki: co wynika z planu gminy i za ile realnie można ją sprzedać.” | Obietnica konkretnej ceny sprzedaży. SPEC §2.9: cena tylko jako przedział z dopiskiem „orientacyjnie, nie jest to operat szacunkowy”. Tekst trafia do Google i asystentów AI bez kontekstu. | „…przygotujemy bezpłatny paszport działki: co wynika z planu gminy i orientacyjny przedział ceny (to nie jest operat szacunkowy).” |
| 7 | P | `app/dzialki/page.tsx:219` | „…przygotujemy bezpłatny paszport działki: co wynika z planu gminy i ile można realnie uzyskać.” | Jak wyżej: brzmi jak obietnica kwoty. | „…przygotujemy bezpłatny paszport działki: co wynika z planu gminy i orientacyjny przedział ceny.” |
| 8 | P | `lib/geo/plany-ogolne.ts:81-82` (MINI_DISCLAIMER) | „Wynik ma charakter informacyjny. Pochodzi z publicznych rejestrów (GUGiK)…” | Niepełne źródła: mini-wynik pokazuje też status planu ogólnego z ręcznej tabeli opartej na e-mapa.net (serwis prywatny, nie rejestr publiczny). Brak zdania z SPEC §2.9: „Przed decyzją … sprawdź je w urzędzie”. | „Wynik ma charakter informacyjny. Dane o działce pochodzą z rejestru GUGiK (ULDK) i krajowej bazy planów miejscowych według stanu z dnia {data}, a status planu ogólnego z naszego zestawienia (stan na {data przeglądu}). Nie jest to wypis ani wyrys z planu, decyzja administracyjna, opinia prawna ani operat szacunkowy. Wiążące informacje wydaje urząd gminy i sąd wieczystoksięgowy. Przed decyzją o zakupie, sprzedaży lub budowie sprawdź je w urzędzie.” |
| 9 | P | `lib/geo/plany-ogolne.ts:38,43,48,53,58` | „Plan ogólny gminy figuruje w krajowym zestawieniu jako obowiązujący.” | e-mapa.net to serwis prywatny, a nie „krajowe zestawienie”. Do tego `status: "obowiazuje"` przy niepotwierdzonych danych łamie zasadę z nagłówka pliku („tylko to, co sprawdzone”). | „Według zestawienia serwisu e-mapa.net plan ogólny gminy obowiązuje. Datę i numer uchwały potwierdzimy w BIP gminy.” Status techniczny: `do_sprawdzenia` do czasu sprawdzenia w BIP. |
| 10 | P | `components/forms/ParcelCheckForm.tsx:96` | „Według krajowej bazy planów działka leży w obszarze planu miejscowego (uchwała …).” | Sprawdzany jest tylko środek działki (`centroid` w `app/api/dzialka/route.ts:72-73`). Część działki może leżeć poza planem albo w innym planie. | „Według krajowej bazy planów środek działki leży w obszarze planu miejscowego (uchwała … z …). Granice planu i przeznaczenie terenu odczytamy z rysunku planu.” |
| 11 | P | `components/sections/Services.tsx:51` | „Sprzedajemy działki budowlane, rolne i inwestycyjne.” | SPEC §2.9 zakazuje słowa „budowlana” bez podstawy w MPZP. Tu to opis kategorii, ale stoi obok reklamy paszportu i wzmacnia ten skrót myślowy. | „Sprzedajemy działki pod zabudowę, rolne i inwestycyjne. Masz działkę? Sprawdź ją bezpłatnie: dane z rejestru od razu, paszport działki po krótkiej rozmowie.” |
| 12 | P | `components/sections/Services.tsx:28`, `:87` | „Kompleksowa obsługa od wyceny…”, „od wyceny po klucze do nowego domu” | Określanie wartości nieruchomości (operat) to czynność zastrzeżona dla rzeczoznawców majątkowych. Paszport wprost pisze „nie jest operatem”, a sąsiednia karta obiecuje „wycenę”. | „…od ustalenia ceny ofertowej, przez marketing i prezentacje, aż po akt notarialny.” / „od pierwszej rozmowy po klucze do nowego domu.” |
| 13 | P | `components/sections/Services.tsx:66` | „Przygotowanie umów przedwstępnych, ksiąg wieczystych, zaświadczeń i dokumentacji notarialnej.” | Biuro nie „przygotowuje ksiąg wieczystych” ani dokumentacji notarialnej. Robią to sąd i notariusz. Obietnica przekracza zakres pośrednictwa. | „Pomagamy skompletować dokumenty: odpis z księgi wieczystej, zaświadczenia z gminy, dokumenty potrzebne notariuszowi. Przygotowujemy projekt umowy przedwstępnej.” |
| 14 | P | `app/dzialki/page.tsx:68` | „Prowizja biura to 2,5%.” | Brak informacji, od czego liczona, czy z VAT i kto płaci. `components/barczewo/OfertaSection.tsx:37` mówi „Prowizję pobieramy od kupujących — nie od Ciebie”, a FAQ dla sprzedającego sugeruje, że płaci on. Cena dla konsumenta musi być jednoznaczna. | „Prowizja biura to 2,5% ceny sprzedaży {brutto/netto}, płatna {przez kogo} po podpisaniu aktu notarialnego.” (do ustalenia przez właściciela) |
| 15 | M | `components/forms/ParcelCheckForm.tsx:117-118` („Co dalej”) i `lib/leads/sms.ts:58` | Ten sam tekst dla każdego: „Pełny paszport … przygotuje nasz pośrednik po krótkiej rozmowie” / SMS: „…żeby dopytać o szczegóły i przygotować paszport.” | SPEC §2.3 i §2.13: pełny paszport tylko dla intencji „sprzedaż” lub „wartość” i tylko w obszarze biura. Osoba, która wybrała „chcę ją kupić”, „chcę budować” albo „inna gmina”, dostaje obietnicę, której biuro nie planuje spełnić. | Dla `sprzedaz`/`wartosc` w obsługiwanych gminach: obecny tekst (po poprawce z #5). Dla `budowa`/`kupno`/`inna`: „Pośrednik oddzwoni i powie, co warto sprawdzić w gminie przed decyzją.” SMS dla tych intencji: „…Czy mogę zadzwonić {s1} albo {s2}? Powiem, co warto sprawdzić przed decyzją.” |
| 16 | M | `lib/leads/rules.ts:36` vs `ParcelCheckForm.tsx:118,177` | ZIMNY: „kontakt do 2 dni roboczych” | Wewnętrzny termin dłuższy niż obietnica dla klienta (1 dzień roboczy, a na stronie głównej 2 godziny). Zob. sekcję 0. | „kontakt najpóźniej następnego dnia (tak obiecujemy klientowi)” |
| 17 | M | `components/sections/Hero.tsx:170`, `:307`; `components/sections/Contact.tsx:69`; `app/kontakt/page.tsx:19,73` | „w ciągu 2 godzin” | Obietnica niezmierzona, niezgodna z mailem potwierdzającym i SPEC §1.7. W `Hero.tsx:307` nawet bez zastrzeżenia „w godzinach pracy”. | „Oddzwonimy najpóźniej następnego dnia, zwykle szybciej.” (wszędzie tak samo) |
| 18 | M | `lib/leads/rules.ts:34` | „oddzwoń w ciągu 1 godziny (poza godzinami pracy: do 9:00 następnego dnia)” | W sobotę biuro otwiera o 10:00 (`COMPANY.openingHours[6]`), więc „do 9:00” jest niewykonalne. SPEC mówi o „dniu roboczym”. | „oddzwoń w ciągu 1 godziny; poza godzinami pracy – w pierwszej godzinie po otwarciu biura” |
| 19 | M | `components/sections/Services.tsx:42-44` | „Zarządzamy Twoim mieszkaniem jak swoim… wszystko w naszych rękach.” Odznaka: „Stały przychód bez stresu” | Biuro nie gwarantuje stałego przychodu (pustostany, zaległości najemców). | Odznaka: „Najem bez codziennych obowiązków”. Opis: „Szukamy najemców, pilnujemy płatności i organizujemy naprawy.” |
| 20 | M | `components/sections/Hero.tsx:150` | „100% poleca nas na Facebooku” | Przy 10 rekomendacjach (`COMPANY.facebookRecommendations.count`) samo „100%” sugeruje dużą próbę. | „100% poleceń na Facebooku (10 opinii)” albo „10 rekomendacji na Facebooku, wszystkie pozytywne” |
| 21 | M | `app/dzialki/page.tsx:151` | „Pomagamy też właścicielom ustalić, co wolno na ich gruncie.” | To samo co w #5: brzmi jak doradztwo prawne. | „Pomagamy też właścicielom sprawdzić, co plany gminy mówią o ich działce.” |
| 22 | M | `lib/leads/rules.ts:184-188` i `lib/leads/emails.ts:105` (nagłówek karty) | Intencja „wartosc” → `intent: "sprzedaz"` → w karcie „Sprzedający” | Pośrednik czyta „Sprzedający” i zaczyna rozmowę o umowie, a osoba tylko sprawdzała wartość. Ryzyko złej pierwszej rozmowy. | Dodać etykietę: „Właściciel – sprawdza wartość (potencjalny sprzedający)”. |
| 23 | M | `app/api/lead/[id]/kontakt/route.ts:31` vs `lib/leads/emails.ts:124` | Strona: „Potwierdź, że rozmawiałeś albo napisałeś do klienta.” Mail: „Kliknij „Skontaktowałem się” po rozmowie” | Dwie różne definicje kontaktu (rozmowa vs rozmowa lub SMS). Pomiar czasu reakcji (SPEC §1.9) będzie niespójny. | Jedna definicja w obu miejscach: „Kliknij po pierwszym kontakcie z klientem (rozmowa albo wysłany SMS).” |
| 24 | M | `app/dzialki/sprawdz/page.tsx:32-33` | „Plan ogólny gminy Barczewo obowiązuje od 27 maja 2026. Zmienia zasady wydawania warunków zabudowy. Sprawdź, co to znaczy dla Twojej działki.” | Dla działek z innych gmin z listy (Purda, Stawiguda: status „do sprawdzenia”) tekst sugeruje, że sprawa wygląda tak samo. Merytorycznie zdanie o Barczewie jest w porządku. | Dodać: „W pozostałych gminach sprawdzimy, czy plan ogólny już obowiązuje.” |
| 25 | M | `components/forms/ParcelCheckForm.tsx:109` | „…sprawdzimy w gminie, czy działka leży w obszarze uzupełnienia zabudowy i czy ma warunki zabudowy.” | Warunki zabudowy wydaje się dla inwestycji na wniosek, a nie „ma” je działka. | „…czy działka leży w obszarze uzupełnienia zabudowy i czy wydano dla niej decyzję o warunkach zabudowy.” |
| 26 | M | `components/forms/ParcelCheckForm.tsx:86` | „Źródło: e-mapa.net.” | Przy Barczewie źródłem pierwotnym jest uchwała i Dziennik Urzędowy, a e-mapa.net to serwis pośredni. | „Źródło: zestawienie e-mapa.net, uchwała w Dzienniku Urzędowym Województwa.” |
| 27 | M | `app/api/kontakt/route.ts:60`, `app/api/dzialka/route.ts:53` | (logika) pozorny sukces, gdy formularz wypełniono w < 3 s | To nie jest tekst, ale skutkuje komunikatem „Dziękujemy, oddzwonimy” przy zgłoszeniu, które nie zostało zapisane (np. autouzupełnianie w Hero: imię i telefon plus dwa pola wyboru). Klient czeka na telefon, który nie nastąpi. | Do decyzji technicznej: przy podejrzeniu bota zapisać zgłoszenie z flagą zamiast je odrzucać. |
| 28 | K | `components/sections/Hero.tsx:41,44`, `Contact.tsx:42,45`, `ContactPageForm.tsx:78,81` | „Wystąpił błąd. Zadzwoń do nas bezpośrednio.” | Brak numeru w komunikacie, a API zwraca już gotowy tekst z numerem (`body.error`). Przy 429 klient nie wie, co się stało. | Pokazać `body.error`, a w razie jego braku: „Nie udało się wysłać. Zadzwoń: +48 503 397 360.” (jak w `ParcelCheckForm.tsx:161`) |
| 29 | K | `components/sections/Hero.tsx:302` | Przycisk „Umów konsultację” | Formularz nie umawia terminu, tylko prosi o telefon. Rozbieżność z oczekiwaniem. | „Poproś o telefon” albo „Zamów oddzwonienie” |
| 30 | K | `components/sections/Hero.tsx:180` | „Wypełnij formularz — oddzwonimy bezpłatnie” | „Bezpłatnie” przy oddzwonieniu nic nie znaczy. Lepiej napisać, za co klient nie płaci. | „Zostaw numer — oddzwonimy. Rozmowa i wstępna analiza bez opłat.” |
| 31 | K | `components/sections/Contact.tsx:174`, `ContactPageForm.tsx:192` | „Szukam wynajmu” / „Szukam mieszkania do wynajęcia” | Dwa różne teksty dla tej samej wartości. „Szukam wynajmu” jest dwuznaczne (wynajmę komuś czy od kogoś?), a obie opcje trafiają do karty jako „Wynajem”. | Ujednolicić: „Chcę wynająć mieszkanie (szukam lokum)” i osobno „Chcę wynająć swoje mieszkanie” (na razie można zmapować na `zarzadzanie`/`wynajem`). |
| 32 | K | `components/sections/Contact.tsx:170`, `ContactPageForm.tsx:189` | „Czego szukasz? *” z opcją „Chcę sprzedać nieruchomość” | Pytanie nie pasuje do sprzedającego, który jest najcenniejszym klientem (SPEC §1.5). | „W czym możemy pomóc? *” |
| 33 | K | `lib/leads/emails.ts:131-141` (potwierdzenie dla paszportu) | „dziękujemy za wiadomość.” (ten sam tekst co dla zwykłego kontaktu) | Klient paszportu nie wie z maila, co dostanie dalej. To stracona okazja do potwierdzenia wartości. | Wariant dla `source=paszport`: „dziękujemy za zgłoszenie działki {opis}. Oddzwonimy najpóźniej następnego dnia, zwykle szybciej, żeby ustalić szczegóły paszportu.” |
| 34 | K | `lib/geo/paszport.ts:83-89` (lista „Do ustalenia”) | brak przypomnienia o zasadach SPEC §2.9 | To pośrednik pisze pełny paszport. Karta to najlepsze miejsce na przypomnienie zakazów. | Dodać punkt: „Nie pisz „można budować” ani „działka budowlana”, jeśli nie wynika to wprost z MPZP. Pisz: „według {dokument} teren oznaczono jako {symbol}”.” |
| 35 | S | `lib/leads/sms.ts:58,62,66,68` + `lib/constants.ts:36` | „Dzień dobry, tu biuro Marzdom. Dziękuję… Czy mogę zadzwonić… Potrzebuję…” | Niezgodność osoby: „biuro” (ono) i czasowniki w 1. os. lp. SPEC §1.6 każe podpisywać się imieniem pośrednika. | Do czasu decyzji o imieniu: „tu biuro Marzdom. Dziękujemy… Czy możemy zadzwonić… Potrzebujemy…”. Docelowo `leadSignature: "Jerzy z biura Marzdom"`. |
| 36 | S | `lib/leads/sms.ts:58` | „Dziękuję za zgłoszenie działki Maruny 123/4 do Paszportu działki.” | Niezręczne „zgłoszenie do Paszportu”, a wielka litera jest niespójna z resztą serwisu („paszport działki”). | „Dziękuję za zgłoszenie działki Maruny 123/4 na marzdom.pl.” |
| 37 | S | `lib/leads/sms.ts:42` (wynik) | „…jutro o 10:00 albo jutro o 12:00?” | Powtórzenie słowa „jutro”. Dodatkowo polskie znaki sprawiają, że SMS liczy się po 70 znaków na część, więc 250 znaków to 4 części (koszt przy wysyłce z telefonu firmowego). | Przy tym samym dniu: „jutro o 10:00 albo o 12:00?” |
| 38 | S | `lib/leads/emails.ts:133` | „Dzień dobry Jan,” | Brak przecinka po zwrocie grzecznościowym. Imię w mianowniku w powitaniu razi części odbiorców. | „Dzień dobry,” (bez imienia) albo „Dzień dobry, {imię}!” |
| 39 | S | `lib/leads/rules.ts:85` | „Czy jest księga wieczysta, kredyt na nieruchomości?” | Dwa pytania zlepione przecinkiem. | „Czy jest księga wieczysta? Czy na nieruchomości jest hipoteka (kredyt)?” |
| 40 | S | `lib/leads/rules.ts:81` | „Czy jest dojazd do drogi publicznej i warunki zabudowy lub plan?” | Zbyt wiele w jednym pytaniu. „Dojazd do drogi” to zła kolokacja. | „Czy działka ma dostęp do drogi publicznej? Czy jest plan miejscowy albo decyzja o warunkach zabudowy?” |
| 41 | S | `lib/leads/rules.ts:91` | „Jaki budżet i czy finansowanie gotówką czy kredytem?” | Składnia. | „Jaki budżet? Gotówka czy kredyt?” |
| 42 | S | `lib/leads/rules.ts:198` | „Czy działka jest już jego, czy dopiero ją kupuje?” | Zakłada płeć klienta. | „Czy klient jest już właścicielem działki, czy dopiero ją kupuje?” |
| 43 | S | `lib/leads/rules.ts:37` | „prawdopodobnie spam — sprawdź i zignoruj” | Sprzeczność: „sprawdź” i od razu „zignoruj”. | „prawdopodobnie spam — przejrzyj; jeśli to reklama, zignoruj” |
| 44 | S | `app/api/lead/[id]/kontakt/route.ts:31-32`, `lib/leads/emails.ts:115` | „rozmawiałeś albo napisałeś”, „✓ Tak, skontaktowałem się” | Forma męska. W biurze mogą pracować kobiety. | „Potwierdź pierwszy kontakt z klientem. Zapisujemy czas reakcji.” Przycisk: „✓ Kontakt nawiązany”. |
| 45 | S | `app/api/lead/[id]/kontakt/route.ts:28,38` | „Ten link nie pasuje do żadnego zgłoszenia.” | Nie mówi, co zrobić. | „Link jest nieprawidłowy albo niepełny. Otwórz go ponownie z maila z kartą zgłoszenia.” |
| 46 | S | `lib/geo/paszport.ts:68` | „ok. ? m² z geometrii ULDK” | Znak „?” w treści maila dla biura. | Gdy brak powierzchni: „powierzchnia: brak danych w ULDK” |
| 47 | S | `components/sections/Contact.tsx:210-213`, `ContactPageForm.tsx:224-225` | „zgodnie z polityką RODO” / „klauzulą RODO” (link `/rodo`), a mail potwierdzający linkuje `/polityka-prywatnosci` | „Polityka RODO” to błędna nazwa. Do tego w serwisie są dwa dokumenty o danych z różnymi linkami. | Jedna nazwa i jeden adres: „Zasady przetwarzania danych: [polityka prywatności].” Rozważyć połączenie `/rodo` i `/polityka-prywatnosci`. |
| 48 | S | `components/sections/Hero.tsx:103-106` | „Rodzinne biuro nieruchomości Barczewo z 11-letnim doświadczeniem” | Fraza SEO bez odmiany jest niegramatyczna. | „Rodzinne biuro nieruchomości w Barczewie z 11-letnim doświadczeniem.” |
| 49 | S | `lib/geo/plany-ogolne.ts:33` | „Dz. Urz. Woj. Warm.-Maz. 2026 poz. 1997” | Skróty urzędowe w tekście dla klienta. SPEC §2.6: wyjaśniamy skróty. | „…opublikowana w Dzienniku Urzędowym Województwa Warmińsko-Mazurskiego (2026, poz. 1997).” |
| 50 | S | `lib/constants.ts:40` | „Niedz: 9:00-16:00” | Łącznik zamiast półpauzy, niespójnie z „Pon–Pt: 9:00–20:00”. | „Niedz.: 9:00–16:00” |
| 51 | S | `lib/schemas.ts:30,60` | „Podaj poprawny adres email” | W serwisie i etykietach jest „e-mail”. | „Podaj poprawny adres e-mail” |
| 52 | S | `lib/schemas.ts:51` | „Za długi opis” | Lepiej podać limit. | „Opis może mieć najwyżej 200 znaków” |
| 53 | S | `lib/schemas.ts:62` | „Zaznacz zgodę, żebyśmy mogli oddzwonić” | Poprawne. Po zmianie z #2 warto dopisać SMS. | „Zaznacz zgodę, żebyśmy mogli oddzwonić lub wysłać SMS” |

---

## 2. Co jest dobrze (zostawić)

- `DISCLAIMER` (`lib/geo/plany-ogolne.ts:77-78`) jest zgodny słowo w słowo z SPEC §2.9.
- Mini-wynik nigdzie nie pisze „można budować” ani „działka budowlana”. Przy braku MPZP stoi dobre zdanie „To jeszcze nic nie przesądza”.
- „Powierzchnia z zarysu … może się nieco różnić” to rzetelne ostrzeżenie.
- Komunikat przy nieznalezionej działce („Nic straconego — zgłoszenie mamy”) dobrze ratuje konwersję.
- Szkic SMS-a nie zawiera cen i ma dwa terminy. „Oferta jest aktualna” pojawia się tylko przy statusie `Active`, zgodnie z SPEC §1.6.
- Temat i stopka maila potwierdzającego są zgodne z SPEC §1.7. Marka „Biuro Nieruchomości PRYZMAT · Marzdom” jest użyta spójnie.
- Pasek `MobileContactBar` jest krótki i jasny. `pb-16` w `app/layout.tsx:48` chroni treść przed zasłonięciem.

## 3. Do decyzji właściciela

1. Jedna obietnica czasu kontaktu (propozycja: „najpóźniej następnego dnia, zwykle szybciej”) i dopasowany termin ZIMNY w karcie.
2. Pełna nazwa administratora danych (CEIDG/KRS) do `COMPANY`.
3. Czy biuro ma wpis do rejestru pośredników kredytowych KNF (od tego zależy tekst „pośrednictwo kredytowe”).
4. Prowizja: od czego, brutto czy netto, kto płaci (sprzedający czy kupujący). Obecnie teksty są sprzeczne.
5. Osobna zgoda na wiadomości po 30 i 90 dniach. Bez niej usunąć te kroki z karty.
6. Imię pośrednika w podpisie SMS-a (`leadSignature`).
7. Uzupełnienie polityki prywatności o dane działki, ASARI, Neon, Vercel, AI i WhatsApp (SPEC §3). Na razie `/rodo` wymienia tylko imię, telefon, e-mail i treść.
