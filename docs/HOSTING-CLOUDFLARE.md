# Hosting www.marzdom.pl na Cloudflare (Workers) zamiast Vercel Hobby

Data analizy: 2026-12-28. Wykonano tylko analizę: kodu nie zmieniano, nic nie wdrażano, nie zakładano kont.
Uzupełnia [HOSTING-OVH-vs-VERCEL.md](HOSTING-OVH-vs-VERCEL.md).

## TL;DR (dla właściciela)

- **Regulamin:** Cloudflare pozwala na użytek komercyjny na darmowym planie. W regulaminie nie ma klauzuli „tylko do użytku prywatnego”, jaką ma Vercel Hobby.
- **Czy da się za 0 zł?** Technicznie i prawnie tak, ale **na granicy**. Darmowy plan daje tylko **10 ms czasu procesora na żądanie**, a renderowanie strony Next.js często zużywa więcej. Wtedy odwiedzający widzi błąd 1102. Pewny wariant to **Workers Paid za 5 USD/mies. (ok. 21 zł)**. To nadal 4 razy mniej niż Vercel Pro (20 USD) i bez ryzyka regulaminowego.
- **Nakład pracy programisty:** ok. **16–28 h**. Główne pozycje to upgrade Next.js 14 → 15 (adapter nie wspiera już Next 14), przeniesienie synchronizacji ASARI, poczty i obrazków OG.
- **Rekomendacja:** migracja na Cloudflare w planie Workers Paid (5 USD). Najpierw stawiamy stronę na adresie testowym `*.workers.dev`, potem przełączamy DNS w OVH. Vercel zostaje jako zapas i powrót zajmuje kilka minut. Plan darmowy warto przetestować, ale nie warto na nim polegać.

---

## 1. Regulamin: czy użytek komercyjny jest dozwolony

