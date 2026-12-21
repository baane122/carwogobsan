import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { z } from "zod";
import { paymentDb, stripeClient } from "@/lib/payment-server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!signature) return new Response(null, { status: 400 });
  if (!secret || !process.env.STRIPE_SECRET_KEY || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return new Response(null, { status: 503 });
  }

  let event: Stripe.Event;
  try {
    event = stripeClient().webhooks.constructEvent(await request.text(), signature, secret);
  } catch {
    return new Response(null, { status: 400 });
  }
  if (event.type === "checkout.session.completed" || event.type === "checkout.session.expired") {
    const session = event.data.object;
    const id = session.metadata?.order_id;
    if (
      session.metadata?.shop !== "carwogobsan" ||
      !z.uuid().safeParse(id).success ||
      id !== session.client_reference_id ||
      session.currency !== "usd" ||
      session.mode !== "payment" ||
      session.livemode !== process.env.STRIPE_SECRET_KEY.startsWith("sk_live_")
    ) {
      return NextResponse.json({ ignored: true });
    }
    try {
      if (event.type === "checkout.session.completed" && session.payment_status === "paid") {
        await paymentDb("rpc/cg_mark_stripe_paid", "POST", {
          order_id: id,
          session_id: session.id,
          amount_cents: session.amount_total,
        });
      } else if (event.type === "checkout.session.expired" && session.status === "expired") {
        // The database restocks once on the pending -> cancelled transition.
        await paymentDb(
          "cg_orders?id=eq." + id + "&payment_method=eq.stripe&payment_status=eq.pending&status=eq.pending",
          "PATCH",
          { status: "cancelled", payment_status: "failed" },
        );
      }
    } catch {
      // Request a retry. Never record a payment from the browser return URL.
      return new Response(null, { status: 503 });
    }
  }
  return NextResponse.json({ received: true });
}
