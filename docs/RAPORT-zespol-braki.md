# Raport: zespół „braki na stronie” (29.12.2026)

Gałąź `zespol-braki` (od `main` `abec590`). Nic nie zostało wypchnięte ani wdrożone.
Zespół: prezes (koordynacja, analityka, ikony, plany ogólne, miniatury), specjalista SEO (kroki 5+ planu),
weryfikator stron (e-mapa.net). Weryfikator przez narzędzie odczytał tylko stronę Stawigudy. Pozostałe 7 stron
prezes pobrał bezpośrednio (`curl`, tylko odczyt).

## Commity

| Commit | Zakres |
|---|---|
| `e97c368` | SEO: T5 opisy meta ofert, T4 lastmod, T17 revalidate 6 h, K3 tytuły z wersalików, G2 JSON-LD oferty, G1 `/oferty`, T9 linkowanie |
| `2f72ce9` | SEO: T11 nagłówki bezpieczeństwa, T15 linki `tel:` jako +48… |
| `33bb6a6` | Ikony strony (T14) |
| `a2d8806` | Vercel Web Analytics i zdarzenia własne (A1), wzmianka w polityce prywatności i `/rodo` |
| `62db3e7` | Plany ogólne: weryfikacja 29.12.2026, przypomnienie w raporcie tygodniowym, instrukcja |
| `21bd339` | Ostre zdjęcia na kartach `/oferty` |

Wszystkie bez błędów: `npx tsc --noEmit` i `npx next lint`. `next build` też przechodzi (z odsuniętym
`app/poradnik/[slug]/opengraph-image.tsx`, znany błąd tylko na Windows). W zbudowanym HTML sprawdzono ikony, `lastmod`, `loading` kart i opisy meta.

## 1. Analityka (A1)

- `<Analytics />` z `@vercel/analytics/next` w `app/layout.tsx`.
- `lib/analytics.ts` udostępnia `trackEvent()`. Ma try/catch, więc błąd analityki nie psuje formularza. Do zdarzeń trafiają tylko kategorie:
  - „Paszport działki wysłany”: `gmina`, `cel`;
  - „Formularz kontaktowy wysłany”: `formularz` (contact_page, contact_section, hero_lead), `cel`;
  - „Kliknięcie telefonu” i „Kliknięcie WhatsApp”: `sciezka`. Działają obok `contact_events`, które bez zmian zostają źródłem prawdy.
- Imion, telefonów, e-maili i treści wiadomości do analityki nie wysyłamy.
- Na planie Hobby zdarzenia własne mogą nie być liczone. Kod działa tak samo w obu przypadkach.
- W `/polityka-prywatnosci` (sekcja 7) i `/rodo` (odbiorcy) jest dopisek: anonimowa statystyka bez cookies i bez identyfikacji osób.

## 2. Ikony (T14)

- Pliki zrobione z trójkąta z logo (`public/logo.png`, ffmpeg):
  - `app/icon.png`: 192×192, przezroczyste tło;
  - `app/apple-icon.png`: 180×180, białe tło, bo iOS zamienia przezroczystość na czarne;
  - `app/favicon.ico`: 48×48.
- Usunięty stary `public/favicon.ico`. Miał ucięte logo z fragmentem napisu.
- Usunięte ręczne `icons` z metadanych. `<link>` generuje teraz Next i wskazuje tylko istniejące pliki.
- Rewrite w `next.config.js` dla adresów, o które przeglądarki pytają bez `<link>`: `/apple-touch-icon.png`, `/apple-touch-icon-precomposed.png` → `/apple-icon.png` oraz `/favicon.png` → `/icon.png`.
- Strona nie ma manifestu.

## 3. Plany ogólne w Paszporcie

- 29.12.2026 sprawdzono e-mapa.net dla 8 gmin. Zmian nie ma:
  - Stawiguda: „w opracowaniu”, pola uchwały puste;
  - Purda: „brak projektu”;
  - 6 gmin: plan obowiązuje, a numery uchwał, daty i pozycje w Dz. Urz. zgadzają się z tabelą.
- `GENERAL_PLANS_CHECKED_AT` = 29.12.2026, bo źródło faktycznie sprawdzono.
- Mechanizm przypomnienia: `generalPlansReminder()` w `lib/geo/plany-ogolne.ts`. Gdy od daty sprawdzenia minie ponad 90 dni (`GENERAL_PLANS_MAX_AGE_DAYS`), poniedziałkowe podsumowanie tygodnia (`/api/cron/zgloszenia`) dostaje:
  - sekcję „Przypomnienie: sprawdź plany ogólne gmin” z linkami, najpierw do gmin „do sprawdzenia”;
  - dopisek „sprawdź plany ogólne” w temacie.
