/**
 * Układ opisu oferty: tekst z ASARI (po stripHtml: „\n” = nowa linia, pusta linia = nowy akapit,
 * „• ” lub „- ” na początku = punkt listy) → akapity i listy do wyświetlenia.
 * Tylko układ: słów nie zmieniamy ani nie dopisujemy.
 */
export type DescriptionBlock =
  | { kind: "text"; lines: string[] }
  | { kind: "heading"; text: string }
  | { kind: "list"; items: string[] };

const BULLET_RE = /^[•\-–]\s+/;
const HEADING_MAX = 90;

export function descriptionBlocks(description: string): DescriptionBlock[] {
  const lines = description.split("\n").map((l) => l.trim());
  const blocks: DescriptionBlock[] = [];
  let open: DescriptionBlock | null = null;

  lines.forEach((line, i) => {
    if (!line) {
      if (open?.kind === "text") open = null; // pusta linia kończy akapit; listy nie rozrywa
      return;
    }
    if (BULLET_RE.test(line)) {
      const item = line.replace(BULLET_RE, "").replace(/\s+[-–]$/, ""); // „321/2 - 4370m2 -” → bez wiszącej kreski
      if (!item) return;
      if (open?.kind === "list") open.items.push(item);
      else blocks.push((open = { kind: "list", items: [item] }));
      return;
    }
    // Krótka linia z dwukropkiem tuż przed listą („Media:”) to jej nagłówek.
    const next = lines.slice(i + 1).find(Boolean) ?? "";
    if (/[:;]$/.test(line) && line.length <= HEADING_MAX && BULLET_RE.test(next)) {
      blocks.push({ kind: "heading", text: line });
      open = null;
      return;
    }
    if (open?.kind === "text") open.lines.push(line);
    else blocks.push((open = { kind: "text", lines: [line] }));
  });
  return blocks;
}
