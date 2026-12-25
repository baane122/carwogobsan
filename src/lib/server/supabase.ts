import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

export class ApiError extends Error {
  constructor(readonly status: number, message: string, readonly code?: string) {
    super(message);
  }
}

const conflictErrors: Record<string, string> = {
  key_conflict: "This checkout has changed. Please start a new order.",
  stock_reserved: "An open order needs this product. Hide it until all orders are fulfilled.",
  stock_unavailable: "An item is no longer available in the requested quantity.",
  price_changed: "An item price changed. Please refresh the cart.",
  zone_unavailable: "Please choose an available delivery area.",
  fee_changed: "Delivery rates have changed. Please confirm the new amount.",
  payment_unavailable: "This payment method is unavailable.",
  order_limit: "Too many recent orders. Please try again later.",
  order_closed: "This order is already closed.",
};

const validationErrors: Record<string, string> = {
  invalid_order: "Please review the order details.",
  invalid_contact: "Check your name and phone number.",
  invalid_items: "Please review the items in your cart.",
  invalid_delivery: "Please review the delivery area and address.",
  invalid_payment: "Check the selected payment method.",
  invalid_reference: "Please check the transaction reference.",
};

function providerError(status: number, code: string, message: string) {
  if (status === 429) return new ApiError(429, "Too many requests. Please wait and try again.");
  if (status === 401) return new ApiError(401, "Sign in again to continue.");
  if (status === 403) return new ApiError(403, "Access denied.");
  if (code === "23505") return new ApiError(409, "This entry already exists.", code);
  if (code === "23503") return new ApiError(409, "This entry is linked to another record. Check the related records first.", code);
  if (code === "P0001" && Object.hasOwn(conflictErrors, message))
    return new ApiError(409, conflictErrors[message], message);
  if (code === "22023" && Object.hasOwn(validationErrors, message))
    return new ApiError(400, validationErrors[message], message);
  if (code === "23514" || code === "23502" || code.startsWith("22"))
    return new ApiError(400, "Please check the supplied fields.");
  // Never forward database details, upstream URLs or order contents to clients.
  return new ApiError(503, "The store service is temporarily unavailable.");
}

export function projectUrl() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "");
  if (!url) throw new ApiError(503, "The store service is not configured.");
  return url;
}

type Options = {
  token?: string;
  method?: "POST" | "PATCH" | "DELETE" | "GET";
  body?: unknown;
  prefer?: string;
  contentType?: string;
  homePreview?: boolean;
};

export async function supabase<T>(path: string, options: Options = {}): Promise<T> {
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!key) throw new ApiError(503, "The store service is not configured.");
  const { token, method = "GET", body, prefer, contentType } = options;
  const headers = new Headers({ apikey: key });
  if (token) headers.set("Authorization", "Bearer " + token);
  if (prefer) headers.set("Prefer", prefer);
  if (body !== undefined) headers.set("Content-Type", contentType || "application/json");
  const response = await fetch(projectUrl() + path, {
    method, headers, redirect: "error",
    // Anonymous storefront preview only. Authenticated and live requests never enter this cache.
    ...(options.homePreview && !token && method === "GET"
      ? { next: { revalidate: 60 } }
      : { cache: "no-store" as const }),
    signal: AbortSignal.timeout(12000),
    body: contentType ? body as BodyInit : JSON.stringify(body),
  });
  if (!response.ok) {
    if (path.startsWith("/auth/v1/token") && [400, 401, 422].includes(response.status))
      throw new ApiError(401, "Check the email and password and try again.");
    const details = await response.json().catch(() => ({}));
    throw providerError(response.status, String(details?.code || ""), String(details?.message || ""));
  }
  if (response.status === 204) return undefined as T;
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export function rest<T>(query: string, options?: Options) {
  return supabase<T>("/rest/v1/" + query, options);
}

// Keep paging through the catalog and order history beyond PostgREST's default limit.
// Callers supply deterministic ordering with a unique tie-breaker.
export async function rows<T>(query: string, token?: string, homePreview = false): Promise<T[]> {
  const result: T[] = [];
  const limit = 1000;
  for (;;) {
    const page = await rest<T[]>(query + "&limit=" + limit + "&offset=" + result.length, { token, homePreview });
    result.push(...page);
    if (page.length < limit) return result;
  }
}

export const sessionCookie = "cg-admin";

export function getToken(request: NextRequest) {
  const token = request.cookies.get(sessionCookie)?.value;
  if (!token || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token))
    throw new ApiError(401, "Sign in to continue.");
  return token;
}

export async function verifyAdmin(token: string) {
  const allowed = await rest<boolean>("rpc/cg_is_admin", { token, method: "POST", body: {} });
  if (allowed !== true) throw new ApiError(403, "Store administrator access is required.");
  return token;
}

export async function admin(request: NextRequest) {
  return verifyAdmin(getToken(request));
}

export function publicOrAdmin(request: NextRequest) {
  return request.nextUrl.searchParams.get("admin") === "1" ? admin(request) : undefined;
}

export async function body(request: NextRequest) {
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json")
    throw new ApiError(415, "Expected JSON data.");
  if (Number(request.headers.get("content-length")) > 65536)
    throw new ApiError(413, "Request too large.");
  const text = await request.text();
  if (text.length > 65536) throw new ApiError(413, "Request too large.");
  try { return JSON.parse(text) as unknown; }
  catch { throw new ApiError(400, "Invalid JSON data."); }
}

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

export function endpoint(handler: (request: NextRequest) => Promise<NextResponse>) {
  return async (request: NextRequest) => {
    try {
      if (!["GET", "HEAD"].includes(request.method)) {
        const origin = request.headers.get("origin");
        const host = request.headers.get("host") || request.nextUrl.host;
        if (request.headers.get("sec-fetch-site") === "cross-site" ||
            (origin && (origin === "null" || ![`https://${host}`, `http://${host}`].includes(origin))))
          throw new ApiError(403, "Only requests from this store are allowed.");
      }
      return await handler(request);
    } catch (error) {
      if (error instanceof z.ZodError) {
        const field = error.issues[0]?.path.join(".");
        return json({ error: field ? "Please check the " + field + " field." : "Please check the supplied data." }, 400);
      }
      if (error instanceof ApiError)
        return json({ error: error.message, code: error.code }, error.status);
      return json({ error: "Unable to reach the store service. Please try again." }, 503);
    }
  };
}
