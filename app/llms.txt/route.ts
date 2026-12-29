import { getAllListings } from "@/lib/db";
import { COMPANY, SERVICES } from "@/lib/constants";
import { offerMetaDescription } from "@/lib/offer-seo";

// /llms.txt — zwięzły opis biura dla asystentów AI (ChatGPT, Perplexity, Claude itd.), format llmstxt.org.
// Generowany z COMPANY/SERVICES i bazy ofert, więc się nie zdezaktualizuje. Odświeżany jak oferty.
// 6 h = LISTINGS_REVALIDATE (lib/db.ts); nowe oferty pojawiają się od razu po /api/sync (revalidateTag "listings").
export const revalidate = 21600;

export async function GET() {
  const site = COMPANY.website;
  const offers = await getAllListings()
    .then((all) => all.filter((o) => o.status === "Active" || o.status === "Pending"))
    .catch(() => []);

  // Ten sam opis co meta description oferty (T5): typ, miejscowość, metraż budynku i działki osobno,
  // cena — bez stopki z danymi biura (są wyżej, w sekcji Kontakt).
  const offerLines = offers.map(
    (o) => `- [${o.title}](${site}/oferty/${o.slug}): ${offerMetaDescription(o, { closing: false })}`
  );

  const text = `# ${COMPANY.name} (${COMPANY.shortName})

> Rodzinne biuro nieruchomości z Barczewa pod Olsztynem, działające od ${COMPANY.foundingYear} roku. Sprzedaż i wynajem nieruchomości, zarządzanie najmem i obrót działkami w gminie Barczewo, Olsztynie i powiecie olsztyńskim (woj. warmińsko-mazurskie). Strona: ${site}

## Kontakt
- Telefon i WhatsApp: ${COMPANY.phoneDisplay}
- E-mail: ${COMPANY.email}
- Adres: ${COMPANY.address.full}
- Godziny: ${COMPANY.hours.weekdays}; ${COMPANY.hours.saturday}; ${COMPANY.hours.sunday}
- Prowizja: ${COMPANY.commission}

## Usługi
${SERVICES.map((s) => `- ${s}`).join("\n")}

## Aktualne oferty (${offers.length})
${offerLines.length ? offerLines.join("\n") : "- Brak aktywnych ofert w tej chwili."}

## Najważniejsze strony
- [Wszystkie oferty](${site}/oferty)
- [Działki pod Olsztynem i FAQ o zabudowie](${site}/dzialki)
- [Sprzedaż nieruchomości: przebieg, dokumenty, prowizja](${site}/sprzedaj)
- [Zarządzanie najmem](${site}/zarzadzanie-najmem)
- [Poradnik](${site}/poradnik)
- [O nas](${site}/o-nas)
- [Kontakt](${site}/kontakt)
- [Mapa ofert (XML)](${site}/sitemap-oferty.xml)
`;

  return new Response(text, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
