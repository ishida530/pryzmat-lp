# Plany ogólne gmin w Paszporcie działki: jak aktualizować tabelę

Paszport działki (`/dzialki/sprawdz`) pokazuje status planu ogólnego gminy z **ręcznej** tabeli
`lib/geo/plany-ogolne.ts` (`GENERAL_PLANS`). Nikt jej nie odświeża automatycznie, więc bez przeglądu
Paszport poda stare dane.

## Kiedy

- Co najmniej raz na kwartał. Gdy od `GENERAL_PLANS_CHECKED_AT` minie ponad 90 dni
  (`GENERAL_PLANS_MAX_AGE_DAYS`), poniedziałkowe podsumowanie tygodnia (mail z `/api/cron/zgloszenia`)
  ma sekcję „Przypomnienie: sprawdź plany ogólne gmin” z linkami do wszystkich gmin. Temat maila ma wtedy dopisek „sprawdź plany ogólne”.
- Od razu, gdy biuro usłyszy, że gmina uchwaliła plan (szczególnie Stawiguda i Purda).

## Jak (ok. 15 minut)

1. Otwórz każdy link `sourceUrl` z tabeli (format `https://e-mapa.net/plan_ogolny/{teryt}-{nazwa}`,
   np. `281411-stawiguda`). Na stronie są pola: Status, Data uchwalenia, Sygnatura uchwały, Data publikacji,
   Data wejścia w życie, Dziennik urzędowy.
2. Porównaj z wpisem gminy w `GENERAL_PLANS`:
   - **Status „Obowiązujący”** → `status: "obowiazuje"`, w `summary` data wejścia w życie, sygnatura i data uchwały,
     pozycja w Dz. Urz. Woj. Warm.-Maz. (wzór: wpis Barczewa).
   - **Uchwalony, ale jeszcze nie obowiązuje** (jest uchwała, brak daty wejścia w życie) → `status: "uchwalony"`,
     w `summary` sygnatura i data uchwały oraz zdanie, że plan czeka na publikację lub wejście w życie.
   - **„w opracowaniu” / „brak projektu”** → zostaje `status: "do_sprawdzenia"` z dotychczasowym zdaniem
     („Według zestawienia serwisu e-mapa.net …”). Popraw tylko etap, jeśli się zmienił.
   - Wątpliwości (strona nie działa, dane sprzeczne) → zostaw `do_sprawdzenia`; można sprawdzić BIP gminy
     albo Dziennik Urzędowy Województwa Warmińsko-Mazurskiego.
3. Zmień `GENERAL_PLANS_CHECKED_AT` na dzisiejszą datę (`DD.MM.RRRR`) i datę w komentarzu na górze pliku.
   **Tylko po sprawdzeniu wszystkich gmin.** Ta data trafia do Paszportu i zastrzeżenia („według stanu z dnia …”).
4. Nowa gmina: dopisz ją w `GMINY`, w `GENERAL_PLANS` i w `parcelFormSchema` (`lib/schemas.ts`, pole `gmina`).
5. `npx tsc --noEmit`, commit, wdrożenie. Przypomnienie w mailu zniknie samo przy następnym raporcie.

## Stan z ostatniego sprawdzenia (29.12.2026)

| Gmina | Status na e-mapa.net | Uwagi |
|---|---|---|
| Barczewo | Obowiązujący od 27.05.2026 | XXVII(238)2026, Dz. Urz. 2026 poz. 1997 |
| Dywity | Obowiązujący od 10.11.2026 | XXX/207/26, poz. 3111 |
| Jonkowo | Obowiązujący od 26.09.2026 | XXXVI/198/2026, poz. 3521 |
| Gietrzwałd | Obowiązujący od 22.08.2026 | XXXV/253/2026, poz. 3071 |
| Olsztyn | Obowiązujący od 03.07.2026 | XXVI/373/26, poz. 2447 |
| Jeziorany | Obowiązujący od 09.09.2026 | XXVII/174/26, poz. 3188 |
| Stawiguda | w opracowaniu | pola uchwały puste; w BIP projekt (wersja I do zaopiniowania) |
| Purda | brak projektu | pola puste, powierzchnia planu 0 ha |

Ustawowy termin uchwalenia planów ogólnych minął 31.08.2026, więc w Stawigudzie i Purdzie zmiana może przyjść w każdej chwili.
