import "server-only";
import Stripe from "stripe";

export function appOrigin() {
  const url = new URL(process.env.NEXT_PUBLIC_APP_URL || "");
  const local = ["localhost", "127.0.0.1"].includes(url.hostname);
  if (
    (url.protocol !== "https:" && !(local && process.env.NODE_ENV !== "production")) ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.hash ||
    url.search
  ) {
    throw new Error("Invalid app origin");
  }
  return url.origin;
}

export function stripeReady() {
  try {
    const production =
      process.env.VERCEL_ENV === "production" ||
      ["carwogobsan.com", "www.carwogobsan.com"].includes(new URL(appOrigin()).hostname);
    const key = process.env.STRIPE_SECRET_KEY ?? "";
    return Boolean(
      appOrigin() &&
      (key.startsWith("sk_live_") || (!production && key.startsWith("sk_test_"))) &&
      process.env.STRIPE_WEBHOOK_SECRET?.startsWith("whsec_") &&
      process.env.SUPABASE_SERVICE_ROLE_KEY &&
      process.env.NEXT_PUBLIC_SUPABASE_URL,
    );
  } catch {
    return false;
  }
}

export function stripeClient() {
  return new Stripe(process.env.STRIPE_SECRET_KEY!, { timeout: 10000, maxNetworkRetries: 1 });
}

// Only call this from server routes with hardcoded paths or UUID-validated parameters.
export async function paymentDb(path: string, method: "GET" | "POST" | "PATCH" = "GET", data?: object) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const response = await fetch(process.env.NEXT_PUBLIC_SUPABASE_URL + "/rest/v1/" + path, {
    method,
    headers: {
      apikey: key,
      ...(key.startsWith("sb_secret_") ? {} : { Authorization: "Bearer " + key }),
      "Content-Type": "application/json",
    },
    body: data ? JSON.stringify(data) : undefined,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error("Payment database request failed");
  return response;
}
