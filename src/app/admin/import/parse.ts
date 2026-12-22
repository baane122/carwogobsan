import type { Catalog, Category } from "@/components/admin/console";
import { maxGalleryPhotos, validGalleryPhoto } from "@/lib/gallery";
import { maxItems, normalize, placeholder } from "./common";

const aliases = {
  name_en: [
    "name",
    "product",
    "title",
    "item",
    "productname",
    "englishname",
    "nameen",
    "itemname",
    "nameenglish",
    "alaab",
    "magaca",
  ],
  name_so: ["nameso", "somali", "somaliname", "namesomali", "magacasoomaali"],
  category_id: ["category", "categoryid", "categoryname", "group", "collection", "qaybta", "qayb"],
  price: ["price", "priceusd", "sellingprice", "unitprice", "usd", "amount", "qiime", "qiimaha"],
  stock: ["stock", "count", "quantity", "qty", "availability", "stockqty", "tirada"],
  image: ["photo", "photoURL", "image", "imageurl", "picture", "sawir", "sawirka"],
  gallery: ["gallery", "additionalimages", "additionalphotos", "extraimages", "extraphotos"],
  id: ["id", "sku", "productid", "itemcode", "code"],
  description_en: ["descriptionen", "description", "details", "descriptionenglish"],
  description_so: ["descriptionso", "somalidescription", "descriptionsomali"],
  originalPrice: ["originalprice", "compareatprice", "oldprice"],
};
export type Draft = Record<keyof typeof aliases, string>;
type Key = keyof Draft;
const keys = Object.keys(aliases) as Key[];
const field = (value: string) => {
  if (/\d/.test(value)) return;
  const heading = value.toLowerCase().replace(/[^a-z]/g, "");
  return keys.find((k) => aliases[k].some((alias) => alias.toLowerCase() === heading));
};
const amount = (s: string) =>
  s
    .trim()
    .replace(/^(\$|USD)\s*|\s*(\$|USD)$/gi, "")
    .replace(/^(\d+),(\d{1,2})$/, "$1.$2");
export const template =
  "name_en,price,stock,category,name_so,image,id,description_en,description_so,originalPrice,gallery\r\n";
export const itemId = (row: Draft) =>
  row.id.trim() ||
  row.name_en
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 120);

// Preserve quoted commas, escaped quotes and multiline descriptions.
function cells(input: string, separator: string) {
  const result: string[][] = [];
  let row: string[] = [],
    value = "",
    quoted = false;
  const text = input.replace(/\r\n?/g, "\n") + "\n";
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"' && quoted && text[i + 1] === '"') {
      value += '"';
      i++;
      continue;
    }
    if (c === '"' && (quoted || value === "")) {
      quoted = !quoted;
      continue;
    }
    if (!quoted && (c === separator || c === "\n")) {
      row.push(value.trim());
      value = "";
      if (row.length > 64) throw Error("Keep your file to 64 columns or fewer.");
      if (c === "\n") {
        if (row.some(Boolean)) result.push(row);
        row = [];
      }
    } else value += c;
  }
  if (quoted) throw Error("Close the quotation marks in your list and try again.");
  return result;
}

export function textRows(input: string): string[][] {
  const source = input.replace(/^\uFEFF/, "").trim();
  if (source.length > 300000) throw Error("Split the list into smaller files.");
  const first = source.split(/\r?\n/, 1)[0];
  const separator = ["\t", ";", "|", ","].find(
    (c) =>
      first.includes(c) &&
      (c !== "," ||
        first.split(c).some((item) => field(item) === "price") ||
        !/\d,\d{1,2}\s*(?:USD|\$)/i.test(first)),
  );
  if (separator) return cells(source, separator);
  // Keep unrecognized lines visible so staff can correct or remove them.
  return source
    .split(/\r?\n/)
    .filter((v) => v.trim())
    .map((line) => {
      const item = line
        .replace(/^[\s\-•*]+/, "")
        .replace(/\*/g, "")
        .trim();
      if (item.length > 512) return [item, ""];
      const parsed =
        item.match(
          /^(.+?)\s*(?:[-–—:=]\s*|\s+)?((?:\$|USD)\s*\d+(?:[.,]\d+)?|\d+(?:[.,]\d+)?\s*(?:\$|USD))(?:\s*(?:[x×]|qty|stock)\s*(\d+))?$/i,
        ) || item.match(/^(.+?)\s*[-–—:=]\s*(\d+(?:[.,]\d+)?)$/);
      return parsed ? [parsed[1], parsed[2], parsed[3] || ""] : [item, ""];
    });
}

// CSV exports store an array. The review form and hand-edited sheets use one URL per line.
function editableGallery(value: string) {
  if (!value.startsWith("[")) return value;
  try {
    const photos: unknown = JSON.parse(value);
    if (Array.isArray(photos) && photos.every((p) => typeof p === "string" && p.trim() && !/[\r\n]/.test(p)))
      return photos.join("\n");
  } catch {
    // Keep malformed text visible so the reviewer can correct it.
  }
  return value;
}

