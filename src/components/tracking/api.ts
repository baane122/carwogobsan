export type Point = { lat: number; lng: number };
export type Trip = {
  order_id: string;
  status: "pending" | "confirmed" | "processing" | "shipped" | "delivered" | "cancelled";
  destination: Point | null;
  driver: (Point & { accuracy: number | null; updated_at: string }) | null;
  eta_minutes: number | null;
  active: boolean;
  expires_at: string;
  role: "driver" | "customer";
};

export function finished(trip: Trip) {
  return trip.status === "delivered" || trip.status === "cancelled";
}

export class TrackingError extends Error {
  constructor(readonly status: number) {
    super("Tracking unavailable");
  }
}

export async function request<T>(token: string, body?: object, signal?: AbortSignal): Promise<T> {
  const response = await fetch("/api/tracking", {
    method: body ? "POST" : "GET",
    headers: { Authorization: "Bearer " + token, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    redirect: "error",
    signal: signal || AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new TrackingError(response.status);
  return response.json();
}

export function denied(error: unknown) {
  return error instanceof TrackingError && [400, 401, 403, 404, 410].includes(error.status);
}
