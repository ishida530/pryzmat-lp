/**
 * Podglądy maili z FIKCYJNYMI danymi → docs/podglad-maili/*.html + index.html, oraz testy bezpieczeństwa szablonów.
 * Uruchomienie: npx tsx scripts/podglad-maili.ts
 * Niczego nie wysyła i nie łączy się z bazą, pocztą ani rejestrami.
 */
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Fikcyjne wartości tylko dla tego skryptu (podpis linków, adres strony); ustawione przed importem modułów.
process.env.CRON_SECRET = "podglad-bez-znaczenia";
process.env.DATABASE_URL = "postgresql://podglad:podglad@localhost/podglad"; // moduł wymaga adresu; żadne zapytanie nie rusza
process.env.LEAD_LINK_SECRET = "podglad-bez-znaczenia";
process.env.NEXT_PUBLIC_SITE_URL = "https://www.marzdom.pl";

async function main() {
  const { cardHtml, cardSubject, cardText } = await import("@/lib/leads/emails");
  const { contactConfirmation, greetingName, parcelConfirmation } = await import("@/lib/leads/client-emails");
  const { channelStats, reportHtml, reportSubject, reportText } = await import("@/lib/leads/report");
  const { scoreLead, scoreParcelLead } = await import("@/lib/leads/rules");
  const { smsDraft } = await import("@/lib/leads/sms");
  const { buildMiniResult, paszportSection } = await import("@/lib/geo/paszport");
  const { generalPlansReminder } = await import("@/lib/geo/plany-ogolne");
  const { phoneDigits, safeHref } = await import("@/lib/email/layout");

  const now = new Date("2026-12-29T09:15:00Z");
  const contacted = "https://www.marzdom.pl/api/lead/00000000-0000-0000-0000-000000000000/kontakt?t=podglad";
  const offer = { title: "Przykładowa działka budowlana", price: 150000, location: "Miejscowość Testowa", status: "Active", slug: "przykladowa-dzialka-0" };

  const contact = {
    imie: "Anna Testowa",
    telefon: "500 000 000",
    email: "anna@example.com",
    szukasz: "sprzedaz",
    wiadomosc: "Dzień dobry, chcę sprzedać dom.\nProszę o telefon po 16:00.",
    source: "contact_page",
  };
  const parcel = {
    status: "found" as const,
    parcel: { id: "000000_0.0000.123/4", commune: "Barczewo", county: "olsztyński", region: "Testowo", number: "123/4", areaM2: 1250, centroid: null, outline: null },
  };
  const mpzp = {
    status: "found" as const,
    plan: { name: "Plan przykładowy", resolution: "I/1/2020", resolutionDate: "01.01.2020", journal: "", textUrl: "https://example.com/uchwala.pdf", drawingUrl: "https://example.com/rysunek.pdf" },
  };
  const found = buildMiniResult("Barczewo", parcel, mpzp);
  const missing = buildMiniResult("inna", { status: "not_found", parcel: null }, null);
  const failed = buildMiniResult("Purda", { status: "error", parcel: null }, null);
  const parcelPayload = {
    imie: "Anna Testowa", telefon: "500 000 000", email: "anna@example.com", gmina: "Barczewo", lokalizacja: "Testowo 123/4",
    plan: "chce sprzedać (do 12 mies.)", uwagi: "Dojazd drogą gruntową", zgodaMarketing: "tak", dzialkaId: "000000_0.0000.123/4", source: "paszport", kanal: "facebook-grupa",
  };
  const spamPayload = { imie: "Test Spamowy", telefon: "500 000 000", email: "spam@example.com", szukasz: "inne", wiadomosc: "Oferujemy pozycjonowanie SEO https://example.com", source: "contact_section" };
  const warmPayload = { imie: "Jan Testowy", telefon: "600 000 000", ofertaId: "0", szukasz: "kupno", wiadomosc: "Proszę o kontakt.", source: "contact_page", kanal: "udostepnienie-whatsapp" };

  const pending = [
    { id: "00000000-0000-0000-0000-000000000001", created_at: "2026-12-28T08:10:00Z", priority: "goracy" as const, name: "Anna Testowa", phone: "500 000 000", intent: "sprzedaz" as const, intent_label: null, property_type: "działka" },
    { id: "00000000-0000-0000-0000-000000000002", created_at: "2026-12-27T14:40:00Z", priority: "cieply" as const, name: "", phone: "600 000 000", intent: "sprzedaz" as const, intent_label: "Właściciel – sprawdza wartość", property_type: "działka" },
  ];
  const weekly = {
    byPriority: { goracy: 2, cieply: 3, zimny: 4, spam: 1 },
    contacted: 7,
    medianReactionMin: 95,
    clicks: { tel: 12, whatsapp: 5, formularz: 10 },
    channels: channelStats(
      [
        { kanal: "facebook-grupa", priority: "goracy", n: 2 },
        { kanal: "facebook-grupa", priority: "cieply", n: 1 },
        { kanal: "google-wyszukiwarka", priority: "cieply", n: 2 },
        { kanal: "google-wyszukiwarka", priority: "zimny", n: 1 },
        { kanal: null, priority: "zimny", n: 3 },
      ],
      [
        { type: "tel", source: "google-wyszukiwarka", n: 7 },
        { type: "whatsapp", source: "facebook-grupa", n: 5 },
        { type: "tel", source: "udostepnienie-whatsapp", n: 2 },
        { type: "tel", source: "direct", n: 3 },
      ]
    ),
    plansReminder: generalPlansReminder(new Date("2027-06-01T00:00:00Z")),
  };

  type Mail = { file: string; label: string; subject: string; html: string; text: string };
  const mails: Mail[] = [];
  const card = (file: string, label: string, c: ReturnType<typeof scoreLead>, p: Record<string, string>, extra?: ReturnType<typeof paszportSection>) => {
    const sms = smsDraft(c, now);
    mails.push({ file, label, subject: cardSubject(c, p.imie, p.telefon), html: cardHtml(c, p, sms, contacted, extra, now), text: cardText(c, p, sms, contacted, extra, now) });
  };
  mails.push({ file: "klient-kontakt", label: "Klient: formularz kontaktowy", ...contactConfirmation({ ...contact, imie: "Anna" }, null, now) });
  mails.push({ file: "klient-kontakt-oferta", label: "Klient: pytanie o ofertę", ...contactConfirmation(warmPayload, offer, now) });
  mails.push({ file: "klient-paszport-znaleziona", label: "Klient: Paszport, działka znaleziona (właściciel)", ...parcelConfirmation({ name: "Anna", phone: "500 000 000", plan: "sprzedaz", result: found }, now) });
  mails.push({ file: "klient-paszport-brak", label: "Klient: Paszport, brak wyniku, inna gmina", ...parcelConfirmation({ name: "", phone: "500 000 000", plan: "budowa", result: missing }, now) });
  mails.push({ file: "klient-paszport-blad-rejestru", label: "Klient: Paszport, rejestr nie odpowiedział", ...parcelConfirmation({ name: "Jan", phone: "500 000 000", plan: "kupno", result: failed }, now) });
  card("biuro-karta-goraca", "Biuro: karta GORĄCY (Paszport)", scoreParcelLead("sprzedaz", "", "Testowo 123/4"), parcelPayload, paszportSection(found, "sprzedaz", true));
  card("biuro-karta-ciepla", "Biuro: karta CIEPŁY (oferta)", scoreLead(warmPayload, offer), warmPayload);
  card("biuro-karta-zimna", "Biuro: karta ZIMNY (Paszport, bez wyniku)", scoreParcelLead("budowa", "", "opis"), { ...parcelPayload, gmina: "inna", plan: "chce budować" }, paszportSection(missing, "budowa", false));
  card("biuro-karta-spam", "Biuro: karta SPAM", scoreLead(spamPayload, null), spamPayload);
  mails.push({ file: "biuro-mail-kontrolny", label: "Biuro: codzienny mail kontrolny", subject: reportSubject(pending, null), html: reportHtml(pending, null), text: reportText(pending, null) });
  mails.push({ file: "biuro-tydzien", label: "Biuro: podsumowanie tygodnia", subject: reportSubject([], weekly), html: reportHtml([], weekly), text: reportText([], weekly) });
  mails.push({ file: "biuro-kontrolny-i-tydzien", label: "Biuro: mail kontrolny + tydzień", subject: reportSubject(pending, weekly), html: reportHtml(pending, weekly), text: reportText(pending, weekly) });

  // ── Testy bezpieczeństwa ──────────────────────────────────────────────
  const evil = `<script>alert(1)</script>" onmouseover="x' https://zly.example`;
  const clean = (html: string, where: string) => {
    assert(!/<script/i.test(html), `${where}: znacznik script`);
    assert(!/<[^>]*\sonmouseover=/i.test(html.replace(/"[^"]*"/g, '""')), `${where}: wstrzyknięty atrybut`);
    assert(!/href="(?!https?:|tel:|sms:|mailto:)/i.test(html), `${where}: niedozwolony href`);
  };
  const evilPayload = Object.fromEntries([...Object.keys(contact), "uwagi", "rodzajNieruchomosci", "cel"].map((k) => [k, evil]));
  const evilClient = contactConfirmation(evilPayload, { ...offer, title: evil, slug: `x" onmouseover="y` }, now);
  clean(evilClient.html, "klient, kontakt");
  const evilNoOffer = contactConfirmation(evilPayload, null, now);
  for (const body of [evilNoOffer.html, evilNoOffer.text]) assert(!/zly\.example|alert\(1\)/.test(body), "klient nie może zobaczyć wolnego tekstu z formularza");
  const evilMini = buildMiniResult("Barczewo", { ...parcel, parcel: { ...parcel.parcel, region: evil, number: evil, id: evil } }, { ...mpzp, plan: { ...mpzp.plan, name: evil, resolution: evil, textUrl: "javascript:alert(1)", drawingUrl: `https://a.example/"onmouseover="x` } });
  clean(parcelConfirmation({ name: evil, phone: evil, plan: "sprzedaz", result: evilMini }, now).html, "klient, paszport");
  const evilCard = { ...scoreLead(evilPayload, { ...offer, title: evil, location: evil }), propertyType: evil };
  const evilCardHtml = cardHtml(evilCard, evilPayload, evil, contacted, paszportSection(evilMini, "sprzedaz", false), now);
  clean(evilCardHtml, "karta");
  assert(evilCardHtml.includes("&lt;script&gt;alert(1)&lt;/script&gt;"), "biuro nadal widzi oryginalną treść");
  clean(reportHtml([{ ...pending[0], name: evil, phone: evil, property_type: evil }], weekly), "raport");
  for (const bad of ["www.zly.example", "zly.example", "Anna https://x.pl", "Wygrana 500", "a".repeat(21), "Oddaj pieniądze", "Anna\nTest"]) assert.equal(greetingName(bad), "", bad);
  for (const ok of ["Anna", "Łucja", "Anna-Maria", "O'Neil"]) assert.equal(greetingName(ok), ok);
  assert.equal(phoneDigits("+48 500-000-000"), "+48500000000");
  assert.equal(phoneDigits("(+48) 500 000 000"), "+48500000000");
  assert.equal(phoneDigits("500 000 000 / 600 000 000"), "500000000");
  assert.equal(phoneDigits("500 000 000 wew. 12"), "500000000");
  assert.equal(phoneDigits("brak"), "");
  assert.equal(phoneDigits("500 000 000 (16-20)"), "500000000");
  assert.equal(phoneDigits("500 000 000 600 000 000"), "500000000");
  assert.equal(phoneDigits("+48 (0) 500 000 000"), "+48500000000");
  assert.equal(phoneDigits("0048 500 000 000"), "+48500000000");
  // Emoji na granicy przycięcia SMS-a nie może wywrócić karty.
  for (let n = 30; n < 45; n++) {
    const c = scoreParcelLead("sprzedaz", "", "x".repeat(n) + "😀 działka koło lasu");
    cardHtml(c, parcelPayload, smsDraft(c, now), contacted, undefined, now);
  }
  cardHtml(scoreLead(contact, null), contact, "ucięte \uD83D", contacted, undefined, now);
  // Działka z innej gminy niż wybrana: bez planu ogólnego i pełnego paszportu wybranej gminy.
  const elsewhere = buildMiniResult("Barczewo", { ...parcel, parcel: { ...parcel.parcel, commune: "Warszawa" } }, null);
  assert.equal(elsewhere.gmina, "inna");
  assert.equal(elsewhere.generalPlan, null);
  assert.equal(buildMiniResult("Barczewo", { ...parcel, parcel: { ...parcel.parcel, commune: "Purda" } }, null).gmina, "Purda");
  assert.equal(safeHref(" javascript:alert(1)"), "");
  // Pełnego paszportu nie obiecujemy kupującym, budującym i spoza listy gmin.
  for (const plan of ["budowa", "kupno"] as const) assert(!/Pełny paszport/.test(parcelConfirmation({ phone: "500000000", plan, result: found }, now).text));
  assert(!/Pełny paszport/.test(parcelConfirmation({ phone: "500000000", plan: "sprzedaz", result: missing }, now).text));

  // ── Zapis ─────────────────────────────────────────────────────────────
  const dir = join(process.cwd(), "docs", "podglad-maili");
  mkdirSync(dir, { recursive: true });
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  for (const m of mails) {
    const kb = Buffer.byteLength(m.html) / 1024;
    assert(kb < 100, `${m.file}: ${kb.toFixed(1)} KB`);
    // Logo z dysku: adres produkcyjny zadziała dopiero po wdrożeniu.
    writeFileSync(join(dir, `${m.file}.html`), m.html.replace(/https:\/\/www\.marzdom\.pl\/images\//g, "../../public/images/"));
    console.log(`${m.file}: ${kb.toFixed(1)} KB · ${m.subject}`);
  }
  writeFileSync(
    join(dir, "index.html"),
    `<!DOCTYPE html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Podgląd maili Marzdom</title>
<style>body{font-family:Arial,sans-serif;margin:24px auto;max-width:1100px;padding:0 16px;color:#1f2937}h2{color:#1B3A6B;margin:40px 0 4px}.v{display:flex;gap:16px;flex-wrap:wrap}iframe{border:1px solid #cbd5e1;height:720px;max-width:100%}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#f0f4f9;padding:16px;font-size:13px}a{color:#2559A8}</style></head><body>
<h1>Podgląd maili Marzdom</h1><p>Wszystkie osoby, numery i działki są fikcyjne. Po lewej komputer, po prawej telefon (360 px).</p>
<ul>${mails.map((m) => `<li><a href="#${m.file}">${esc(m.label)}</a></li>`).join("")}</ul>
${mails.map((m) => `<h2 id="${m.file}">${esc(m.label)}</h2><p>Temat: <strong>${esc(m.subject)}</strong> · <a href="${m.file}.html">otwórz osobno</a></p><div class="v"><iframe src="${m.file}.html" width="640" loading="lazy" title="${esc(m.label)}, komputer"></iframe><iframe src="${m.file}.html" width="360" loading="lazy" title="${esc(m.label)}, telefon"></iframe></div><details><summary>Wersja tekstowa</summary><pre>${esc(m.text)}</pre></details>`).join("\n")}
</body></html>`
  );
  console.log("Testy bezpieczeństwa: OK");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
