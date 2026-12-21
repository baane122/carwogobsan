import "server-only";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { ApiError, projectUrl } from "./supabase";

const HOUR = 3_600_000;
const capability = z.object({
  role: z.enum(["driver", "customer"]),
  order: z.uuid(),
  expires: z.number().int().positive(),
  version: z.uuid().optional(),
});
type Capability = z.infer<typeof capability>;
type Order = { id: string; delivery_option: string; status: string; idempotency_key?: string };
type Tracking = {
  order_id: string;
  destination_lat: number | null;
  destination_lng: number | null;
  driver_version: string | null;
  driver_expires_at: string | null;
  driver_lat: number | null;
  driver_lng: number | null;
  driver_accuracy: number | null;
  driver_updated_at: string | null;
  eta_minutes: number | null;
  eta_updated_at: string | null;
};

function invalidLink() {
  return new ApiError(403, "This tracking link is invalid, expired or no longer active.");
}

function secret() {
  const key = process.env.TRACKING_SECRET;
  if (!key || key.length < 32) throw new ApiError(503, "Tracking is not configured.");
  return key;
}

// Role, scope, expiry and the revocable driver version are signed together.
// A link fragment stays out of HTTP request URLs and referrer headers.
function signature(payload: string) {
  return createHmac("sha256", secret()).update("cg-tracking-v1." + payload).digest("base64url");
}

function sign(scope: Capability) {
  const payload = Buffer.from(JSON.stringify(scope)).toString("base64url");
  return payload + "." + signature(payload);
}

export function bearer(request: Request): Capability {
  const parts = /^Bearer ([A-Za-z0-9_-]{1,512})\.([A-Za-z0-9_-]{43})$/.exec(request.headers.get("authorization") || "");
  if (!parts || !timingSafeEqual(Buffer.from(parts[2]), Buffer.from(signature(parts[1])))) throw invalidLink();
  let value: unknown;
  try { value = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")); }
  catch { throw invalidLink(); }
  const token = capability.safeParse(value);
  if (!token.success || token.data.expires <= Date.now()) throw invalidLink();
  return token.data;
}

function customerLink(id: string) {
  const expires = Date.now() + 30 * 24 * HOUR;
  return {
    customer_url: "/track#" + sign({ order: id, role: "customer", expires }),
    expires_at: new Date(expires).toISOString(),
  };
}

// Never accept raw URLs, database filters or table names from the client.
// This privileged client is private to the order-scoped operations below.
async function query<T>(path: string, method: "GET" | "POST" | "PATCH" = "GET", data?: object) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new ApiError(503, "Tracking is not configured.");
  const response = await fetch(projectUrl() + "/rest/v1/" + path, {
    method, redirect: "error", cache: "no-store", signal: AbortSignal.timeout(10000),
    headers: {
      apikey: key,
      ...(key.startsWith("sb_secret_") ? {} : { Authorization: "Bearer " + key }),
      ...(data ? { "Content-Type": "application/json", Prefer:
        method === "POST" ? "resolution=merge-duplicates,return=representation" : "return=representation" } : {}),
    },
    body: data ? JSON.stringify(data) : undefined,
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    if (error?.message === "driver_link_expired") throw invalidLink();
    if (error?.message === "order_closed") throw new ApiError(409, "This delivery has ended.");
    throw new ApiError(503, "Tracking is temporarily unavailable.");
  }
  return (await response.json() as T[])[0];
}

async function delivery(id: string, receiptKey?: string) {
  const order = await query<Order>("cg_orders?id=eq." + z.uuid().parse(id) +
    "&select=id,status,delivery_option" + (receiptKey ? ",idempotency_key" : ""));
  if (!order || order.delivery_option !== "delivery" || (receiptKey && order.idempotency_key !== receiptKey))
    throw new ApiError(404, "Delivery unavailable.");
  return order;
}

export async function receiptLink(orderId: string, receiptKey: string) {
  const order = await delivery(orderId, z.uuid().parse(receiptKey));
  return customerLink(order.id);
}

function finished(order: Order) {
  return order.status === "delivered" || order.status === "cancelled";
}

function fields(row?: Tracking) {
  const active = !!(row?.driver_version && row.driver_expires_at && Date.parse(row.driver_expires_at) > Date.now());
  const age = row?.eta_updated_at ? Math.max(0, Math.floor((Date.now() - Date.parse(row.eta_updated_at)) / 60000)) : 0;
  return {
    active,
    eta_minutes: row?.eta_minutes == null ? null : Math.max(0, row.eta_minutes - age),
    destination: row?.destination_lat == null || row.destination_lng == null ? null :
      { lat: row.destination_lat, lng: row.destination_lng },
    driver: !active || row?.driver_lat == null || row.driver_lng == null ? null :
      { lat: row.driver_lat, lng: row.driver_lng, accuracy: row.driver_accuracy, updated_at: row.driver_updated_at },
  };
}

function view(order: Order, row: Tracking | undefined, scope: Capability) {
  const state = fields(finished(order) ? undefined : row);
  if (scope.expires <= Date.now() || (scope.role === "driver" &&
      (!state.active || !scope.version || row?.driver_version !== scope.version))) throw invalidLink();
  return {
    order_id: order.id, status: order.status, role: scope.role,
    expires_at: new Date(scope.expires).toISOString(), ...state,
  };
}

export async function readPosition(scope: Capability) {
  const [order, row] = await Promise.all([
    delivery(scope.order), query<Tracking>("cg_tracking?order_id=eq." + scope.order),
  ]);
  return view(order, row, scope);
}

export const eta = z.number().int().min(1).max(1440).nullable();
const etaFields = (minutes?: number | null) => minutes === undefined ? {} : {
  eta_minutes: minutes, eta_updated_at: minutes === null ? null : new Date().toISOString(),
};
const revoked = {
  driver_version: null, driver_expires_at: null, driver_lat: null, driver_lng: null,
  driver_accuracy: null, driver_updated_at: null, ...etaFields(null),
};

export const locationInput = z.union([
  z.object({ stop: z.literal(true) }).strict(),
  z.object({
    lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180),
    accuracy: z.number().min(0).max(1000000).nullish(), eta_minutes: eta.optional(),
  }).strict(),
]);

