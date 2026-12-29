# Skąd przychodzą klienci

Pomiar bez cookies, bez piksela i bez zmian w strukturze bazy.

## Jak to działa
1. Przy pierwszym wejściu `lib/entry-channel.ts` ustala kanał i trzyma go w pamięci otwartej strony. Przejścia między podstronami go nie zmieniają, a odświeżenie lub nowa karta ustala go od nowa.
2. Reguły i zamknięta lista: `lib/traffic-source.ts`. Najpierw znane `utm_source`/`utm_medium`, potem dokładna nazwa domeny odsyłającej. Własna domena i wewnętrzne `utm_source=poradnik` nic nie ustalają. Brak danych = „Nieustalone”.
3. Formularze wysyłają `kanal` do `/api/kontakt` i `/api/dzialka`, a kliknięcia telefonu i WhatsApp do `/api/zdarzenie`. Serwer przepuszcza tylko kody z listy, a błąd źródła nie blokuje zgłoszenia.
4. Zapis: `leads.payload.kanal` oraz `contact_events.source` (tylko tel/WhatsApp). `leads.source` to nadal nazwa formularza.
5. Widać to na karcie zgłoszenia („Skąd trafił”) i w poniedziałkowym raporcie („Skąd przyszli klienci”). Stare wpisy liczą się jako „Nieustalone”.

| Link | Kanał |
|---|---|
| `utm_source=facebook&utm_medium=grupa` / `profil` / inne | Facebook – grupa / profil / (inne) |
| `utm_source=google&utm_medium=wizytowka` | Google – wizytówka |
| `utm_source=ulotka&utm_medium=qr` | Ulotka QR |
| `utm_source=udostepnienie&utm_medium=telefon, kopia, facebook, whatsapp, email` | Udostępnienie oferty – … |

Nowy kanał: dopisać kod i nazwę w `CHANNEL_LABEL`, regułę w `channelFromUtm` i przypadek w testach. Istniejących kodów nie zmieniać, bo są w bazie.

## Wynik zgłoszenia
Link „Kontakt nawiązany” po zapisaniu kontaktu pokazuje: Spotkanie, Umowa, Nic z tego (`brak`), Nieaktualne, Cofnij wynik. Zapis tylko przez POST z tokenem. `contacted_at` ustawia się raz. „Umowa” wymaga potwierdzenia, bo wyłącza automatyczne usuwanie danych (`purgeExpired`).

## „Udostępnij ofertę” (`components/sections/ShareOffer.tsx`, `lib/share.ts`)
- Telefon: menu systemowe. Komputer, brak menu systemowego albo jego błąd: Kopiuj link, Facebook, WhatsApp, E-mail. Zamknięcie menu przez klienta niczego nie pokazuje.
- Adres: `COMPANY.website` + slug + oznaczenie udostępnienia. Nigdy z paska przeglądarki.
- Udostępnienie przez klienta ma `utm_source=udostepnienie`, także na Facebooku. `facebook/grupa` i `facebook/profil` są zarezerwowane dla wpisów biura.
- Biuro: `www.marzdom.pl/oferty#biuro` dokłada do menu dwa gotowe wpisy (grupa, profil). To wygoda, a nie zabezpieczenie.
- Oferta sprzedana lub nieaktualna: bez przycisku. Zarezerwowana: z dopiskiem w tekście.
- `wa.me/?text=` (udostępnienie) nie liczy się jako kontakt z biurem; `wa.me/<numer>` tak.

## Ograniczenia
- Pełne przeładowanie gubi źródło, więc linki wewnętrzne muszą być przez `next/link`, nie zwykłe `<a href="/…">`.
- Telefon z menu systemowego nie mówi stronie, którą aplikację wybrał klient.
- Wejście z wizytówki Google bez końcówki wygląda jak zwykła wyszukiwarka.
- Aplikacje często nie przekazują domeny odsyłającej, stąd „Nieustalone”.
- `/api/zdarzenie` jest otwarty: kliknięcia można sztucznie zawyżyć.
- Wyłączony formularz Barczewo (`/api/kontakt-barczewo`, 410) nie wysyła kanału. Dopisać przy ponownym włączeniu.

## Testy
`npx tsx scripts/test-zrodla.ts` (baza udawana, nic nie wychodzi do sieci) i `npx tsx scripts/podglad-maili.ts`.

Na podglądzie Vercela sprawdzić ręcznie:
1. Oferta na iPhonie i Androidzie: „Udostępnij ofertę” → WhatsApp i Messenger, czy link ma podgląd ze zdjęciem.
2. Udostępnić przez „Facebook” (widoczność „Tylko ja”), kliknąć wpis i sprawdzić, czy w adresie zostało `utm_…`. `og:url` jest bez utm; gdyby Facebook podstawiał adres kanoniczny, wejścia pokażą się jako „Facebook (inne)”.
3. To samo w przeglądarce wbudowanej w aplikację Facebooka.
4. Jedno zgłoszenie testowe z `?utm_source=facebook&utm_medium=grupa`: karta z „Skąd trafił: Facebook – grupa”, mail do klienta bez źródła. Podgląd może korzystać z produkcyjnej bazy, poczty i ASARI, więc wpisać „TEST” i potem usunąć.
5. Link z karty: kontakt → Spotkanie → Umowa (potwierdzenie) → Cofnij. Link w mailu prowadzi na produkcję, więc na podglądzie podmienić domenę w adresie.
6. `/api/cron/zgloszenia?podglad=1&tydzien=1` (nagłówek z CRON_SECRET): sekcja źródeł, bez wysyłki.
