# Integracja ze zgłoszeniami i ofertami w ASARI

Stan: 29.12.2026, gałąź `feat/asari-integracja`, niewdrożone.

## 1. Zgłoszenia jako szkice (`lib/leads/asari.ts`)

Wyłącznik: `ASARI_SZKICE=1`. Bez niego do ASARI trafia sam kontakt, jak dotąd.

| Zgłoszenie | W ASARI powstaje |
|---|---|
| Kupujący: pyta o ofertę albo podał rodzaj nieruchomości | robocze poszukiwanie (`createSeeker`) |
| Sprzedający: mieszkanie, dom, działka | robocza oferta (`createListing`) |
| Wynajem, „inne”, właściciel tylko sprawdza wartość | sam kontakt |
| Spam | nic |

- Treść sprzedającego idzie do notatki prywatnej (`privateDescription`), nie do opisu publicznego.
- ASARI odrzuci szkic → powstaje zwykły kontakt. ASARI nie odpowie → nie ponawiamy (groziłby duplikat).
- Mail do biura i tabela `leads` działają niezależnie od ASARI.

### Test przed włączeniem (za zgodą biura)
Dokumentacja ASARI nie podaje pól obowiązkowych, więc trzeba sprawdzić na koncie:
1. Wysłać po jednym zgłoszeniu „TEST” kupującego i sprzedającego z `ASARI_SZKICE=1`.
2. W panelu sprawdzić: status roboczy, treść w dobrym polu, notatka niewidoczna publicznie, brak eksportu na portale.
3. Jeśli powstał sam kontakt, w logach jest `[ASARI lead] … odrzucone; pola: …` — brakuje tych pól (możliwe: lokalizacja).
4. Biuro usuwa rekordy testowe. Dopiero potem `ASARI_SZKICE=1` w Vercelu.

Razem z włączeniem dopisać w `/rodo`, że do ASARI trafia także treść zgłoszenia (akceptuje właściciel).

## 2. Kontrola ofert (`lib/listing-audit.ts`)

Dołączana do porannego maila biura: w poniedziałek wszystkie oferty, w inne dni zmienione w ostatniej dobie.
Sprawdza: prowizję, cenę, powierzchnię w tytule, przeznaczenie działki, zdjęcia (min. 5), opis (min. 300 znaków).
Umów nie sprawdza (decyzja z 29.12.2026).

Ręcznie, tylko odczyt: `npx tsx --env-file=.env.local scripts/kontrola-ofert.ts`

Testy (udawana sieć): `npx tsx scripts/test-asari.ts`