- Przy dzisiejszej dacie przypomnienie pojawi się w pierwszy poniedziałek po 29.03.2027. Logikę sprawdzono skryptem: 0 dni daje brak przypomnienia, 91 dni daje listę 8 linków.
- Instrukcja aktualizacji tabeli: `docs/PLANY-OGOLNE-aktualizacja.md`.

## 4. SEO, kroki 5+

- **T5 (opisy meta ofert).** `offerMetaDescription()` w `lib/offer-seo.ts` składa opis przy odczycie, więc obejmuje też stare rekordy. Opis ma typ, miejscowość, metraż (działka od 1 ha w ha, osobno budynek i działka), cenę, zł/m² i jedną cechę. Długość to 135–155 znaków. Ten sam tekst trafia do og:description i `/llms.txt`.
  - Przykład: „Działka na sprzedaż, Maruny – 3089 m², 250 000 zł (81 zł/m²). Z warunkami zabudowy. Zobacz zdjęcia, mapę i opis. Biuro nieruchomości PRYZMAT z Barczewa.”
- **T4 (lastmod).** W `sitemap-oferty.xml` jest `<lastmod>` z `asari_last_updated`, czyli daty zmiany oferty w ASARI. Bez daty nie ma `lastmod`.
- **T17 (revalidate).** 21600 s (6 h) zamiast 1800 s. Ustawione w `/oferty`, `/oferty/[slug]`, sitemapie ofert, `/llms.txt`, `/dzialki` i zapytaniach `unstable_cache` i `sqlCached`.
  - Wszystkie zapytania mają tag „listings”, a `/api/sync` robi `revalidateTag("listings")`, więc nowe oferty pojawiają się zaraz po synchronizacji.
  - TTL to tylko zabezpieczenie. Zamiast 48 odczytów Neona na dobę na stronę są 4.
- **K3 (tytuły).** Tytuły pisane wersalikami (ponad 50% wielkich liter) zamieniamy przy odczycie na zdaniowe. Wielka litera zostaje w nazwie miejscowości, po „ul.” oraz w skrótach WZ i MPZP. Źródłowe tytuły w ASARI powinno jednak poprawić biuro (plan, B1).
- **G2 (JSON-LD oferty):**
  - `seller` wskazuje `@id` `#biuro`;
  - do 10 zdjęć;
  - `floorSize`, liczba pokoi i powierzchnia działki w `additionalProperty`;
  - `datePosted` tylko z prawdziwego `first_seen_at`.
- **G1 (`/oferty`).** Opis meta jest liczony z bazy, np. „Aktualnie 8 działek i 1 dom na sprzedaż…”. Strona ma JSON-LD ItemList.
- **T9 (linkowanie).** Okruszek z typem (Oferty › Działki › tytuł). Na ofertach działek jest blok „Przed zakupem sprawdź” z linkami do `/dzialki/sprawdz`, `/dzialki` i poradnika.
- **T11 (nagłówki bezpieczeństwa):**
  - ustawione: `nosniff`, `Referrer-Policy`, `X-Frame-Options: SAMEORIGIN`, `frame-ancestors 'self'`, `Permissions-Policy`;
  - bez CSP `script-src`, żeby nie blokować Analytics i map.
- **T15.** Linki `tel:` z numerem agenta z ASARI mają format `+48XXXXXXXXX` (na ofercie i na `/zespol`).

### SEO: czego nie zrobiono (wymaga właściciela lub biura)

- K1: strony lokalne. Potrzebna lista miejscowości i treści.
- K2: podstrony usług. Potrzebny zakres usług.
- G3: `sameAs` z profilem Google. Najpierw trzeba przejąć profil.
- Akapity treści na `/oferty` i `/dzialki`.
- Gmina w opisie meta („Maruny (gm. Barczewo)”). W danych nie ma przypisania miejscowości do gminy.
- „Podobne oferty” według gminy, z tego samego powodu.
- Oferta zbiorcza Radosty: tytuł podaje 4,31 ha, a baza 7600 m². Do poprawy w ASARI.
- T10 (`/kontakt` w HTML), T12 (redirect w panelu Vercel), T16 (statyczny og:image), K4 (struktura poradnika), kontrast `text-gray-400`. Zostały na kolejny sprint. Nie wymagają decyzji, ale nie są pilne.

## 5. Miniatury na `/oferty`: decyzja prezesa

**Decyzja:** karty pokazują ostre zdjęcie `normal` (1024×768). Miniatura 180×120 (~10 KB) jest rozmytym tłem-podglądem, które pojawia się od razu. Pierwsze 3 karty (pierwszy ekran) ładują się od razu, a pozostałe z `loading="lazy"`. Wszystkie mają `decoding="async"`.

