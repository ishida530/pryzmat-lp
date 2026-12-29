/** Test układu opisów ofert. Uruchomienie: npx tsx scripts/test-opisy.ts [plik.json z surowymi opisami {id: html}] */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

(async () => {
  const { cleanListingText, stripHtml } = await import("../lib/listing-text");
  const { descriptionBlocks } = await import("../lib/listing-layout");
  const blocks = (html: string) => descriptionBlocks(cleanListingText(stripHtml(html)));

  assert.deepEqual(blocks("A.<br />B.<br /><br />C.<br /><b>Media:</b><br />- woda<br />- prąd -<br /><br />D"), [
    { kind: "text", lines: ["A.", "B."] },
    { kind: "text", lines: ["C."] },
    { kind: "heading", text: "Media:" },
    { kind: "list", items: ["woda", "prąd"] },
    { kind: "text", lines: ["D"] },
  ]);
  assert.deepEqual(blocks("X:<ul><li>a</li><li>b</li></ul><ul><li>c</li></ul>Y"), [
    { kind: "heading", text: "X:" },
    { kind: "list", items: ["a", "b", "c"] },
    { kind: "text", lines: ["Y"] },
  ]);
  assert.deepEqual(blocks("Stary opis bez podziału - cena 5 zł."), [{ kind: "text", lines: ["Stary opis bez podziału - cena 5 zł."] }]);

  const file = process.argv[2];
  if (file) {
    // Żadne słowo nie może zniknąć ani dojść: porównujemy litery i cyfry przed i po.
    const letters = (s: string) => s.replace(/[\s•\-–]/g, "");
    for (const [id, html] of Object.entries(JSON.parse(readFileSync(file, "utf8")) as Record<string, string>)) {
      const text = cleanListingText(stripHtml(html));
      const out = descriptionBlocks(text);
      const joined = out.map((b) => (b.kind === "text" ? b.lines.join("") : b.kind === "list" ? b.items.join("") : b.text)).join("");
      assert.equal(letters(joined), letters(text), id);
      assert.ok(!/674 04 94|pryzmatnieruchomo|nieruchomoscipryzmat/i.test(joined), `stopka: ${id}`);
      console.log(`\n## ${id}\n` + out.map((b) => (b.kind === "text" ? b.lines.join("\n") : b.kind === "list" ? b.items.map((i) => ` * ${i}`).join("\n") : `[${b.text}]`)).join("\n\n"));
    }
  }
  console.log("\nOK");
})();
