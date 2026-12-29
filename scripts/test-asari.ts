/**
 * Testy szkiców w ASARI i kontroli ofert (docs/ASARI-integracja.md).
 * Uruchomienie: npx tsx scripts/test-asari.ts
 * Sieć jest udawana: nic nie trafia do ASARI, nic nie jest wysyłane.
 */
import assert from "node:assert/strict";
import type { AsariListing } from "../lib/asari";

process.env.ASARI_USER_ID = "1";
process.env.ASARI_TOKEN = "test";
process.env.LEAD_LINK_SECRET = "test-bez-znaczenia";
process.env.DATABASE_URL = "postgresql://test:test@localhost/test";

const calls: { path: string; body: URLSearchParams }[] = [];
let answer: (path: string) => Response | Error = () => Response.json({ success: true, data: { id: 7 } });
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const path = String(input).replace("https://api.asari.pro/site", "");
  calls.push({ path, body: new URLSearchParams(String(init?.body)) });
  const r = answer(path);
  if (r instanceof Error) throw r;
  return r;
}) as typeof fetch;

async function main() {
  const { buildAsariDraft, createAsariLead } = await import("../lib/leads/asari");
  const { scoreLead, scoreParcelLead } = await import("../lib/leads/rules");
  const { areasInTitle, auditListing, auditListings, changedSince } = await import("../lib/listing-audit");
  const { reportHtml, reportSubject, reportText } = await import("../lib/leads/report");

  const contact = { name: "Jan Testowy Nowak", phone: "500000000", email: "jan@example.com" };
  const base = { imie: contact.name, telefon: contact.phone, email: contact.email, kanal: "google" };
  const draftFor = (p: Record<string, string>, offer: Parameters<typeof scoreLead>[1] = null) => {
    const payload = { ...base, ...p };
    return buildAsariDraft(scoreLead(payload, offer), payload, contact);
  };

  // Sprzedający z /sprzedaj → robocza oferta; treść w notatce prywatnej, nigdy w opisie publicznym.
  const sell = draftFor({ cel: "sprzedaz", rodzajNieruchomosci: "dzialka", miejscowosc: "Maruny", source: "sprzedaj" });
  assert.equal(sell?.path, "/createListing");
  assert.equal(sell?.params.section, "LotSale");
  assert.match(sell!.params["listing.privateDescription"], /Miejscowość: Maruny/);
  assert.equal(sell?.params["listing.description"], undefined);
  assert.equal(sell?.params["customer.firstName"], "Jan");
  assert.equal(sell?.params["customer.lastName"], "Testowy Nowak");
  assert(!sell!.params["listing.privateDescription"].includes(contact.phone), "telefon tylko w kontakcie");

  // Kupujący z oferty → poszukiwanie w dziale tej oferty.
  const offer = { title: "Maruny", price: 93000, location: "Maruny", status: "Active", slug: "dzialka-sprzedaz-maruny-1" };
  const buy = draftFor({ ofertaId: "1", wiadomosc: "Czy aktualne?" }, offer);
  assert.equal(buy?.path, "/createSeeker");
  assert.equal(buy?.params.section, "LotSale");
  assert.match(buy!.params["seeker.description"], /Pyta o ofertę: Maruny \(ID 1\)[\s\S]*Czy aktualne\?/);

  // Niejednoznaczne i spam → bez szkicu.
  assert.equal(draftFor({ cel: "sprzedaz", rodzajNieruchomosci: "inne" }), null);
  assert.equal(draftFor({ szukasz: "kupno", wiadomosc: "Szukam czegoś" }), null);
  assert.equal(draftFor({ cel: "wynajem", rodzajNieruchomosci: "mieszkanie" }), null);
  assert.equal(draftFor({ szukasz: "inne", wiadomosc: "pozycjonowanie seo" }), null);
  // Paszport: sprzedaż → szkic; samo sprawdzanie wartości → tylko kontakt.
  assert.equal(buildAsariDraft(scoreParcelLead("sprzedaz", "", "x"), base, contact)?.path, "/createListing");
  assert.equal(buildAsariDraft(scoreParcelLead("wartosc", "", "x"), base, contact), null);

  // Wyłącznik: bez ASARI_SZKICE dokładnie jak dotąd — jeden zwykły kontakt.
  delete process.env.ASARI_SZKICE;
  assert.equal(await createAsariLead(contact, sell), "7");
  assert.deepEqual(calls.map((c) => c.path), ["/customer/create"]);
  assert.deepEqual(Object.fromEntries(calls[0].body), {
    customerType: "Lead", firstName: "Jan", lastName: "Testowy Nowak", customerFrom: "Internet",
    "phones[0].phoneNumber": "500000000", "emails[0].email": "jan@example.com",
  });

  process.env.ASARI_SZKICE = "1";
  const run = async (a: typeof answer) => {
    calls.length = 0;
    answer = a;
    const id = await createAsariLead(contact, sell);
    return { id, paths: calls.map((c) => c.path) };
  };
  const ok = () => Response.json({ success: true, data: { id: 9 } });
  assert.deepEqual(await run(ok), { id: "9", paths: ["/createListing"] });
  // Odrzucone → zwykły kontakt.
  const rejected = await run((p) => (p === "/createListing" ? Response.json({ success: false, parameterErrors: { location: "x" } }) : ok()));
  assert.deepEqual(rejected, { id: "9", paths: ["/createListing", "/customer/create"] });
  // Brak odpowiedzi → bez ponawiania (rekord mógł powstać), bez wyjątku.
  assert.deepEqual(await run(() => new Error("timeout")), { id: null, paths: ["/createListing"] });
  assert.deepEqual(await run(() => new Response("", { status: 502 })), { id: null, paths: ["/createListing"] });

  // ── Kontrola ofert ──
  assert.deepEqual(areasInTitle("Działka rolna - Radosty - 4,31 ha").map(Math.round), [43100]);
  assert.deepEqual(areasInTitle("Dom 120 m2 na działce 1 200 m²"), [120, 1200]);
  assert.deepEqual(areasInTitle("Działka nr 12/3, 2 hale"), []);
  const good = {
    id: 1, listingId: "1/OGS", section: "LotSale", status: "Active", headerAdvertisement: "Działka 0,76 ha", description: "a".repeat(400),
    price: { amount: 52000, currency: "PLN" }, lotArea: 7600, lotType: "Agricultural", provisionAmount: 1500,
    images: Array.from({ length: 6 }, (_, id) => ({ id, description: null, isScheme: false })),
  } as AsariListing;
  assert.deepEqual(auditListing(good), []);
  const bad = auditListing({ ...good, headerAdvertisement: "Radosty 4,31 ha", provisionAmount: 0 });
  assert.equal(bad.length, 2);
  assert.match(bad[1], /43\s?100 m².*7600 m²|43\s?100 m².*7\s600 m²/);
  assert.deepEqual(auditListings([good, { ...good, status: "Closed", provisionAmount: 0 }]), []);
  const now = new Date("2026-12-29T06:00:00Z"); // 7:00 w Polsce
  assert.equal(changedSince("2026-12-28 07:00:00", 25, now), true);
  assert.equal(changedSince("2026-12-28 05:00:00", 25, now), false);

  // Raport: sama kontrola ofert, z ucieczką HTML; bez ofert treść jak dotąd.
  const offers = [{ id: 1, listingId: "1/OGS", title: "<b>Test</b>", issues: ["brak ceny"] }];
  assert.match(reportSubject([], null, offers), /oferty do poprawienia: 1/);
  assert.match(reportText([], null, offers), /1\/OGS · <b>Test<\/b>: brak ceny/);
  assert(reportHtml([], null, offers).includes("&lt;b&gt;Test"));
  assert(!reportText([], null).includes("OFERTY DO POPRAWIENIA"));
  console.log("OK — wszystkie testy przeszły");
}
main().catch((e) => { console.error(e); process.exit(1); });
