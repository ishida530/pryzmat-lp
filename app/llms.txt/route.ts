import { getAllListings } from "@/lib/db";
import { COMPANY, SERVICES } from "@/lib/constants";

// /llms.txt — zwięzły opis biura dla asystentów AI (ChatGPT, Perplexity, Claude itd.), format llmstxt.org.
// Generowany z COMPANY/SERVICES i bazy ofert, więc się nie zdezaktualizuje. Odświeżany jak oferty.
export const revalidate = 1800;

const formatPrice = (value: number) =>
  value > 0 ? `${value.toLocaleString("pl-PL")} zł` : "cena do negocjacji";

export async function GET() {
  const site = COMPANY.website;
  const offers = await getAllListings()
    .then((all) => all.filter((o) => o.status === "Active" || o.status === "Pending"))
    .catch(() => []);

  const offerLines = offers.map(
    (o) =>
      `- [${o.title}](${site}/oferty/${o.slug}): ${o.type}, ${o.location}, ${o.area} ${o.unit}, ` +
      `${o.purpose === "sprzedaz" ? "sprzedaż" : "wynajem"}, ${formatPrice(o.price)}` +
      (o.status === "Pending" ? " (zarezerwowana)" : "")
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
