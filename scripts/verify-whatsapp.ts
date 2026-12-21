// Compile with tsc --module commonjs --target es2020 --skipLibCheck --outDir /tmp/cg-tests scripts/verify-whatsapp.ts
// Run with node /tmp/cg-tests/scripts/verify-whatsapp.js
import { strict as assert } from "node:assert";
import { parseSelection, selectionCode } from "../src/lib/selection-code";
import { draftUrl, renderDraft, selectionUrl } from "../src/lib/whatsapp";

const items = [
  { id: "gobsan-51-fluted-tumblers", name: "6 Fluted Juice Glasses", price: 6, quantity: 1 },
  { id: "cookware-enameled-dutch-oven", name: "Enameled Dutch Oven", price: 14, quantity: 1 },
  { id: "teal-flask", name: "Teal Thermal Flask", price: 6, quantity: 1 },
  { id: "shabag-khudrad-fruit-bag", name: "Fruit Bag", price: 39, quantity: 1 },
];
const draft = { so: false, quote: false, items };
for (const so of [false, true]) {
  for (const quote of [false, true]) {
    const data = { ...draft, so, quote };
    const code = (so ? "s" : "e") + (quote ? "q" : "o") + "1rx0p163h5pl";
    assert.equal(selectionCode(data), code);
    assert.deepEqual(parseSelection(code), {
      so,
      quote,
      items: items.map(({ id, quantity }) => ({ id, quantity })),
    });
    const share = new URL(draftUrl({}, data));
    assert.equal(share.origin + share.pathname, "https://wa.me/252633800999");
    const text = share.searchParams.get("text")!;
    assert(text.includes("$65.00") && text.includes("https://carwogobsan.com/s/" + code));
  }
}
const details = { ...draft, phone: "123456", name: "Example", destination: "Example street", fee: 2.5 };
assert.equal(selectionUrl(details), selectionUrl(draft));
assert(renderDraft(details).includes("$67.50"));
assert(!renderDraft({ ...details, pickup: true }).includes("Example street"));
assert(!renderDraft({ ...details, pickup: true }).includes("$67.50"));
assert(renderDraft({ ...details, fee: null, quote: true }).includes("Please quote"));
assert.equal(selectionUrl({ ...draft, items: [] }), "");
assert.equal(renderDraft(draft, "Hello {link} {link}").split(selectionUrl(draft)).length, 2);
const custom = { id: "Product-2027_A", quantity: 99 };
assert.deepEqual(parseSelection(selectionCode({ ...draft, items: [custom] })!)?.items, [custom]);
for (const line of [
  { id: "x,y", quantity: 1 },
  { id: "../x", quantity: 1 },
  { id: "x", quantity: 0 },
  { id: "x", quantity: 100 },
  { id: "x", quantity: 1.1 },
]) {
  assert.equal(selectionCode({ ...draft, items: [line] }), null);
}
for (const code of [
  "",
  "eo000",
  "eo1rx1rx",
  "eo1rx0",
  "eo1rx?abc",
  "eo1rx/../",
  "eoz0201x",
  "eo" + "1rx".repeat(500),
])
  assert.equal(parseSelection(code), null);
console.log("WhatsApp selection, pricing and message checks passed.");
