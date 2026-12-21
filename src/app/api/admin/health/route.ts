import { admin, endpoint, json, rest, supabase } from "@/lib/server/supabase";
import { stripeReady } from "@/lib/payment-server";

export const dynamic = "force-dynamic";

type Status = "ok" | "warning" | "error";
type Outcome = { status: Status; message: string };
async function check(name: string, probe: () => Promise<Outcome>) {
  const started = Date.now();
  let result: Outcome;
  try {
    result = await probe();
  } catch {
    result = { status: "error", message: "Request failed. Check service access and try again." };
  }
  return { name, ...result, latency: Date.now() - started };
}

export const GET = endpoint(async (request) => {
  const token = await admin(request);
  const checks = await Promise.all([
    check("Administrator access", async () => {
      await supabase("/auth/v1/user", { token });
      return { status: "ok", message: "Signed in with a verified administrator account." };
    }),
    ...(["products", "categories", "delivery_zones", "orders"] as const).map((table, i) =>
      check(["Products", "Categories", "Delivery zones", "Order management"][i], async () => {
        const result = await rest<unknown[]>("cg_" + table + "?select=id&limit=1", {
          token: table === "orders" ? token : undefined,
        });
        if (!result.length && table !== "orders")
          return { status: "warning", message: "No public entries are available." };
        return {
          status: "ok",
          message:
            table === "orders" ? "Administrator order access is working." : "Storefront data is available.",
        };
      }),
    ),
    check("Image storage", async () => {
      await supabase("/storage/v1/object/list/cg-images", {
        token,
        method: "POST",
        body: { prefix: "", limit: 1 },
      });
      return { status: "ok", message: "Store image bucket is accessible." };
    }),
    check("Rider tracking", async () => {
      const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
      if (!key || (process.env.TRACKING_SECRET?.length || 0) < 32)
        return { status: "warning", message: "Tracking setup is incomplete." };
      const result = await fetch(
        process.env.NEXT_PUBLIC_SUPABASE_URL + "/rest/v1/cg_tracking?select=order_id&limit=0",
        {
          cache: "no-store",
          headers: { apikey: key, ...(key.startsWith("ey") ? { Authorization: "Bearer " + key } : {}) },
          signal: AbortSignal.timeout(8000),
        },
      );
      if (!result.ok) throw Error();
      return { status: "ok", message: "Private tracking and rider locations are available." };
    }),
    check("Store settings", async () => {
      const settings = await rest<{ key: string; value: unknown }[]>("cg_settings?select=key,value");
      const values = Object.fromEntries(settings.map((row) => [row.key, row.value]));
      const methods = [
        values.zaad && "ZAAD",
        values.edahab && "eDahab",
        values.stripe_enabled && stripeReady() && "Stripe",
      ].filter(Boolean);
      if (values.stripe_enabled && !stripeReady())
        return { status: "warning", message: "Stripe is selected but server configuration is incomplete." };
      return methods.length
        ? { status: "ok", message: "Cash accepted. Checkout configured for " + methods.join(", ") + "." }
        : { status: "ok", message: "Cash, ZAAD and eDahab are collected by staff at handoff." };
    }),
  ]);
  return json({
    status: checks.every((c) => c.status === "ok") ? "healthy" : "degraded",
    checked_at: new Date().toISOString(),
    checks,
  });
});
