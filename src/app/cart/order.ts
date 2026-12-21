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
