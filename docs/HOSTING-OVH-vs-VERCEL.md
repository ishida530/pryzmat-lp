# Hosting www.marzdom.pl: OVH czy Vercel?

Data weryfikacji: 2026-12-28. Panel OVH sprawdzony tylko do odczytu (nic nie zmieniono).

## 1. Co jest wykupione w OVH (stan z panelu)

Lista „Moje oferty i usługi” (9 pozycji):

| Usługa | Typ | Odnowienie |
|---|---|---|
| marzdom.pl | Domena | ręczne, przed 01.04.2028 |
| marzdom.pl | Strefa DNS | automatyczne, 01.04.2028 |
| marzdom.pl | MX Plan (poczta) | – |
| marzdom.pl | **Web Hosting: plan `hosting-free-100m` („Free hosting”)** | ręczne, przed 01.04.2028 |
| hosted-sm256242-1 | Exchange (poczta) | automatyczne, co miesiąc |
| (Zimbra) | Zimbra | automatyczne, 03.09.2027 |
| akaudio.uk | Domena + DNS + MX Plan | automatyczne, 03.09.2027 |

Brak VPS, brak Public Cloud, brak serwerów dedykowanych.

Szczegóły hostingu marzdom.pl:
- Plan: **Free hosting 100 MB**. To darmowy hosting dołączany do domeny, a nie płatny pakiet.
- Zajętość: 0 B / 100 MB (pusty). Bazy danych: 0/0 (plan ich nie przewiduje).
- PHP 5.4 (przestarzały, panel pokazuje ostrzeżenie). Node.js nie jest dostępny.
- Klaster: cluster117, datacenter eu-west-gra (Gravelines, Francja). W DNS jest CNAME `ftp` → cluster017; to rozbieżność, ale bez znaczenia dla decyzji.
- „Moje strony”: jedna pozycja „Website-www”, katalog `www`, 3 domeny, Git wyłączony. Strona nie jest tu obecnie hostowana: www.marzdom.pl wskazuje na Vercel.
- Utworzono: 14.04.2015.

**Wniosek:** w OVH płacisz za domenę i pocztę (Exchange, Zimbra/MX Plan), a nie za hosting, na którym da się uruchomić tę stronę.

## 2. Czy obecny pakiet OVH uruchomi Next.js 14 (SSR/ISR/API)?

