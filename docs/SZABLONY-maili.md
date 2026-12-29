# Szablony maili

Podgląd wszystkich: otwórz `docs/podglad-maili/index.html` w przeglądarce (dane fikcyjne, wersja na komputer, telefon i tekstowa).

| Mail | Kiedy | Kod |
|---|---|---|
| Klient: potwierdzenie zgłoszenia | formularz kontaktowy, gdy podano poprawny e-mail (nie dla SPAM) | `contactConfirmation` w `lib/leads/client-emails.ts` |
| Klient: potwierdzenie zgłoszenia działki | `/dzialki/sprawdz`, jak wyżej | `parcelConfirmation` w `lib/leads/client-emails.ts` |
| Biuro: karta zgłoszenia | każde zgłoszenie | `cardHtml` / `cardText` w `lib/leads/emails.ts`, sekcja Paszportu w `lib/geo/paszport.ts` |
| Biuro: mail kontrolny i podsumowanie tygodnia | cron `/api/cron/zgloszenia` | `reportHtml` / `reportText` w `lib/leads/report.ts` |

Wspólny wygląd (nagłówek, stopka, przyciski, tabele, kolory): `lib/email/layout.ts`. Dane firmy: `COMPANY` w `lib/constants.ts`.

## Po każdej zmianie
`npx tsx scripts/podglad-maili.ts` odświeża podglądy i uruchamia testy (wstrzykiwanie HTML, numery telefonów, rozmiar poniżej 100 KB). Niczego nie wysyła. Źródła wejść, wynik zgłoszenia i raport: `npx tsx scripts/test-zrodla.ts`.

## Zasady
- Dane od ludzi i z rejestrów zawsze przez `escapeHtml`, adresy przez `link` / `buttons` (`safeHref`). Parametry `...Html` przyjmują gotowy HTML.
- Klientowi NIE powtarzamy wolnego tekstu z formularza, a telefon skracamy do 3 cyfr: adres mógł wpisać ktoś obcy. Imię pokazujemy tylko, gdy to jedno słowo z liter.
- Pełny paszport działki zapowiadamy tylko, gdy pozwala na to `fullPassportFor`. Teksty „co dalej” (`parcelNextStep`) i „nie znaleziono” (`parcelMissingNote`) są wspólne ze stroną.
- Każda zmiana treści w HTML musi trafić też do wersji tekstowej.
- Układ na tabelach, style inline, obrazy PNG. Logo: `public/images/email-logo.png` — nie usuwać ani nie zmieniać nazwy, bo korzystają z niego także maile już wysłane.
