/**
 * Testy źródeł wejść, linków udostępniania, wyniku zgłoszenia i raportu (docs/ZRODLA-klientow.md).
 * Uruchomienie: npx tsx scripts/test-zrodla.ts
 * Baza jest udawana (podstawiony fetch): nic nie wychodzi do sieci, nic nie jest wysyłane.
 */
import assert from "node:assert/strict";
import { NextRequest } from "next/server";

process.env.DATABASE_URL = "postgresql://test:test@localhost/test";
process.env.LEAD_LINK_SECRET = "test-bez-znaczenia";
process.env.NEXT_PUBLIC_SITE_URL = "https://www.marzdom.pl";
// Bez poczty, ASARI i Telegrama, nawet gdyby zmienne były ustawione w systemie.
for (const key of Object.keys(process.env)) if (/^(SMTP|ASARI|TELEGRAM)_/.test(key)) delete process.env[key];

// ── Udawana baza: jedno zgłoszenie ──
const lead = { contacted: false, contactedWrites: 0, outcome: null as string | null };
const queries: { query: string; params: unknown[] }[] = [];
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = String(input instanceof Request ? input.url : input);
  assert(url.endsWith("/sql"), `nieoczekiwane żądanie do sieci: ${url}`);
  const { query, params } = JSON.parse(String(init?.body)) as { query: string; params: unknown[] };
  queries.push({ query, params });
  let fields: string[] = [];
  let rows: unknown[][] = [];
  if (/set contacted_at = now\(\)/.test(query)) {
    fields = ["id"];
    if (!lead.contacted) {
      lead.contacted = true;
      lead.contactedWrites++;
      rows = [["x"]];
    }
  } else if (/set outcome =/.test(query)) {
    assert(!/contacted_at/.test(query), "zmiana wyniku nie dotyka contacted_at");
    lead.outcome = params[0] as string | null;
    fields = ["id"];
    rows = [["x"]];
  } else if (/as contacted, outcome/.test(query)) {
    fields = ["contacted", "outcome"];
    rows = [[lead.contacted ? "t" : "f", lead.outcome]];
  } else if (/select 1 from leads/.test(query)) {
    fields = ["n"];
    rows = [["1"]];
  }
  const types: Record<string, number> = { contacted: 16 };
  return new Response(
    JSON.stringify({ fields: fields.map((name) => ({ name, dataTypeID: types[name] ?? 25 })), rows, rowCount: rows.length, command: "SELECT", rowAsArray: true }),
    { headers: { "Content-Type": "application/json" } }
  );
}) as typeof fetch;

