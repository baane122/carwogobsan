import { z } from "zod";
import { ApiError, body, endpoint, json } from "@/lib/server/supabase";
import { appOrigin, paymentDb, stripeClient, stripeReady } from "@/lib/payment-server";

export const runtime = "nodejs";

const requestSchema = z.object({
  order_id: z.uuid(),
  idempotency_key: z.uuid(),
  status_only: z.boolean().optional(),
});

export const POST = endpoint(async (request) => {
  if (!stripeReady()) throw new ApiError(503, "Card payments are unavailable.");
  const { order_id, idempotency_key, status_only } = requestSchema.parse(await body(request));
  const response = await paymentDb(
    "cg_orders?payment_method=eq.stripe&select=id,idempotency_key,status,payment_status,total,created_at&id=eq." +
      order_id,
  );
  const [order] = await response.json();
  if (!order || order.idempotency_key !== idempotency_key) throw new ApiError(404, "Order unavailable.");
  if (status_only || order.payment_status === "paid")
    return json({ status: order.status, payment_status: order.payment_status });
  const cents = Math.round(order.total * 100);
  if (
    order.status !== "pending" ||
    order.payment_status !== "pending" ||
    !Number.isSafeInteger(cents) ||
    cents < 50 ||
    cents > 99999999 ||
    Date.now() - Date.parse(order.created_at) > 23 * 3600 * 1000
  )
    throw new ApiError(409, "This order is no longer payable online. Please contact the store.");
  const [setting] = await (await paymentDb("cg_settings?key=eq.stripe_enabled&select=value")).json();
  if (setting?.value !== true) throw new ApiError(409, "Card payments are unavailable.");

  const origin = appOrigin();
  const session = await stripeClient().checkout.sessions.create(
    {
      mode: "payment",
      allowed_payment_method_types: ["card"],
      client_reference_id: order.id,
      metadata: { shop: "carwogobsan", order_id: order.id },
      line_items: [
        {
          quantity: 1,
          price_data: {
            unit_amount: cents,
            currency: "usd",
            product_data: { name: "Carwo Gobsan · " + order.id.slice(0, 8).toUpperCase() },
          },
        },
      ],
      success_url: origin + "/cart?checkout=return",
      cancel_url: origin + "/cart?checkout=cancel",
    },
    { idempotencyKey: "cg-checkout-" + order.id },
  );

  if (!session.url) throw new ApiError(503, "Could not start checkout.");
  return json({ url: session.url });
});