**Liczby** (pomiar 29.12.2026, 9 aktualnych ofert z produkcji):
- Miniatury: łącznie 94 KB (śr. 10 KB). `normal`: łącznie 2,68 MB (śr. 298 KB, od 79 do 454 KB).
- Karta ma ok. 380 px szerokości przy wysokości 176 px. Na telefonie z ekranem o gęstości 2–3× potrzeba 700–1100 px, a miniatura ma 180 px. To 4–6-krotne powiększenie, stąd rozmycie.
- Pierwszy ekran: 3 × ok. 300 KB ≈ 0,9 MB zamiast 30 KB. Reszta (ok. 1,8 MB) pobiera się dopiero przy przewijaniu. Kto nie przewija, ten jej nie pobiera.

**Uzasadnienie:**
- `/oferty` to katalog, a o kliknięciu w ofertę decyduje zdjęcie. Rozmyte zdjęcia obniżają zaufanie i CTR na podstrony ofert, czyli tam, gdzie są formularz i telefon.
- Koszt jest umiarkowany i rozłożony w czasie. Podgląd z miniatury pojawia się natychmiast, więc karta nie jest pusta podczas ładowania, a `lazy` ogranicza transfer do tego, co użytkownik zobaczy.
- Pozostałe warianty:
  - `normal` tylko dla pierwszych N kart: rozmyte karty niżej i niespójny wygląd.
  - Same miniatury: obecny problem.
  - Własne skalowanie, np. Vercel Image Optimization: na Hobby limit się wyczerpał (402) i `unoptimized: true` musi zostać.
- **Ryzyko:** na `/oferty` LCP może teraz wyznaczać zdjęcie pierwszej karty (ok. 300 KB) zamiast nagłówka. Po wdrożeniu trzeba to sprawdzić w PageSpeed Insights (mobile).
  - Jeśli LCP przekroczy 2,5 s, najprostsza korekta to `eager` tylko dla 1 karty na telefonie albo `fetchPriority="high"` dla pierwszej.
  - Trwałe rozwiązanie to plan Pro z Image Optimization albo własny serwis zmniejszający zdjęcia.

## Po merge: koordynator lub właściciel

1. **Włączyć Web Analytics w panelu Vercela** (projekt → Analytics → Enable). Bez tego `<Analytics />` nic nie zbiera. Sprawdzić, czy na Hobby widać zdarzenia własne.
2. Wdrożyć. Potem `/api/sync` (właściciel) albo nocny cron. Strony ofert odświeżą się po `revalidateTag`.
3. Sprawdzić na produkcji:
   - `/favicon.ico`, `/icon.png`, `/apple-icon.png` i `/apple-touch-icon.png` zwracają 200;
   - ikona po dodaniu strony do ekranu głównego iPhone'a;
   - w `/sitemap-oferty.xml` są `<lastmod>`. W buildzie wszystkie 9 ofert ma 18.12.2026, bo tyle zwraca ASARI w `lastUpdated`; to prawdopodobnie zbiorcza edycja w ASARI, warto potwierdzić;
   - Rich Results Test dla jednej oferty (G2);
   - PageSpeed Insights (mobile) dla `/oferty` i jednej oferty, bo zmieniły się karty;
   - nagłówki (`curl -I`): czy nic, co osadza stronę w ramce, nie przestało działać (`X-Frame-Options`).
4. Biuro: poprawić tytuły ofert w ASARI (K3 normalizuje tylko wersaliki) i ofertę zbiorczą Radosty.
5. Ok. 29.03.2027 przyjdzie mailowe przypomnienie o przeglądzie planów ogólnych. Instrukcja jest w `docs/PLANY-OGOLNE-aktualizacja.md`.

## Ryzyka

- **Zdarzenia własne na Hobby** mogą nie być liczone. Leady i kliknięcia nadal mierzą `contact_events` i `leads`.
- **Plan Hobby jest formalnie niekomercyjny.** Opisuje to `docs/HOSTING-OVH-vs-VERCEL.md`.
- **LCP na `/oferty`** po przejściu na ostre zdjęcia. Opis w sekcji 5.
- **K3 i nazwy własne.** Nazwy własne spoza nazwy miejscowości mogą dostać małą literę, np. „wsi aniołów”.
- **Heurystyka „dom ≥ 1000 m²”.** Gdy ASARI nie podaje powierzchni budynku, taką powierzchnię traktujemy jako powierzchnię działki (siedlisko w Farynach).
- **`X-Frame-Options: SAMEORIGIN`** zablokuje osadzanie strony w iframe w innych serwisach. Nie wiemy o takim użyciu.
