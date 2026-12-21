// Frozen, append-only aliases for published products. Do not reorder: old chats
// should keep pointing at the same product. New IDs also work without an alias.
const aliases: string[] = [
  "bileedh-decorative-plate",
  "bileedh-dessert-plate",
  "bileedh-dinner-plate",
  "bileedh-serving-plate",
  "caag-cereal-container",
  "caag-food-container",
  "caag-lunch-box",
  "caag-storage-box",
  "cookware-cast-iron-skillet",
  "cookware-enameled-dutch-oven",
  "cookware-non-stick-frying-pan",
  "cookware-stock-pot",
  "geeg-ceramic-jug",
  "geeg-coffee-pot",
  "geeg-glass-pitcher",
  "geeg-tea-pot",
  "gees-acrylic-cup",
  "gees-acrylic-tumbler",
  "gees-melamine-cup",
  "gees-plastic-cup",
  "gobsan-48-grey-gold-flask",
  "gobsan-49-sand-flask",
  "gobsan-50-ivory-dome-flask",
  "gobsan-51-fluted-tumblers",
  "gobsan-52-diamond-tumblers",
  "gobsan-53-sundae-glasses",
  "gobsan-54-latte-mugs",
  "gobsan-55-conical-dessert",
  "gobsan-56-patterned-soup",
  "gobsan-57-gold-serving-bowls",
  "gobsan-58-amber-juice",
  "gobsan-59-smoke-juice",
  "gobsan-60-milton-ivory",
  "gobsan-61-milton-blush",
  "gobsan-62-ivory-soup-bowls",
  "gobsan-63-glass-baking-trio",
  "gobsan-64-black-frying-pan",
  "gobsan-65-mini-chopper",
  "gobsan-66-lime-blender",
  "gobsan-67-salad-bowls",
  "gobsan-68-smoke-fluted-bowls",
  "gobsan-69-amber-serving-dish",
  "gobsan-70-white-ceramic-cups",
  "gobsan-71-hurricane-glasses",
  "gobsan-72-red-lid-pitcher",
  "gobsan-73-ribbed-jug",
  "gobsan-74-gold-floral-jug",
  "gobsan-75-amber-ribbed-jug",
  "gobsan-76-turquoise-pitcher",
  "gobsan-77-pink-pitcher",
  "gobsan-78-black-handle-flask",
  "gobsan-79-mauve-handle-flask",
  "juice-service",
  "koobab-shaah-coffee-cup",
  "koobab-shaah-mug",
  "koobab-shaah-tea-cup",
  "koobab-shaah-tea-glass",
  "koobab-sharaab-juice-glass",
  "koobab-sharaab-smoothie-cup",
  "koobab-sharaab-tumbler-set",
  "koobab-sharaab-water-glass",
  "kulayliso-condiment-carousel",
  "kulayliso-herb-carousel",
  "kulayliso-lazy-susan",
  "kulayliso-spice-carousel",
  "macaan-candy-dish-set",
  "macaan-dessert-plate-set",
  "qurarad-crystal-vase",
  "qurarad-glass-bowl",
  "qurarad-oil-bottle",
  "qurarad-storage-jar",
  "rose-flask",
  "set-dinner-set-for-2",
  "set-family-dinner-set",
  "shabag-khudrad-fruit-bag",
  "shabag-khudrad-mesh-bag",
  "shabag-khudrad-produce-bag",
  "shabag-khudrad-vegetable-bag",
  "tea-service",
  "teal-flask",
];
type Line = { id?: string; quantity: number };
type Selection = { so: boolean; quote: boolean; items?: readonly Line[] };
const word = (n: number, len: number) => n.toString(36).padStart(len, "0");
const validId = /^[a-zA-Z0-9_-]{1,150}$/;

// Public product references only. Never include prices, names, addresses,
// checkout references, customer account identifiers or tracking tokens.
export function selectionCode({ so, quote, items = [] }: Selection) {
  if (!items.length || items.length > 100) return null;
  const ids = new Set<string>();
  let result = (so ? "s" : "e") + (quote ? "q" : "o");
  for (const { id, quantity } of items) {
    if (
      !id ||
      !validId.test(id) ||
      ids.has(id) ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 99
    )
      return null;
    ids.add(id);
    const i = aliases.indexOf(id);
    result += i < 0 ? "z" + word(id.length, 2) + word(quantity, 2) + id : word(100 * i + quantity, 3);
  }
  return result.length > 1450 ? null : result;
}

export function parseSelection(code: string) {
  if (code.length > 1450 || !/^[es][oq][a-zA-Z0-9_-]{3,}$/.test(code)) return null;
  const items: { id: string; quantity: number }[] = [];
  let pos = 2;
  while (pos < code.length && items.length < 100) {
    if (code[pos] === "z") {
      const size = parseInt(code.slice(pos + 1, pos + 3), 36);
      const quantity = parseInt(code.slice(pos + 3, pos + 5), 36);
      if (!size || size > 150) return null;
      items.push({ id: code.slice(pos + 5, pos + 5 + size), quantity });
      pos += 5 + size;
    } else {
      const n = parseInt(code.slice(pos, pos + 3), 36);
      const id = aliases[Math.floor(n / 100)];
      if (!id) return null;
      items.push({ id, quantity: n % 100 });
      pos += 3;
    }
  }
  const parsed = { so: code[0] === "s", quote: code[1] === "q", items };
  return selectionCode(parsed) === code ? parsed : null;
}
