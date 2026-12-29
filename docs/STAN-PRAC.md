# Stan prac — marzdom.pl (aktualizacja: 28.12.2026)

Plik do kontynuacji pracy w nowej sesji. Najpierw przeczytaj ten plik, potem dokumenty z sekcji „Dokumenty”.

## Firma i marka (decyzje właściciela)
- Firma: FIRMA "PRYZMAT" Jerzy Sawczuk, Barczewko 126B, 11-010 Barczewko, NIP 7392248677, REGON 519449899 (CEIDG). Marka/domena: **Marzdom** (www.marzdom.pl, OVH). W kodzie: `COMPANY` i `COMPANY.legal` w `lib/constants.ts`.
- Telefon/WhatsApp: +48 503 397 360. Zgłoszenia: mail z kontakt@marzdom.pl → biuro@marzdom.pl (Vercel `SMTP_TO`). Mama odbiera pocztę biura na telefonie (bez Telegrama).
- Oddzwonienie (jedno w całym serwisie): `COMPANY.callbackPromise` = „Oddzwonimy najpóźniej następnego dnia, zwykle szybciej.”
- Podpis SMS: „biuro Marzdom”, liczba mnoga. Prowizja: „zwykle 3%, ustalana indywidualnie”. Kredyt: „pomoc przy kredycie” (umowa z Notus Finance, brak wpisu KNF — nie pisać „pośrednictwo kredytowe”).
- Paszport działki (decyzja „prezesa”): pełny paszport z przedziałem ceny tylko dla właścicieli (sprzedaż / wycena) z obsługiwanych gmin; kupujący i budujący — rozmowa. Nigdy „można budować”; cena tylko „orientacyjny przedział, nie operat”.
- Fakty dozwolone w treściach: ponad 100 klientów, 10 rekomendacji FB (100%), 1 opinia Google 5/5. **Do wyjaśnienia: rok założenia** — strona mówi 2015 („11 lat”), CEIDG podaje start 05.06.2017.

## Technika
- Next.js 14 App Router, Vercel (team `team_c4DDh6DoeX0ySvhq0Y4nCk1T`, projekt pryzmat-lp, plan **Hobby**), Neon Postgres, ASARI CRM, SMTP OVH.
- Git nie jest w PATH: `"/c/Program Files/Git/cmd/git.exe"`. Gałąź robocza `naprawy-i-dzialki` = `main`; push na `main` = wdrożenie produkcji. Commit message przez `-F - <<'EOF'` w Bash.
- Vercel CLI: `--scope team_c4DDh6DoeX0ySvhq0Y4nCk1T`; preview chronione — testy przez `vercel curl ... --deployment <url>` z `MSYS_NO_PATHCONV=1` (Git Bash psuje ścieżki).
- Zmienne Vercel są typu Secret (`vercel env pull` daje placeholdery). Jest `CRON_SECRET`, SMTP_*; nie ma TELEGRAM_*, ANTHROPIC_API_KEY.
- `next.config.js`: `images.unoptimized: true` — NIE usuwać (limit Image Optimization na Hobby → 402).
- Nie usuwać: `public/google83bdd39ac118dab1.html` (Search Console) i rekordu TXT google-site-verification w DNS OVH.
- ULDK (GUGiK): WAF odrzuca zakodowane przecinki w `result`. MPZP WMS 1.3.0 EPSG:2180: BBOX północ,wschód.
- Połączenie z Neon z komputera lokalnego bywa niestabilne (ponawiać).