async function main() {
  const { CHANNEL_LABEL, detectChannel, normalizeChannel } = await import("@/lib/traffic-source");
  const share = await import("@/lib/share");
  const { isOutcome } = await import("@/lib/leads/outcome");
  const { channelStats, reportHtml, reportText } = await import("@/lib/leads/report");
  const { cardHtml, cardText } = await import("@/lib/leads/emails");
  const { contactConfirmation } = await import("@/lib/leads/client-emails");
  const { scoreLead } = await import("@/lib/leads/rules");
  const { signLeadId } = await import("@/lib/leads/token");
  const own = ["www.marzdom.pl"];

  // ── Źródła ──
  const cases: [string, string, string][] = [
    // utm
    ["?utm_source=facebook&utm_medium=grupa", "", "facebook-grupa"],
    ["?utm_source=FaceBook&utm_medium=%20Profil%20", "", "facebook-profil"],
    ["?utm_source=facebook&utm_medium=social", "", "facebook-inne"],
    ["?utm_source=google&utm_medium=wizytowka", "https://www.google.com/", "google-wizytowka"],
    ["?utm_source=ulotka&utm_medium=qr", "", "ulotka-qr"],
    ["?utm_source=udostepnienie&utm_medium=whatsapp", "", "udostepnienie-whatsapp"],
    ["?utm_source=udostepnienie&utm_medium=cos", "", "udostepnienie-kopia"],
    // link skopiowany przez klienta i wklejony na FB to nadal udostępnienie, a nie post biura
    ["?utm_source=udostepnienie&utm_medium=kopia&fbclid=abc", "https://l.facebook.com/", "udostepnienie-kopia"],
    // nieznane i wewnętrzne utm nie decydują
    ["?utm_source=poradnik&utm_medium=cta&utm_campaign=x", "", "nieustalone"],
    ["?utm_source=poradnik&utm_medium=cta", "https://www.google.pl/", "google-wyszukiwarka"],
    ["?utm_source=<script>&utm_medium=grupa", "", "nieustalone"],
    ["?utm_source=__proto__", "", "nieustalone"],
    // domeny odsyłające
    ...["facebook.com", "www.facebook.com", "m.facebook.com", "l.facebook.com", "lm.facebook.com"].map(
      (h) => ["", `https://${h}/x?y=1`, "facebook-inne"] as [string, string, string]
    ),
    ["", "https://facebook.com.evil.pl/", "inna-strona"],
    ["", "https://mojfacebook.com/", "inna-strona"],
    ["", "https://evil.pl/?u=facebook.com", "inna-strona"],
    ...["www.google.com", "google.pl", "www.google.co.uk", "www.google.com.tr"].map(
      (h) => ["", `https://${h}/`, "google-wyszukiwarka"] as [string, string, string]
    ),
    ["", "android-app://com.google.android.googlequicksearchbox/", "google-wyszukiwarka"],
    ["", "https://maps.google.com/", "google-wizytowka"],
    ["", "https://google.com.evil.pl/", "inna-strona"],
    ["", "https://google.evil.pl/", "inna-strona"],
    ["", "https://mail.google.com/", "inna-strona"],
    ["", "https://www.otodom.pl/oferta", "inna-strona"],
    // własna domena, brak, śmieci
    ["", "https://www.marzdom.pl/oferty", "nieustalone"],
    ["", "https://marzdom.pl/", "nieustalone"],
    ["", "", "nieustalone"],
    ["", "to nie jest adres", "nieustalone"],
    ["", "javascript:alert(1)", "nieustalone"],
    ["?utm_source=%E0%A4%A", "", "nieustalone"],
  ];
  for (const [search, referrer, expected] of cases) {
    assert.equal(detectChannel(search, referrer, own), expected, `${search} | ${referrer}`);
  }
  for (const bad of [undefined, null, 1, {}, [], ["ulotka-qr"], "", "direct", "facebook", "google.com", "contact_page", "toString", "__proto__", "x".repeat(9999)]) {
    assert.equal(normalizeChannel(bad), "nieustalone");
  }
  for (const code of Object.keys(CHANNEL_LABEL)) assert.equal(normalizeChannel(code), code);
  assert(!Object.values(CHANNEL_LABEL).some((l) => /bezpośredni/i.test(l)));

  // ── Udostępnianie ──
  const offer = { title: "Działka 1200 m²", price: 150000, purpose: "sprzedaz" as const, location: "Biesówko", status: "Active" };
  assert.equal(share.offerShareText(offer), "Działka 1200 m², Biesówko – 150 000 zł");
  assert.equal(share.offerShareText({ ...offer, title: "Biesówko - działka" }), "Biesówko - działka – 150 000 zł");
  assert.equal(share.offerShareText({ ...offer, price: 0, location: "—" }), "Działka 1200 m² – cena do negocjacji");
  assert.equal(share.offerShareText({ ...offer, price: 2500, purpose: "wynajem", status: "Pending" }), "Działka 1200 m², Biesówko – 2 500 zł/mies. (oferta zarezerwowana)");
  assert.deepEqual(["Active", "Pending", "Closed", "Cancelled"].map(share.canShare), [true, true, false, false]);
  const slug = "dzialka-na-sprzedaz-biesowko-123";
  const expectedChannel: Record<string, string> = { grupa: "facebook-grupa", profil: "facebook-profil" };
  for (const target of Object.keys(share.SHARE_TARGETS) as (keyof typeof share.SHARE_TARGETS)[]) {
    const url = new URL(share.offerShareUrl(slug, target));
    assert.equal(url.origin + url.pathname, `https://www.marzdom.pl/oferty/${slug}`);
    assert.equal(detectChannel(url.search, "https://l.facebook.com/", own), expectedChannel[target] ?? `udostepnienie-${target}`);
  }
  const fb = new URL(share.facebookShareHref(slug));
  assert.equal(fb.searchParams.get("u"), share.offerShareUrl(slug, "facebook"));
  const text = "Dom & ogród 100% #1 – 1 zł";
  assert.equal(new URL(share.whatsappShareHref(slug, text)).searchParams.get("text"), `${text}\n${share.offerShareUrl(slug, "whatsapp")}`);
  assert(share.emailShareHref(slug, text, text).startsWith("mailto:?subject=Dom%20%26%20ogr"));
  assert.equal(share.isOfficeWhatsApp("https://wa.me/48503397360?text=x"), true);
  assert.equal(share.isOfficeWhatsApp(share.whatsappShareHref(slug, text)), false, "udostępnienie to nie kontakt");

  // ── Karta i mail klienta ──
  const payload = { imie: "Anna", telefon: "500 000 000", email: "anna@example.com", szukasz: "kupno", source: "contact_page", kanal: "facebook-grupa" };
  const card = scoreLead(payload, null);
  for (const [kanal, line] of [["facebook-grupa", "Skąd trafił: Facebook – grupa"], ["", "Skąd trafił: nieustalone (zapytaj w rozmowie)"], ["<b>x</b>", "Skąd trafił: nieustalone (zapytaj w rozmowie)"]]) {
    for (const body of [cardHtml(card, { ...payload, kanal }, "sms", "https://x.pl"), cardText(card, { ...payload, kanal }, "sms", "https://x.pl")]) {
      assert.equal(body.split(line).length, 2, line);
      assert(!/kanal|facebook-grupa|<b>x/.test(body), "kod kanału nie trafia do treści karty");
    }
  }
  const confirmation = contactConfirmation(payload, null);
  assert(!/facebook|kanal/i.test(confirmation.html + confirmation.text), "klient nie dostaje źródła");

  // ── Raport ──
  const channels = channelStats(
    [
      { kanal: null, priority: "goracy", n: 5 },
      { kanal: "ulotka-qr", priority: "goracy", n: 1 },
      { kanal: "ulotka-qr", priority: "zimny", n: 2 },
      { kanal: "ulotka-qr", priority: "spam", n: 9 },
    ],
    [
      { type: "tel", source: "ulotka-qr", n: 4 },
      { type: "tel", source: "google.com", n: 2 },
      { type: "tel", source: "direct", n: 1 },
      { type: "formularz", source: "contact_page", n: 7 },
    ]
  );
  assert.deepEqual(channels, [
    { channel: "ulotka-qr", leads: 3, hot: 1, warm: 0, tel: 4, whatsapp: 0 },
    { channel: "nieustalone", leads: 5, hot: 5, warm: 0, tel: 3, whatsapp: 0 },
  ]);
  const weekly = (c: typeof channels) => ({ byPriority: { goracy: 6, cieply: 0, zimny: 2, spam: 9 }, contacted: 0, medianReactionMin: null, clicks: { tel: 7, whatsapp: 0, formularz: 7 }, channels: c, plansReminder: null });
  for (const body of [reportText([], weekly(channels)), reportHtml([], weekly(channels))]) {
    assert(/skąd przyszli klienci \(7 dni, bez spamu\)/i.test(body));
    assert(body.includes("zgłoszenia 3 (gorące 1, ciepłe 0); kliknięcia: telefon 4, WhatsApp 0"));
    assert(body.includes("Mało danych: to informacja, nie wniosek."));
  }
  assert(reportText([], weekly([])).includes("Brak zgłoszeń i kliknięć."));
  assert(!reportText([], weekly(channelStats([{ kanal: "ulotka-qr", priority: "zimny", n: 20 }], []))).includes("Mało danych"));

  // ── Wynik zgłoszenia ──
  for (const ok of ["spotkanie", "umowa", "brak", "nieaktualne"]) assert(isOutcome(ok));
  for (const bad of ["", "Umowa", "cofnij", "toString", null, 1, "umowa'; drop table leads"]) assert(!isOutcome(bad));
  const route = await import("@/app/api/lead/[id]/kontakt/route");
  const id = "00000000-0000-0000-0000-000000000001";
  const request = (method: string, body?: Record<string, string>, token = signLeadId(id)) =>
    new NextRequest(`https://www.marzdom.pl/api/lead/${id}/kontakt?t=${token}`, { method, ...(method === "POST" && { body: new URLSearchParams(body) }) });
  const get = async (token?: string) => route.GET(request("GET", undefined, token), { params: { id } });
  const post = async (body?: Record<string, string>, token?: string) => route.POST(request("POST", body, token), { params: { id } });
  const writes = () => queries.filter((q) => /^\s*(update|insert|delete)/i.test(q.query)).length;

  assert.equal((await get("zly")).status, 403);
  assert.equal((await post({ wynik: "brak" }, "zly")).status, 403);
  assert.equal(queries.length, 0, "zły token nie dociera do bazy");
  assert((await (await get()).text()).includes("Kontakt nawiązany"));
  await post({ wynik: "spotkanie" });
  assert.equal(writes(), 0, "GET i wynik bez kontaktu niczego nie zapisują");
  const afterContact = await (await post()).text();
  for (const label of ["Spotkanie", "Umowa", "Nic z tego", "Nieaktualne"]) assert(afterContact.includes(label));
  assert.equal(lead.contactedWrites, 1);
  await post({ wynik: "spotkanie" });
  assert.equal(lead.outcome, "spotkanie");
  assert((await (await post({ wynik: "umowa" })).text()).includes("Podpisana umowa?"));
  assert.equal(lead.outcome, "spotkanie", "umowa dopiero po potwierdzeniu");
  await post({ wynik: "umowa", potwierdzam: "1" });
  assert.equal(lead.outcome, "umowa");
  const before = writes();
  assert((await (await get()).text()).includes("Zapisany wynik: <strong>Umowa"));
  assert.equal(writes(), before, "GET niczego nie zapisuje");
  assert.equal((await post({ wynik: "cokolwiek" })).status, 400);
  assert.equal(lead.outcome, "umowa");
  await post({ wynik: "cofnij" });
  assert.equal(lead.outcome, null);
  await post();
  assert.equal(lead.contactedWrites, 1, "czas pierwszego kontaktu się nie zmienia");

  // ── Zapis kanału w API ──
  const kontakt = await import("@/app/api/kontakt/route");
  const zdarzenie = await import("@/app/api/zdarzenie/route");
  const send = async (kanal: unknown) => {
    queries.length = 0;
    const res = await kontakt.POST(new NextRequest("https://www.marzdom.pl/api/kontakt", { method: "POST", body: JSON.stringify({ imie: "Anna", telefon: "500 000 000", source: "contact_page", elapsedMs: 9000, kanal }) }));
    assert.equal(res.status, 200, "źródło nigdy nie blokuje zgłoszenia");
    const insert = queries.find((q) => /insert into leads/.test(q.query))!;
    assert.equal(insert.params[1], "contact_page", "leads.source zostaje nazwą formularza");
    return JSON.parse(String(insert.params.find((p) => typeof p === "string" && p.startsWith('{"imie"')))).kanal;
  };
  assert.equal(await send("facebook-grupa"), "facebook-grupa");
  for (const bad of [undefined, null, 5, { a: 1 }, "direct", "<script>"]) assert.equal(await send(bad), "nieustalone");
  for (const [body, expected] of [[{ kanal: "ulotka-qr" }, "ulotka-qr"], [{ source: "direct" }, "nieustalone"], [{ kanal: "zmyślony" }, "nieustalone"]] as const) {
    queries.length = 0;
    await zdarzenie.POST(new NextRequest("https://www.marzdom.pl/api/zdarzenie", { method: "POST", body: JSON.stringify({ type: "tel", path: "/", ...body }) }));
    assert.equal(queries[0].params[2], expected);
  }

  console.log("Testy źródeł, udostępniania, wyniku i raportu: OK");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
