import type { Product, categories } from "./data";

const priority = [
  "cookware",
  "geeg",
  "koobab-shaah",
  "set",
  "small-appliances",
  "qurarad",
  "bileedh",
  "caag",
  "kulayliso",
  "macaan",
  "koobab-sharaab",
  "gees",
  "shabag-khudrad",
];

export function orderedCategories(items: typeof categories) {
  return [...items].sort(
    (a, b) => (priority.indexOf(a.slug) + 1 || 100) - (priority.indexOf(b.slug) + 1 || 100),
  );
}

const featuredOrder = [
  "juice-service",
  "tea-service",
  "gobsan-61-milton-blush",
  "gobsan-48-grey-gold-flask",
  "cookware-enameled-dutch-oven",
  "teal-flask",
  "set-family-dinner-set",
  "rose-flask",
  "bileedh-decorative-plate",
  "kulayliso-herb-carousel",
  "qurarad-crystal-vase",
  "koobab-sharaab-juice-glass",
];

export function highlights(products: Product[]) {
  const featured = products
    .filter((p) => p.featured)
    .sort((a, b) => (featuredOrder.indexOf(a.id) + 1 || 100) - (featuredOrder.indexOf(b.id) + 1 || 100))
    .slice(0, 10);
  const less = products
    .filter((p) => p.id.startsWith("gobsan-") && !p.featured)
    .sort((a, b) => a.price - b.price)
    .slice(0, 6);
  return { featured, less };
}