export function prepare(data: string[][], categories: Category[], defaultGroup: string) {
  const entries = data.filter((row) => row.some((v) => v.trim()));
  if (!entries.length) throw Error("No products found. Check that the sheet has text.");
  const columns = entries[0].map(field);
  const header = columns.includes("name_en") || columns.includes("price");
  if (header && !(columns.includes("name_en") && columns.includes("price")))
    throw Error("Add both name and price columns to the first row.");
  const mapping: (Key | undefined)[] = header
    ? columns
    : ["name_en", "price", "stock", "category_id", "name_so", "image"];
  const mapped = mapping.filter(Boolean);
  if (mapped.length !== new Set(mapped).size)
    throw Error("Duplicate column headings. Keep one column per field.");
  const rows = entries.slice(header ? 1 : 0);
  if (!rows.length) throw Error("Add product rows below the headings.");
  if (rows.length > maxItems)
    throw Error("Import up to " + maxItems + " rows per batch. Split this list first.");
  return rows.map((row) => {
    if (row.slice(mapping.length).some((v) => v?.trim()))
      throw Error("A row has more columns than expected. Check separators and quotation marks.");
    const result = Object.fromEntries(keys.map((k) => [k, (row[mapping.indexOf(k)] || "").trim()])) as Draft;
    const key = normalize(result.category_id);
    const category = categories.find((c) =>
      [c.id, c.slug, c.name_en, c.name_so].some((s) => s && normalize(s) === key),
    );
    result.category_id = key ? category?.id || result.category_id : defaultGroup;
    result.price = amount(result.price);
    result.originalPrice = amount(result.originalPrice);
    if (/^0(?:\.0{1,2})?$/.test(result.originalPrice)) result.originalPrice = "";
    result.stock ||= "0";
    result.gallery = editableGallery(result.gallery);
    return result;
  });
}

const isPrice = (s: string) => /^\d{1,6}(?:\.\d{1,2})?$/.test(s) && Number(s) > 0;
function validate(row: Draft, catalog: Catalog, gallery: string[]) {
  if (!row.name_en.trim() || row.name_en.trim().length > 200) return "Enter a name up to 200 characters.";
  if (!/^[a-zA-Z0-9_-]{1,150}$/.test(itemId(row)))
    return "Enter an ID with letters, numbers, hyphens or underscores.";
  if (!isPrice(row.price)) return "Check the USD price. Use up to two decimals.";
  if (row.originalPrice && !isPrice(row.originalPrice)) return "Check the original price.";
  if (!/^\d+$/.test(row.stock) || Number(row.stock) > 1000000)
    return "Stock must be a whole number from 0 to 1,000,000.";
  if (!catalog.categories.some((c) => c.id === row.category_id)) return "Choose an existing category.";
  const cover = row.image.trim();
  if (cover && !validGalleryPhoto(cover)) return "Use an HTTPS photo URL or a shop image for the cover.";
  if (gallery.length && !cover) return "Choose a cover photo before adding extra angles.";
  if (gallery.length > maxGalleryPhotos) return "Use up to " + maxGalleryPhotos + " extra photos.";
  if (gallery.some((photo) => !validGalleryPhoto(photo)))
    return "Use one HTTPS or shop image URL per line in Extra photos.";
  if (new Set([cover, ...gallery]).size !== 1 + gallery.length)
    return "Remove repeated photos, including the cover.";
  if (row.name_so.length > 200 || row.description_en.length > 4000 || row.description_so.length > 4000)
    return "Shorten the translation or description.";
  return "";
}
export function review(rows: Draft[], catalog: Catalog) {
  const ids = new Set(catalog.products.map((p) => normalize(p.id)));
  const names = new Set(catalog.products.map((p) => normalize(p.name_en)));
  return rows.map((row) => {
    const name_en = row.name_en.trim(),
      id = itemId(row);
    const gallery = row.gallery
      .split(/[\r\n]+/)
      .map((url) => url.trim())
      .filter(Boolean);
    const issue =
      validate(row, catalog, gallery) ||
      (ids.has(normalize(id)) || names.has(normalize(name_en))
        ? "Name or ID already used. Edit this row or remove it."
        : "");
    ids.add(normalize(id));
    names.add(normalize(name_en));
    return {
      issue,
      draft: {
        ...row,
        id,
        name_en,
        name_so: row.name_so.trim() || name_en,
        price: Number(row.price),
        originalPrice: row.originalPrice ? Number(row.originalPrice) : null,
        stock: Number(row.stock),
        image: row.image.trim() || placeholder,
        gallery,
      },
    };
  });
}
