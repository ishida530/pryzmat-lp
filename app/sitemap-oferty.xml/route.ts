import { getAllListings } from "@/lib/db";
import { COMPANY } from "@/lib/constants";

// Mapa ofert dla Google i asystentów AI. Statyczna sitemapa z next-sitemap powstaje przy buildzie
// i nie zna ofert z bazy, więc ta jest osobna: dane z cache "listings", odświeżane po /api/sync.
// Zgłoszona w robots.txt (next-sitemap.config.js → additionalSitemaps).
export const revalidate = 1800;

function escapeXml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export async function GET() {
  const offers = await getAllListings();
  const urls = offers
    // Sprzedane zostają na stronie dla starych linków, ale nie promujemy ich w mapie.
    .filter((o) => o.status === "Active" || o.status === "Pending")
    .map((o) => {
      const image = o.imageUrl
        ? `\n    <image:image><image:loc>${escapeXml(o.imageUrl)}</image:loc></image:image>`
        : "";
      return `  <url>\n    <loc>${COMPANY.website}/oferty/${escapeXml(o.slug)}</loc>\n    <changefreq>daily</changefreq>\n    <priority>0.8</priority>${image}\n  </url>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls}
</urlset>`;

  return new Response(xml, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
}
