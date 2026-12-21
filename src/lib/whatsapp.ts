import { whatsappLink } from "./delivery";

export const draftFields = {
  items: "Items & quantities",
  totals: "Prices & fees",
  destination: "Delivery or pickup",
  contact: "Name & phone",
  link: "Product link",
};

const blocks = "\n\n{items}\n{link}\n\n{totals}\n\n{destination}\n{contact}";
export const defaultDrafts = {
  wa_quote_en:
    "💬 *Carwo Gobsan · Quote*\nSalaan! Could you confirm availability and quote the total, including delivery if needed?" +
    blocks,
  wa_quote_so:
    "💬 *Carwo Gobsan · Qiime*\nSalaan! Alaabtan ma haysaan? Fadlan ii soo sheega qiimaha iyo kharashka keenista haddii loo baahdo." +
    blocks,
  wa_order_en:
    "🛍️ *Carwo Gobsan · Order*\nSalaan! I’d like to place an order. Please confirm availability and the final price." +
    blocks,
  wa_order_so:
    "🛍️ *Carwo Gobsan · Dalab*\nSalaan! Waxaan rabaa inaan dalbado. Fadlan ii xaqiijiya helitaanka iyo qiimaha guud." +
    blocks,
};

export type DraftKey = keyof typeof defaultDrafts;
export function draftKey(quote: boolean, so: boolean): DraftKey {
  return `wa_${quote ? "quote" : "order"}_${so ? "so" : "en"}`;
}

type DraftItem = { name: string; nameSo?: string; quantity: number; price: number };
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
const usd = (value: number) => "$" + value.toFixed(2);
const singleLine = (value?: string) => value?.replace(/\s+/g, " ").trim() || "";

export function draftIssue(value: string): string {
  if (!value.trim()) return "Add a message or restore the default.";
  if (value.length > 750) return "Shorten the message to 750 characters.";
  if (/[{}]/.test(value.replace(/\{(items|totals|destination|contact|link)\}/g, "")))
    return "Use the field buttons below to fix an unrecognized placeholder.";
  return "";
}

// Only explicit shopping fields enter a draft. Payment credentials, proof of
// payment, GPS coordinates, order tokens and checkout notes stay out of chat.
export function renderDraft(draft: Draft, template?: string) {
  const { so, quote, items = [], fee, pickup, link } = draft;
  const source = template && !draftIssue(template) ? template.trim() : defaultDrafts[draftKey(quote, so)];
  const subtotal = items.reduce((acc, i) => acc + i.quantity * Math.round(i.price * 100), 0) / 100;
  const lines = items.map((i) => {
    const name = singleLine((so && i.nameSo) || i.name);
    const linePrice = usd(i.price * i.quantity);
    return link
      ? `*${name}*\n${i.quantity} × ${usd(i.price)} = ${linePrice}`
      : `${i.quantity} × ${name} · ${linePrice}`;
  });
  const delivery = so ? "Keenista" : "Delivery";
  const totals = [];
  if (items.length && !link) {
    if (!pickup && fee !== undefined) {
      totals.push((so ? "Alaabta" : "Subtotal") + " · " + usd(subtotal));
      totals.push(
        delivery +
          " · " +
          (fee === null
            ? so
              ? "Fadlan xaqiijiya"
              : "Please confirm"
            : fee === 0
              ? so
                ? "Bilaash"
                : "Free"
              : usd(fee)),
      );
    }
    if (pickup || typeof fee === "number")
      totals.push("*" + (so ? "Wadarta" : "Total") + " · " + usd(subtotal + (fee || 0)) + "*");
    else if (fee === undefined)
      totals.push("*" + (so ? "Alaabta" : "Subtotal") + " · " + usd(subtotal) + "*");
  }
  const destination = singleLine(draft.destination);
  const info: Record<Field, string> = {
    items: lines.join("\n"),
    totals: totals.join("\n"),
    destination:
      quote && !items.length && destination
        ? (so ? "📍 Qiimaha keenista · " : "📍 Delivery quote · ") + destination
        : pickup
          ? so
            ? "🏬 Dukaanka ayaan ka qaadayaa"
            : "🏬 Store pickup"
          : destination
            ? "📍 " + destination
            : "",
    contact: [singleLine(draft.name), singleLine(draft.phone)].filter(Boolean).join(" · "),
    link: link || "",
  };
  // Customers keep the contents of their cart even if an editor removes a field.
  // Replacements run in one pass, so placeholders in item names stay literal.
  const remaining = new Set(fields);
  const text = source.replace(/\{(\w+)\}/g, (_, field: Field) =>
    remaining.delete(field) ? info[field] : "",
  );
  const extra = Array.from(remaining)
    .map((field) => info[field])
    .filter(Boolean)
    .join("\n");
  const result = [text, extra]
    .join("\n\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return result || renderDefaultGreeting(quote, so);
}

function renderDefaultGreeting(quote: boolean, so: boolean) {
  return defaultDrafts[draftKey(quote, so)].split("\n\n")[0];
}

export function draftUrl(settings: Record<string, string>, draft: Draft) {
  const message = renderDraft(draft, settings[draftKey(draft.quote, draft.so)]);
  // A pasted, truncated Unicode character must not break the order button.
  const safe = Array.from(message, (c) => (c.length === 1 && /[\uD800-\uDFFF]/.test(c) ? "�" : c)).join("");
  return whatsappLink(safe, settings.whatsapp);
}
