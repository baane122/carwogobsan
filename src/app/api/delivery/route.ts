import { endpoint, json, publicOrAdmin, rows } from "@/lib/server/supabase";
import { mutations, zoneSchema } from "@/lib/server/records";
import type { DeliveryZone } from "@/lib/delivery";

export const dynamic = "force-dynamic";

export const GET = endpoint(async request => {
  const token = await publicOrAdmin(request);
  const zones = await rows<DeliveryZone>(
    "cg_delivery_zones?order=city.asc,district.asc,id.asc" + (token ? "" : "&active=eq.true"), token,
  );
  return json({ zones });
});

export const { POST, PATCH, DELETE } = mutations("delivery_zones", zoneSchema);