**Nie.** Free hosting 100 MB obsługuje tylko statyczne pliki i PHP. Według OVH nadaje się na „prostą stronę wizytówkę” i nie ma bazy danych ([OVH: plan 100M free](https://docs.ovhcloud.com/en/guides/web-cloud/web-hosting/activate-start10m)). Zwykłe hostingi współdzielone OVH (Perso/Pro/Performance) to także PHP. Node.js był tylko w ofercie **Cloud Web**, którą OVH przenosi na nową ofertę ([OVH: runtime w Cloud Web](https://docs.ovhcloud.com/en/guides/web-cloud/web-hosting/manage-runtime-software-applications)). Dla Node.js OVH kieruje teraz na VPS ([OVH: Hosting Node.js](https://www.ovhcloud.com/pl/web-hosting/nodejs-hosting/)).

Jedyna opcja na obecnym pakiecie to statyczny eksport (`output: "export"`). Wtedy **przestałoby działać**:
- formularze kontaktowe: `/api/kontakt`, `/api/kontakt-barczewo`, `/api/lead/[id]/kontakt` (mail SMTP, zapis do Neon, ASARI CRM),
- `/api/sync` (codzienna synchronizacja ofert z ASARI) i cron z `vercel.json`,
- ISR i `revalidateTag`: nowe oferty pojawiałyby się dopiero po ręcznym przebudowaniu i wgraniu strony,
- `/api/zdarzenie` (analityka zdarzeń), `/api/telegram/*`, `/api/diag`,
- dynamiczne `/sitemap-oferty.xml` i `/llms.txt` (trzeba by je generować przy buildzie),
- `opengraph-image` (dynamiczne obrazki podglądu),
- strony ofert `[slug]` dodawane po buildzie (404 do następnego wdrożenia).

Do tego 100 MB może nie wystarczyć na build z obrazkami. W praktyce oznaczałoby to przepisanie strony na gorszą.

## 3. Alternatywy i koszty

| Opcja | Koszt | Co działa | Kto utrzymuje |
|---|---|---|---|
| **Vercel Hobby (teraz)** | 0 zł | wszystko, ale z limitami (np. 5 000 transformacji obrazów/mies., blokada na 30 dni po przekroczeniu) | Vercel |
| **Vercel Pro** | 20 USD/mies. netto (ok. 80 zł; zawiera 20 USD kredytu na zużycie; każde dodatkowe konto programisty to 20 USD) | wszystko, wyższe limity, dokupowanie zużycia, wsparcie e-mail, zgodne z regulaminem | Vercel |
| **OVH VPS-1** (2 vCPU, 4 GB RAM, 40 GB NVMe) | 16,32 zł netto / 20,07 zł brutto miesięcznie | wszystko po konfiguracji (`next start` + Nginx + certyfikat Let's Encrypt + cron systemowy + PM2/Docker) | **ktoś musi administrować serwerem** (aktualizacje, bezpieczeństwo, kopie, monitoring) |
| OVH VPS-2 (4 vCPU, 8 GB) | 30,77 zł netto / 37,85 zł brutto miesięcznie | j.w., zapas na build | j.w. |
| OVH free hosting (statyczny eksport) | 0 zł (już jest) | tylko statyczne strony; formularze, synchronizacja, ISR nie działają | – |

Źródła cen: [Vercel Pricing](https://vercel.com/pricing), [Vercel Hobby plan](https://vercel.com/docs/plans/hobby), [OVH VPS](https://www.ovhcloud.com/pl/vps/).

**Ryzyko regulaminowe Hobby:** regulamin Vercela (pkt 4) mówi, że planu Hobby wolno używać tylko do celów osobistych lub niekomercyjnych: „only use the Services under a Hobby plan for your personal or non-commercial use” ([Vercel Terms](https://vercel.com/legal/terms)). Strona biura nieruchomości to użytek komercyjny. Vercel może zawiesić projekt, a strona i formularze przestaną działać bez ostrzeżenia. Do tego dochodzą wyczerpane limity (HTTP 402 na obrazkach).

## 4. Migracja na OVH VPS: nakład i ryzyka

- **Jednorazowo:** ok. 1–2 dni pracy programisty: konfiguracja serwera, Node 20, reverse proxy, SSL, deploy z GitHuba (GitHub Actions + SSH albo Coolify/Dokku), przeniesienie zmiennych środowiskowych, cron dla `/api/sync`, zmiana DNS www, testy formularzy.
- **Na stałe:** aktualizacje systemu i Node, łatki bezpieczeństwa, monitoring dostępności, kopie zapasowe, odnawianie SSL (automatyczne, ale trzeba pilnować). Bez osoby odpowiedzialnej za serwer to realne ryzyko awarii lub włamania.
- **Tracimy z Vercela:** podglądy wdrożeń (preview), automatyczny CDN na świecie, ochronę DDoS/WAF, rollback jednym kliknięciem, `@vercel/og` (działa też na Node, ale wymaga sprawdzenia), Vercel Analytics i Speed Insights.
- **Wydajność:** VPS w Polsce lub Niemczech jest blisko Neon (Frankfurt), więc dla klientów z Polski szybkość będzie porównywalna. Brak CDN ma małe znaczenie przy lokalnym ruchu. Optymalizacja obrazów działa za darmo na własnym serwerze (Next.js używa `sharp`).
- **Cron:** zamiast `vercel.json` trzeba ustawić systemowy `cron` lub timer, który woła `/api/sync` z tokenem.

## 5. Rekomendacja (dla właściciela)

W OVH opłacana jest domena i poczta. Hosting, który tam jest, to darmowy 100 MB „na wizytówkę” bez Node.js, więc obecna strona (formularze, codzienne pobieranie ofert z ASARI, automatyczne odświeżanie) **nie da się tam uruchomić** bez jej okrojenia. Najprostsze i najbezpieczniejsze rozwiązanie to **przejść na Vercel Pro (ok. 80 zł/mies.)**: nic nie trzeba przenosić, znika ryzyko zablokowania za komercyjne użycie planu darmowego i problem z limitami. Tańszy OVH VPS (ok. 20–38 zł/mies.) ma sens tylko wtedy, gdy programista lub firma IT weźmie stałą odpowiedzialność za serwer (aktualizacje, bezpieczeństwo, kopie). Oszczędność rzędu 40–60 zł miesięcznie łatwo zjada jedna godzina jego pracy. Domenę i pocztę warto zostawić w OVH bez zmian.
