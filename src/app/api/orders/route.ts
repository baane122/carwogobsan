import { z } from "zod";
import { admin, ApiError, body, endpoint, json, rest, rows } from "@/lib/server/supabase";
import { id, money, mutations, orderSchema } from "@/lib/server/records";
import { stripeReady } from "@/lib/payment-server";

export const dynamic = "force-dynamic";

const order = z.object({
  customer_name: z.string().trim().min(2).max(120),
  customer_phone: z.string().trim().transform(value => value.replace(/[ ()-]/g, "")).pipe(z.string().regex(/^[+]?[0-9]{7,15}$/)),
  items: z.array(z.object({ product_id: id, quantity: z.number().int().positive().max(99), price: money.positive().lt(1000000) })).min(1).max(50),
  delivery_option: z.enum(["delivery", "pickup"]),
  zone_id: z.string().max(150).nullish(),
  destination_lat: z.number().min(-90).max(90).nullish(),
  destination_lng: z.number().min(-180).max(180).nullish(),
  city: z.string().trim().max(100).nullish(),
  district: z.string().trim().max(100).nullish(),
  address: z.string().trim().max(300).nullish(),
  notes: z.string().trim().max(1000).nullish(),
  delivery_fee: money.max(100000).nullable(),
  payment_method: z.enum(["cash", "zaad", "edahab", "stripe"]),
  payment_reference: z.string().trim().max(100).nullish(),
  idempotency_key: z.string().uuid(),
});

export const GET = endpoint(async request => {
  const token = await admin(request);
  const columns = "id,customer_name,customer_phone,items,subtotal,total,delivery_fee,delivery_option,zone_id,city,district,address,notes,payment_method,payment_reference,payment_status,status,created_at,updated_at";
  const orders = await rows("cg_orders?select=" + columns + "&order=created_at.desc,id.asc", token);
  return json({ orders });
});

export const POST = endpoint(async request => {
  const payload = order.parse(await body(request));
  if ((payload.destination_lat == null) !== (payload.destination_lng == null) ||
      (payload.delivery_option === "pickup" && payload.destination_lat != null))
    throw new ApiError(400, "Check the delivery location.", "invalid_delivery");
  if (payload.delivery_option === "delivery" && (!payload.zone_id || !payload.address || payload.address.length < 3 ||
      (payload.zone_id === "other" && (!payload.city || payload.city.length < 2))))
    throw new ApiError(400, "Please review the delivery area and address.", "invalid_delivery");
  if (new Set(payload.items.map(item => item.product_id)).size !== payload.items.length)
    throw new ApiError(400, "Please combine identical cart items.", "invalid_items");
  // An empty reference reserves payment at handoff only when no merchant number is configured.
  // The database verifies the active merchant setting in the same transaction as the order.
  if (["zaad", "edahab"].includes(payload.payment_method) && payload.payment_reference && payload.payment_reference.length < 3)
    throw new ApiError(400, "Please check the transaction reference.", "invalid_reference");
  if (payload.payment_method === "stripe" && !stripeReady())
    throw new ApiError(409, "Card payments are unavailable.", "payment_unavailable");
  // The RPC locks stock, verifies the submitted prices against the live catalog,
  // recomputes delivery and totals, and commits the stock and receipt together.
  const receipt = await rest("rpc/cg_create_order", { method: "POST", body: { payload } });
  return json({ order: receipt }, 201);
});

export const { PATCH } = mutations("orders", orderSchema);