export async function publish(scope: Capability, input: z.infer<typeof locationInput>) {
  if (scope.role !== "driver" || !scope.version || scope.expires <= Date.now()) throw invalidLink();
  // Atomic version + expiry predicates mean an in-flight location update cannot
  // revive a revoked link, overwrite a replacement driver, or create a new row.
  const path = "cg_tracking?order_id=eq." + scope.order + "&driver_version=eq." + scope.version +
    "&driver_expires_at=gt." + encodeURIComponent(new Date().toISOString());
  const row = await query<Tracking>(path, "PATCH", "stop" in input ? revoked : {
    driver_lat: input.lat, driver_lng: input.lng, driver_accuracy: input.accuracy ?? null,
    driver_updated_at: new Date().toISOString(), ...etaFields(input.eta_minutes),
  });
  if (!row) throw invalidLink();
  if ("stop" in input) return { ok: true };
  return view(await delivery(scope.order), row, scope);
}

export const managementInput = z.object({
  order_id: z.uuid(), action: z.enum(["read", "issue", "revoke", "eta"]), eta_minutes: eta.optional(),
}).strict();

export async function manage(input: z.infer<typeof managementInput>) {
  const order = await delivery(input.order_id);
  const customer = customerLink(order.id);
  if (finished(order) && input.action !== "read") throw new ApiError(409, "This delivery has ended.");
  if (input.action === "eta" && input.eta_minutes === undefined)
    throw new ApiError(400, "Enter an ETA in minutes.");
  let row: Tracking | undefined;
  if (!finished(order)) {
    if (input.action === "read") row = await query<Tracking>("cg_tracking?order_id=eq." + order.id);
    else if (input.action === "revoke") row = await query<Tracking>("cg_tracking?order_id=eq." + order.id, "PATCH", revoked);
    else {
      // PostgREST merges only submitted columns, preserving the destination.
      row = await query<Tracking>("cg_tracking?on_conflict=order_id", "POST", {
        order_id: order.id,
        ...(input.action === "issue" ? {
          driver_version: randomUUID(), driver_expires_at: new Date(Date.now() + 8 * HOUR).toISOString(),
        } : {}),
        ...etaFields(input.eta_minutes),
      });
    }
  }
  const state = fields(row);
  const expires = state.active ? row?.driver_expires_at : null;
  return {
    ...state, customer_url: customer.customer_url, expires_at: expires,
    driver_url: expires && row?.driver_version ? "/rider#" + sign({
      order: order.id, role: "driver", version: row.driver_version, expires: Date.parse(expires),
    }) : null,
  };
}