## Wdrożone (produkcja)
- Pakiety 1–4: ISR/fra1, sitemap ofert + JSON-LD, Search Console (domena + URL, sitemapy przesłane), „| Marzdom” w tytułach, FAQ /dzialki, llms.txt, liczniki w HTML, pasek Zadzwoń/WhatsApp, pomiar kliknięć (`contact_events`), honeypot.
- Karta zgłoszenia (`/api/kontakt`, `lib/leads/*`): pilność GORĄCY/CIEPŁY/ZIMNY/SPAM, szkic SMS, link „Kontakt nawiązany”, tabela `leads`, lead w ASARI.
- Paszport działki `/dzialki/sprawdz` (`app/api/dzialka`, `lib/geo/*`): ULDK + MPZP + tabela planów ogólnych (e-mapa.net, stan 28.12.2026).
- Commity: 52ff577 (paszport), 9476adc (poprawki z przeglądów, dane CEIDG), bedf0a1 (współrzędne biura z profilu Google).
- Merge 64c1cd1 (zespół SEO, kroki 1–4 planu SEO — szczegóły w `docs/RAPORT-wdrozenia-SEO.md`): lżejsze obrazy (`components/ui/BgImage.tsx`, logo.webp 24 KB), czyszczenie opisów ofert przy odczycie (`lib/listing-text.ts`), /zespol jako ISR z treścią zastępczą, polska 404, sitemap bez Host, `/oferty/{id}` → 308 na adres ze slugiem (usunięte `loading.tsx` w /oferty).
- Merge d0c48cf (zespół zgłoszeń/RODO): cron `/api/cron/zgloszenia` 06:00 UTC (mail kontrolny + poniedziałkowe podsumowanie; `?podglad=1`, `?tydzien=1`, Bearer CRON_SECRET), retencja 12 mies. (`purgeExpired`), `/api/kontakt-barczewo` → 410, /rodo i polityka: odbiorcy, serwery w UE, szyfrowanie, SCC.
- Preview pryzmat-hggan7s4j przetestowany 28.12.2026: strony 200, 404, 308, OG image 200, cron bez auth 401. Lokalny `next build` na Windows pada na OG image (`@vercel/og`, Invalid URL) — na Vercelu (Linux) działa.
- Vercel → Team Settings → Data Preferences: „Improve models with my data” WYŁĄCZONE (28.12.2026, za zgodą właściciela).

- 29.12.2026, main = 79e639c (merge 7ee0a8c zespołu „braki”, szczegóły w `docs/RAPORT-zespol-braki.md`): Vercel Web Analytics (włączone w projekcie przez CLI), ikony strony, plany ogólne sprawdzone 29.12 + przypomnienie mailowe po 90 dniach (`docs/PLANY-OGOLNE-aktualizacja.md`), opisy meta ofert, lastmod, revalidate 6 h, nagłówki bezpieczeństwa, ostre zdjęcia na /oferty. Sprawdzone na produkcji; PageSpeed mobile NIE zmierzony.

## W toku / następne kroki techniczne
- Źródła klientów, wynik zgłoszenia i „Udostępnij ofertę” wdrożone 29.12.2026 (main = 6000eed), opis i lista testów na telefonach: `docs/ZRODLA-klientow.md`. Niesprawdzone: prawdziwe telefony, podgląd linku na FB/WhatsApp, czy FB zachowuje utm, pełna ścieżka zgłoszenia z kanałem i wynikiem na produkcji.
- Telefon wdrożony 29.12.2026: panel pod numerem w nagłówku od 768 px (`components/layout/PhonePanel.tsx`: zadzwoń, kod QR, kopiuj, WhatsApp, „Zamów rozmowę” → `/kontakt?temat=rozmowa`), na telefonie dolny pasek Zadzwoń/WhatsApp. Biuro odbiera zawsze, więc bez logiki godzin. Ceny za m² brak przy domach bez znanej powierzchni budynku albo z działką od 3000 m² (Faryny; `showPriceM2` w `lib/offer-seo.ts`). Niesprawdzone: skan QR prawdziwym telefonem.
- Opisy ofert wdrożone 29.12.2026 (main = aa48af0): akapity, nagłówki i punkty z ASARI bez dopisywania słów (`lib/listing-text.ts`, `lib/listing-layout.ts`, `components/sections/OfferDescription.tsx`, test `npx tsx scripts/test-opisy.ts`). Synchronizacja sama ponawia pobranie opisów bez podziału na linie. Sprawdzone na wszystkich 9 ofertach. Ręczne uruchomienie: `vercel crons run /api/sync`.
- Testowe zgłoszenia (3) usunięte z bazy 29.12.2026.
- Źródła wejść, wynik zgłoszenia i „Udostępnij ofertę”: gałąź `zespol-zrodla`, opis i lista testów na podglądzie w `docs/ZRODLA-klientow.md`.
- Szablony maili wdrożone 29.12.2026 (main = b5905c4): `lib/email/layout.ts`, `lib/leads/client-emails.ts`, opis w `docs/SZABLONY-maili.md`, podgląd `docs/podglad-maili/index.html`. DO ZROBIENIA: test w prawdziwym Gmailu/Outlooku (jedno zgłoszenie ze strony); decyzja o limicie potwierdzeń na ten sam adres e-mail. Worktree `C:\pryzmat\wt-maile` scalony.
- Dysk C: był pełny 29.12.2026 (po skasowaniu `.next` w worktree ok. 385 MB wolnego). Przed buildem sprawdzić miejsce.
- Worktree `C:\pryzmat\wt-braki` (zespol-braki) scalony. Przed usunięciem KAŻDEGO worktree najpierw odłączyć link: `cmd /c rmdir <worktree>\node_modules` (bez /s!), inaczej można skasować node_modules głównego repo.
- ASARI: oferta Radosty ma w tytule 4,31 ha, w danych 7600 m² (do wyjaśnienia przez biuro).
- Produkcja (main = 0850e35) wdrożona i sprawdzona 28.12.2026; po syncu sprawdzić jeszcze (strony 200, `curl -I /zespol` → X-Vercel-Cache HIT, robots.txt bez Host, oferty bez „pryzmatnieruchomosci”, PageSpeed mobile).
- Migracja `db/migracja-retencja-12m.sql` WYKONANA 29.12.2026 w Neon Console (projekt morning-haze-20192856, gałąź main): domyślnie 12 mies., 2 zgłoszenia skrócone, najbliższe usunięcie 28.12.2027, nic nie zostało usunięte.
- Worktree `C:\pryzmat\wt-seo` i `C:\pryzmat\wt-leady` (gałęzie zespol-seo, zespol-leady) są scalone — można usunąć (`git worktree remove`). Nie ruszać `C:/pryzmat/pryzmat-fix`.
- Pozostałe z planu SEO: strony lokalne (K1), podstrony usług (K2), T10, T12, T16, K4, kontrast.
- Do sprawdzenia: czy prowizja przy zarządzaniu najmem też „zwykle 3%” (dziś tak napisane na /zarzadzanie-najmem).