- W [Cloudflare Self-Serve Subscription Agreement](https://www.cloudflare.com/terms/) (aktualizacja 2025-09-12) **nie ma zakazu komercyjnego użycia usług darmowych**. Dla porównania Vercel Hobby dopuszcza wyłącznie użytek niekomercyjny.
- Pkt 2.6: z usług darmowych korzysta się, dopóki Cloudflare ich nie wyłączy „według własnego uznania”, a Cloudflare nie ponosi za nie odpowiedzialności. To standard, ale nie ma żadnej gwarancji (SLA).
- Pkt 2.2.1(a) zakazuje rejestrowania usług „w imieniu osoby trzeciej”. **Konto powinien więc założyć właściciel firmy na swój e-mail**, a programista dostaje dostęp jako członek konta.
- Pkt 2.2.1(h) zakazuje zbierania danych kart płatniczych na darmowych usługach. Strony nie dotyczy, bo nie przyjmuje płatności.
- [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) też nie ogranicza użytku komercyjnego.

## 2. Limity darmowego planu a ta strona

Źródło: [Workers limits](https://developers.cloudflare.com/workers/platform/limits/).

| Zasób | Free | Paid (5 USD/mies.) | Ta strona |
|---|---|---|---|
| Żądania | 100 000 / dobę (potem błąd 1027) | 10 mln / mies. w cenie | Lokalne biuro ma ok. 1–5 tys. żądań dziennie, z botami do ~20 tys. **OK** |
| CPU na żądanie | **10 ms** (HTTP i Cron) | do 5 min (domyślnie 30 s) | **Główne ryzyko.** SSR Next.js przez OpenNext zużywa zwykle kilkadziesiąt ms CPU. Na forum zgłaszano 60–120 ms przy prostym route handlerze ([wątek](https://answeroverflow.com/m/1361751268795617320)), a przekroczenie kończy się [błędem 1102](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-1xxx-errors/error-1102/). Czekanie na fetch i bazę nie liczy się do CPU. |
| Rozmiar Workera | 64 MiB nieskompresowany (Free i Paid) | 64 MiB | OK. Dawny limit 3 MiB dla Free już nie obowiązuje. |
| Subrequesty (fetch, zapytania do Neon) na żądanie | **50** | 10 000 | Strony są OK. **/api/sync przy pełnej synchronizacji (~140 ofert) przekroczy limit.** |
| Cron Triggers | 5 na konto, maks. 15 min | 1000 | Potrzebny 1. **OK** |
| Pamięć | 128 MB | 128 MB | OK |
| Pliki statyczne | 20 000 plików, 25 MiB na plik | 100 000 | `public/` ma 6,9 MB. **OK** |

Cache ISR (źródła: [OpenNext caching](https://opennext.js.org/cloudflare/caching), [R2](https://developers.cloudflare.com/r2/pricing/), [D1](https://developers.cloudflare.com/d1/platform/pricing/), [Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/)):

| Element | Do czego | Darmowy limit | Wystarczy? |
|---|---|---|---|
| R2 (incremental cache) | Przechowuje wygenerowane strony i dane z `unstable_cache`/fetch | 10 GB, 1 mln zapisów i 10 mln odczytów / mies. | Tak, z dużym zapasem. Uwaga: włączenie R2 w panelu może wymagać podpięcia karty, choć opłata wynosi 0. Do sprawdzenia przy zakładaniu konta. |
| D1 (tag cache) | Obsługa `revalidateTag("listings")` | 5 mln odczytów i 100 tys. zapisów / dobę | Tak |
| Durable Objects (kolejka rewalidacji) | Rewalidacja czasowa `revalidate = 1800` | Dostępne na Free (backend SQLite): 100 tys. żądań / dobę | Tak |
| KV | Odradzane przez OpenNext (spójność ewentualna) | – | Nie używać |

**Wniosek:** wszystko poza limitem CPU mieści się w darmowym planie z zapasem. Limit 10 ms CPU to realne zagrożenie dla stron renderowanych w Workerze: pierwsze wejście po rewalidacji, `/zespol` (force-dynamic), formularze i OG. Strony podawane z cache (R2) zużywają mniej CPU, ale nawet wtedy działa logika routingu Next.js. Tego nie da się rozstrzygnąć bez testu na koncie Free. Mierzy się to w panelu Workers → Metrics → CPU time (p50/p99).

## 3. Adapter @opennextjs/cloudflare

Źródła: [opennext.js.org/cloudflare](https://opennext.js.org/cloudflare), [Get started](https://opennext.js.org/cloudflare/get-started).

- **Wersje Next.js:** wspierane są Next 16 (wszystkie wersje) i najnowsza minor Next 15. **Next 14 nie jest wspierany** (EOL). Trzeba więc zrobić **upgrade do Next 15 (lub 16) i React 19**. Starsze wersje adaptera obsługiwały Next 14, ale nie dostają już poprawek bezpieczeństwa, więc nie polecam tej drogi.
- Stare `@cloudflare/next-on-pages` (Cloudflare Pages) jest zastąpione przez OpenNext na Workers. **Nie używać Pages.**
- **Wspierane:** App Router, Route Handlers, SSG/SSR, ISR, middleware (projekt go nie ma), `after`, PPR. Jest też optymalizacja obrazów przez Cloudflare Images, ale projekt ma `images.unoptimized: true`, więc jej nie potrzeba.
- **`revalidateTag` / `unstable_cache` / fetch z `tags`:** działają przy konfiguracji z R2 (incremental cache) + D1 (tag cache) + Durable Object (kolejka). Minimalny `open-next.config.ts` z dokumentacji:
  ```ts
  import { defineCloudflareConfig } from "@opennextjs/cloudflare";
  import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";
  import doQueue from "@opennextjs/cloudflare/overrides/queue/do-queue";
  import d1NextTagCache from "@opennextjs/cloudflare/overrides/tag-cache/d1-next-tag-cache";
  export default defineCloudflareConfig({ incrementalCache: r2IncrementalCache, queue: doQueue, tagCache: d1NextTagCache });
  ```
  Do tego potrzebne są bindingi w `wrangler.jsonc`: `NEXT_INC_CACHE_R2_BUCKET`, `NEXT_CACHE_DO_QUEUE`, `NEXT_TAG_CACHE_D1`, `WORKER_SELF_REFERENCE` oraz tabela `revalidations` w D1. Wszystko w darmowych limitach.
- **Edge runtime nie jest wspierany:** trzeba usunąć `export const runtime = "edge"` (dokumentacja, krok 9). W tym repo dotyczy to `app/api/og/route.tsx` i `app/opengraph-image.tsx`.
- **`next/og`:** strona adaptera go nie opisuje. Działa w runtime Node (WASM resvg/yoga), ale generowanie obrazka zużywa dużo CPU, więc na planie Free (10 ms) praktycznie na pewno przekroczy limit.
- **Wymagania:** flagi `nodejs_compat` i `global_fetch_strictly_public`, `compatibility_date` ≥ 2025-05-05 (zalecane w [troubleshooting](https://opennext.js.org/cloudflare/troubleshooting)), Wrangler ≥ 3.99.
- **Klienci bazy per żądanie:** błąd „Cannot perform I/O on behalf of a different request” pojawia się, gdy klient DB jest globalny. `neon()` z `@neondatabase/serverless` działa po HTTP (fetch) i zwykle nie sprawia tego problemu, ale trzeba to sprawdzić w `lib/neon.ts`.

## 4. Co w TYM kodzie trzeba zmienić

| # | Obszar / pliki | Problem na Workers | Zmiana | Nakład |
|---|---|---|---|---|
| 1 | `package.json`, wszystkie strony i route z `params` (`app/oferty/[slug]/page.tsx`, `app/poradnik/[slug]/page.tsx`, `app/poradnik/[slug]/opengraph-image.tsx`, `app/api/lead/[id]/kontakt/route.ts` i inne) | Adapter wymaga Next 15+ | Upgrade do `next@15`, `react@19`, `eslint-config-next@15`. `params`/`searchParams` stają się Promise (`await params`). Trzeba sprawdzić zgodność `next-mdx-remote` 6, `react-hook-form`, `lucide-react` z React 19. W Next 15 fetch nie jest domyślnie cache'owany, ale `lib/neon.ts` ustawia `next.revalidate/tags` jawnie, więc zachowanie się nie zmieni. Wymaga pełnego testu regresji. | 4–8 h |
| 2 | Nowe pliki: `wrangler.jsonc`, `open-next.config.ts`, `.dev.vars`, `public/_headers`; skrypty `preview`/`deploy`; `.gitignore` (`.open-next`) | – | `npx @opennextjs/cloudflare migrate`, konfiguracja R2/D1/DO, przeniesienie zmiennych środowiskowych (sekretów) z Vercel do Cloudflare (`wrangler secret put`), CI (Cloudflare Workers Builds z GitHub albo GitHub Actions). | 3–5 h |
| 3 | `app/api/og/route.tsx`, `app/opengraph-image.tsx`, `lib/og-article.tsx` | `runtime = "edge"` nie jest wspierany; duże zużycie CPU | Usunąć `runtime = "edge"`. Obraz główny i obrazy artykułów generować **statycznie przy buildzie** (bez `force-dynamic`, z `generateStaticParams`) albo zastąpić je plikami PNG w `public/`. Dynamiczne `/api/og` tylko na planie Paid. | 2–3 h |
| 4 | `lib/leads/mailer.ts`, `app/api/kontakt/route.ts`, `app/api/kontakt-barczewo/route.ts` (nodemailer → `ssl0.ovh.net`) | Workers mają gniazda TCP (`connect()`), blokują tylko port 25 ([TCP sockets](https://developers.cloudflare.com/workers/runtime-apis/tcp-sockets/)). Porty 465/587 do OVH są dozwolone. Według README nodemailer (od wersji 10.x) jego build ESM działa na Workers z `nodejs_compat`, ale bez `rejectUnauthorized:false`. `node:tls` jest w Workers wspierany tylko częściowo. | Wariant A: zostawić nodemailer i **przetestować** wysyłkę przez OVH na porcie 465 (`SMTP_SECURE=true`). Wariant B (jeśli A zawiedzie): [worker-mailer](https://socket.dev/npm/package/worker-mailer) (SMTP po `connect()`), API ta sama skrzynka OVH. Wariant C: [Cloudflare Email Service](https://developers.cloudflare.com/changelog/post/2026-11-24-email-sending-workers-free/). Na planie Free wysyła tylko na **zweryfikowane adresy** (powiadomienie do biura tak). **Autoodpowiedź do klienta** (`kontakt/route.ts`, `to: payload.email`) wymaga Workers Paid albo SMTP OVH. | 2–4 h |
| 5 | `lib/leads/token.ts`, `app/api/kontakt/route.ts` (`createHmac`, `timingSafeEqual`, `randomUUID` z `crypto`) | `crypto` jest wspierany w `nodejs_compat` ([Node.js APIs](https://developers.cloudflare.com/workers/runtime-apis/nodejs/)) | Prawdopodobnie bez zmian, ewentualnie import `node:crypto`. Do testu. | 0,5 h |
| 6 | `lib/blog.ts` (`fs.readFileSync`, `process.cwd()/content/blog`), `app/poradnik/*` | W Workerze `fs` jest wirtualny: pliki `content/blog` nie trafiają do bundla. Działa tylko render przy buildzie. | Zapewnić, że `/poradnik/[slug]` jest w pełni statyczny (`generateStaticParams` + `dynamicParams = false`), albo przy buildzie generować `content/blog.json` i importować go zamiast `fs`. | 1–2 h |
| 7 | `app/api/sync/route.ts` + `vercel.json` (`crons`) | (a) Na Free limit 50 subrequestów na wywołanie: pełna synchronizacja ~140 ofert z ASARI + zapytania do Neon go przekroczy. Codzienna przyrostowa zmieści się przy kilku-kilkunastu zmianach. (b) Na Free 10 ms CPU dla Cron. Czekanie (`delay` 3,5 s, fetch) się nie liczy, ale mapowanie i serializacja już tak. (c) OpenNext nie obsługuje `crons` z `vercel.json`. Cron Trigger wymaga własnego wrappera Workera z handlerem `scheduled`. | **Rekomendacja:** przenieść cron do **GitHub Actions** (już używanego przez seo-agent): workflow codziennie o 04:00 UTC wywołuje `curl -H "Authorization: Bearer $CRON_SECRET" https://www.marzdom.pl/api/sync`. Na planie Paid to wystarcza. Na Free trzeba podzielić sync na partie (`?offset=`) albo uruchamiać logikę synchronizacji w samym GitHub Actions (skrypt `tsx` zapisuje do Neon), a stronie zlecić tylko `revalidateTag`. `maxDuration` usunąć (to opcja Vercela). | 2–4 h |
| 8 | `app/api/telegram/*`, `app/api/zdarzenie`, `app/api/lead/[id]/kontakt`, `app/api/diag` | Zwykłe fetch/Neon, czyli OK. Zmienić URL webhooka Telegrama, jeśli zawiera domenę Vercela. | Test | 1 h |
| 9 | `next-sitemap` (postbuild) | Generuje pliki do `public/` przy buildzie. OpenNext uruchamia `next build`, więc postbuild powinien zadziałać, ale trzeba sprawdzić, czy pliki trafiają do assets. | Test | 0,5 h |
| 10 | `@anthropic-ai/sdk`, `scripts/` | Działa tylko w GitHub Actions, nie dotyczy hostingu | – | 0 |
| 11 | Testy end-to-end, DNS, monitoring | – | Formularze, oferty, rewalidacja po sync, OG, sitemap, Search Console | 2–3 h |

**Razem: ok. 16–28 h** (jedna osoba znająca Next.js). Najwięcej niepewności niesie upgrade do Next 15 i poczta.

## 5. Alternatywy dopuszczające komercję

| Opcja | Koszt | Next 14 bez upgrade? | Uwagi |
|---|---|---|---|
| **Cloudflare Workers Paid** | 5 USD/mies. | nie (Next 15+) | Pewny wariant tej analizy: brak limitu 10 ms, poczta do dowolnego odbiorcy przez Email Service |
| Netlify Free | 0 zł (300 kredytów/mies.) | **tak** (adapter OpenNext obsługuje Next ≥ 13.5, ISR i rewalidację po tagach: [docs](https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/)) | Każdy deploy produkcyjny kosztuje 15 kredytów (maks. ~20 deployów/mies., a seo-agent publikuje artykuły). Transfer 20 kredytów/GB. Po wyczerpaniu kredytów strona może zostać wstrzymana do końca miesiąca. Na [stronie cennika](https://www.netlify.com/pricing/) nie ma wprost zakazu komercji, ale przed wyborem trzeba to potwierdzić w ToS. Nodemailer działa (pełny Node). Najmniej zmian w kodzie (ok. 4–8 h). |
| OVH VPS-1 | ok. 20 zł brutto/mies. | tak | Pełny Node, ale ktoś musi administrować serwerem (zob. HOSTING-OVH-vs-VERCEL.md) |
| Render / Railway / Fly.io | Render Free usypia usługę (cold start kilkadziesiąt s). Railway i Fly nie mają już trwałego darmowego planu (ok. 5 USD/mies.). | tak (kontener `next start`) | Nie analizowano szczegółowo. Bez CDN-owego ISR wszystko renderuje jeden serwer. |
| Vercel Pro | 20 USD/mies. | tak | Zero pracy, ale to koszt, którego właściciel nie chce |

## 6. Ryzyka

1. **Limit CPU 10 ms (Free):** losowe błędy 1102 przy renderowaniu, OG i formularzach. Mitygacja: Workers Paid 5 USD albo test obciążenia przed przełączeniem DNS.
2. **Upgrade Next 15 / React 19:** możliwe regresje (async `params`, biblioteki). Mitygacja: osobna gałąź i podgląd na `*.workers.dev`.
3. **Poczta:** zgubione zapytania od klientów to najdroższy błąd. Mitygacja: telefon/Telegram już dostaje powiadomienie (`lib/telegram`). Po migracji trzeba wysłać testowy formularz i monitorować logi.
4. **Cold start:** izolaty Workers startują w ms. Duży bundle Next.js może dodać ~100–300 ms przy pierwszym żądaniu, ale i tak jest szybciej niż usypiające się Render Free.
5. **Region:** Workers działają w najbliższym PoP (Warszawa), a Neon stoi zapewne w eu-central (Frankfurt), co daje kilka zapytań po ~20 ms. Porównywalnie z Vercel fra1. Strony z cache R2 nie odpytują bazy.
6. **Debugowanie:** logi przez `wrangler tail` / Workers Logs. Środowisko jest mniej „Next-owe” niż Vercel. Nowe wersje Next czasem wyprzedzają adapter.
7. **Utrzymanie:** aktualizacje `@opennextjs/cloudflare` i Wrangler kilka razy w roku. Free bez SLA, Cloudflare może zmienić warunki.
8. **Konto:** zakłada właściciel (regulamin 2.2.1(a)). Jeśli R2 tego wymaga, podpina kartę, ale przy tych limitach opłata wynosi 0.

## 7. Plan migracji z możliwością powrotu

1. **Przygotowanie (bez wpływu na produkcję):** gałąź `cloudflare`, upgrade do Next 15 i zmiany z pkt 4. Deploy na `marzdom.<konto>.workers.dev`. Testy: oferty, działki, rewalidacja po `/api/sync`, formularze (wysyłka do biura i autoodpowiedź), OG, sitemap, metryki CPU w panelu.
2. **Równoległość:** Vercel działa dalej bez zmian. Cron synchronizacji odpalać tylko w jednym miejscu, żeby nie dublować powiadomień Postfly i Telegram.
3. **DNS w OVH (domena zostaje w OVH, poczta MX bez zmian):**
   - Nie trzeba przenosić strefy DNS do Cloudflare. Wystarczy dodać do Workera **Custom Domain** dla `www.marzdom.pl` (Cloudflare poda rekord CNAME/weryfikację). Uwaga: Custom Domain na Workers zwykle wymaga strefy w Cloudflare. Bez tego zostaje „partial (CNAME) setup”, dostępny tylko na planach płatnych domeny. W praktyce **najprostsze jest przeniesienie samych serwerów DNS (NS) domeny do Cloudflare (Free DNS)**. Przed zmianą NS trzeba w Cloudflare odtworzyć **wszystkie** rekordy z OVH (MX, SPF/TXT, DKIM, autodiscover, CNAME poczty), żeby nie przerwać poczty.
   - Przed przełączeniem obniżyć TTL rekordów `www` i apex w OVH do 300 s (dzień wcześniej).
   - Apex `marzdom.pl` przekierować 301 na `www` (reguła Redirect w Cloudflare).
4. **Przełączenie:** zmienić rekordy `www`/apex (albo NS) i obserwować przez 48 h: błędy 1102/5xx, formularze, Search Console.
5. **Powrót:** przywrócić w DNS poprzedni rekord dla `www` (CNAME `cname.vercel-dns.com`) i apex (A `76.76.21.21`, według aktualnej konfiguracji w Vercel). Przy TTL 300 s strona wraca na Vercel w kilka minut. Projekt i domenę w Vercel trzymać co najmniej miesiąc po migracji.
6. **Po stabilizacji:** wyłączyć cron w `vercel.json` (albo usunąć projekt w Vercel).

## Rekomendacja

Cloudflare rozwiązuje problem regulaminu (komercja dozwolona). **Pewne działanie zapewnia plan Workers Paid za 5 USD/mies. (~21 zł)**, czyli 4 razy taniej niż Vercel Pro. Jednorazowy koszt to ok. 16–28 h pracy programisty. Darmowy plan Free można przetestować na adresie testowym. Jeśli metryki CPU pokażą, że strona mieści się w 10 ms, a synchronizacja przejdzie do GitHub Actions, koszt spada do 0 zł, ale bez gwarancji, że przy następnej zmianie strony limit nie zacznie przeszkadzać. Jeśli właściciel chce **0 zł i minimum zmian w kodzie**, alternatywą jest **Netlify Free** (Next 14 bez upgrade). Ma jednak limit kredytów i trzeba potwierdzić w regulaminie zgodę na komercję.
