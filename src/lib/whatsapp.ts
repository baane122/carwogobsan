import { whatsappLink } from "./delivery";
import { selectionCode } from "./selection-code";

export const draftFields = {
  items: "Items & quantities",
  totals: "Prices & fees",
  destination: "Delivery or pickup",
  contact: "Name & phone",
  link: "Photo link",
};

const blocks = "\n\n{items}\n\n{totals}\n{destination}\n{contact}\n\n{link}";
export const defaultDrafts = {
  wa_quote_en: "*Salaan, Carwo Gobsan!* 👋\nCould you confirm availability and the final price?" + blocks,
  wa_quote_so: "*Salaan, Carwo Gobsan!* 👋\nAlaabtan ma haysaan? Fadlan ii soo sheega qiimaha guud." + blocks,
  wa_order_en: "*Salaan, Carwo Gobsan!* 👋\nI’d like to place this order." + blocks,
  wa_order_so: "*Salaan, Carwo Gobsan!* 👋\nWaxaan rabaa inaan dalbado alaabtan." + blocks,
};

export type DraftKey = keyof typeof defaultDrafts;
export function draftKey(quote: boolean, so: boolean): DraftKey {
  return `wa_${quote ? "quote" : "order"}_${so ? "so" : "en"}`;
}

export type DraftItem = {
  id?: string;
  image?: string;
  name: string;
  nameSo?: string;
  quantity: number;
  price: number;
};
export type Draft = {
  so: boolean;
  quote: boolean;
  items?: DraftItem[];
  link?: string;
  pickup?: boolean;
  destination?: string;
  fee?: number | null;
  name?: string;
  phone?: string;
};

type Field = keyof typeof draftFields;
const fields = Object.keys(draftFields) as Field[];
const usd = (cents: number) => "$" + (cents / 100).toFixed(2);
const singleLine = (value?: string) => value?.replace(/\s+/g, " ").trim() || "";

export function draftIssue(value: string): string {
  if (!value.trim()) return "Add a message or restore the default.";
  if (value.length > 750) return "Shorten the message to 750 characters.";
  if (/[{}]/.test(value.replace(/\{(items|totals|destination|contact|link)\}/g, "")))
    return "Use the field buttons below to fix an unrecognized placeholder.";
  return "";
}

export function selectionUrl(draft: Draft) {
  const code = selectionCode(draft);
  return code ? "https://carwogobsan.com/s/" + code : "";
}

// Keep payment references, private tracking tokens, coordinates and notes out
// of both messages and links. The link only identifies published products.
export function renderDraft(draft: Draft, template?: string) {
  const { so, quote, items = [], fee, pickup } = draft;
  const photo = selectionUrl(draft);
  const link = photo || draft.link || "";
  const destination = singleLine(draft.destination);
  let source = template && !draftIssue(template) ? template.trim() : defaultDrafts[draftKey(quote, so)];
  if (!items.length && quote && source === defaultDrafts[draftKey(quote, so)]) {
    source =
      (destination
        ? so
          ? "*Salaan, Carwo Gobsan!*\nWaa imisa kharashka keenistu?"
          : "*Salaan, Carwo Gobsan!*\nHow much is delivery to this area?"
        : so
          ? "*Salaan, Carwo Gobsan!*\nMa heli karaa qiimaha alaab aan raadinayo?"
          : "*Salaan, Carwo Gobsan!*\nCould I get a price for an item I’m looking for?") + blocks;
  }
  const subtotal = items.reduce((acc, i) => acc + i.quantity * Math.round(i.price * 100), 0);
  const lines = items.map((i) => {
    const name = singleLine((so && i.nameSo) || i.name);
    return i.quantity + " × " + name + " · " + usd(i.quantity * Math.round(i.price * 100));
  });
  const delivery = so ? "Keenista" : "Delivery";
  const totals: string[] = [];
  if (items.length) {
    if (!pickup && (fee == null || fee > 0))
      totals.push("*" + (so ? "Alaabta" : "Subtotal") + "  " + usd(subtotal) + "*");
    if (!pickup && fee !== undefined)
      totals.push(
        delivery +
          " · " +
          (fee === null
            ? so
              ? "Qiimaha ii sheeg"
              : "Please quote"
            : fee === 0
              ? so
                ? "Bilaash"
                : "Free"
              : usd(Math.round(fee * 100))),
      );
    if (pickup || typeof fee === "number")
      totals.push(
        "*" +
          (so ? "Wadarta" : "Total") +
          "  " +
          usd(subtotal + (pickup ? 0 : Math.round((fee || 0) * 100))) +
          "*",
      );
  }
  const info: Record<Field, string> = {
    items: lines.join("\n"),
    totals: totals.join("\n"),
    destination: pickup
      ? so
        ? "🏬 Ka qaadasho dukaanka"
        : "🏬 Store pickup"
      : destination
        ? "📍 " + destination
        : "",
    contact: [singleLine(draft.name), singleLine(draft.phone)].filter(Boolean).join(" · "),
    link,
  };
  // A large cart can exceed mobile deep-link limits. The full illustrated list
  // remains available through the selection link, even in the compact draft.
  if (photo && lines.length > 8) {
    const count = items.reduce((n, item) => n + item.quantity, 0);
    info.items = so
      ? count + " alaab · Liiska iyo sawirrada"
      : count + " items · Full list and photos linked";
  }
  const remaining = new Set(fields);
  const text = source.replace(/\{(\w+)\}/g, (_, k: Field) => (remaining.delete(k) ? info[k] : ""));
  const extra = Array.from(remaining)
    .map((k) => info[k])
    .filter(Boolean)
    .join("\n");
  const result = [text, extra]
    .join("\n\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return result || defaultDrafts[draftKey(quote, so)].split("\n\n")[0];
}

export function draftUrl(settings: Record<string, string>, draft: Draft) {
  const message = renderDraft(draft, settings[draftKey(draft.quote, draft.so)]);
  const safe = Array.from(message, (c) => (c.length === 1 && /[\uD800-\uDFFF]/.test(c) ? "�" : c)).join("");
  return whatsappLink(safe, settings.whatsapp);
}