## Do zrobienia przez właściciela / biuro
- Rok założenia (2015 czy 2017).
- Profil Google: przejąć, kategoria „Agencja nieruchomości”, strona www.marzdom.pl (dziś pryzmat.gratka.pl), godziny — instrukcja w `docs/DLA-BIURA-instrukcje-i-tresci.md`.
- Poczta biura na telefonie mamy + kontakt@marzdom.pl jako VIP.
- ASARI: 5 ofert ze starą domeną/stopką, tytuły.
- Dystrybucja Paszportu (posty FB, ulotka) — gotowe teksty w dokumencie dla biura.
- Kliknąć „Kontakt nawiązany” w testowym mailu „[SPAM] … TEST Claude” (weryfikacja linku); testowe wiersze w `leads` (imię „TEST Claude…”) można usunąć.
- Decyzje: analityka (proponowane Vercel Web Analytics), hosting (Hobby niekomercyjny; Cloudflare Workers Paid ~21 zł/mies. — `docs/HOSTING-CLOUDFLARE.md`), domena pryzmatnieruchomosci.pl, treści stron lokalnych.

- RODO: zaakceptować umowę powierzenia w panelu ASARI; zapisać PDF-y DPA (Vercel, Neon, OVH); przegląd /rodo i polityki przez prawnika.

## RODO — regulaminy dostawców (sprawdzone 28.12.2026)
- Vercel: umowa powierzenia (DPA) włączona do regulaminu dla wszystkich planów (ToS §11.1, vercel.com/legal/dpa). UWAGA: na Hobby Vercel może używać „Your Content” do trenowania AI i udostępniać podmiotom trzecim (ToS §3) — wyłączenie w ustawieniach zespołu — WYŁĄCZONE 28.12.2026. Hobby tylko do użytku niekomercyjnego (§4).
- Neon (Databricks): DPA w ramach Databricks MCSA (neon.com/platform-terms), szyfrowanie w spoczynku i w drodze; baza w eu-central-1 (Frankfurt); podprocesor Grafana Labs (USA).
- OVH: podmiot przetwarzający, nie przekazuje danych poza UE (strona OVHcloud „Co to jest RODO?”).
- ASARI: zgodność opiera się na regulaminie + umowie powierzenia, którą administrator zawiera w oprogramowaniu ASARI — sprawdzić w panelu, czy zaakceptowana.

## Dokumenty
- `docs/STRATEGIA-ROZWOJU-AI.md` — strategia i roadmapa.
- `docs/SPEC-paszport-dzialki-i-agent-zgloszen.md` — specyfikacja A/B (prezes).
- `docs/PRZEGLAD-korzysci-funkcji.md`, `docs/PRZEGLAD-copy-funkcji.md` — przeglądy zespołów.
- `docs/PLAN-poprawy-SEO.md`, `docs/SEO-zadania-programisty-marzdom.xlsx` — SEO.
- `docs/DLA-BIURA-instrukcje-i-tresci.md` — instrukcje i gotowe treści dla biura.
- `docs/HOSTING-OVH-vs-VERCEL.md`, `docs/HOSTING-CLOUDFLARE.md` — hosting.
- `docs/paszport-zrodla-danych.md` — źródła danych paszportu.
