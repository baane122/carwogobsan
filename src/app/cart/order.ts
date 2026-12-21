import type { CartItem } from "@/lib/store";
import { whatsappLink } from "@/lib/delivery";

export type Settings = {
  zaad?: string;
  edahab?: string;
  stripe_enabled?: boolean;
  whatsapp?: string;
  phone?: string;
};

export type Payment = "zaad" | "edahab" | "cash" | "stripe";
export type Receipt = {
  id: string;
  status: string;
  payment_status: string;
  delivery_fee: number | null;
  subtotal: number;
  total: number | null;
  method: Payment;
  key: string;
  pickup: boolean;
};

export function openChat(options: {
  so: boolean;
  quote: boolean;
  items: CartItem[];
  number?: string;
  delivery: string;
  subtotal: number;
  fee: number | null;
  name: string;
  phone: string;
}) {
  const { so, quote, items, number, delivery, subtotal, fee, name, phone } = options;
  const money = (n: number) => "$" + n.toFixed(2);
  const message = [
    so ? "*Salaan Carwo Gobsan!*" : "*Hi Carwo Gobsan!*",
    quote
      ? so
        ? "Fadlan ii soo sheeg qiimaha alaabtan iyo gaadhsiinteeda."
        : "Could you quote these items and delivery?"
      : so
        ? "Waxaan dalbanayaa alaabtan."
        : "I’d like to order these items.",
    "",
    ...items.map(
      (i) => i.quantity + " × " + ((so && i.nameSo) || i.name) + " · " + money(i.quantity * i.price),
    ),
    "",
    (so ? "Alaabta · " : "Subtotal · ") + money(subtotal),
    (so ? "Gaadhsiinta · " : "Delivery · ") +
      (fee == null ? (so ? "Xaqiiji" : "Please confirm") : money(fee)),
    fee == null ? "" : "*" + (so ? "Wadarta · " : "Total · ") + money(subtotal + fee) + "*",
    delivery,
    [name, phone].filter(Boolean).join(" · "),
  ]
    .filter((line) => line !== "")
    .join("\n");
  window.open(whatsappLink(message, number), "_blank", "noopener,noreferrer");
}

export async function postOrderApi(path: string, data: object) {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    cache: "no-store",
    signal: AbortSignal.timeout(25000),
  });
  const result = await response.json();
  if (!response.ok)
    throw Object.assign(new Error(result.error || "Connection failed"), { code: result.code });
  return result;
}

export const receiptKey = "cg-card-checkout";

export async function cardCheckout(receipt: Receipt, statusOnly: boolean): Promise<Receipt> {
  const data = await postOrderApi("/api/payments/session", {
    order_id: receipt.id,
    idempotency_key: receipt.key,
    status_only: statusOnly,
  });
  if (data.url) window.location.assign(data.url);
  return {
    ...receipt,
    status: data.status || receipt.status,
    payment_status: data.payment_status || receipt.payment_status,
  };
}
