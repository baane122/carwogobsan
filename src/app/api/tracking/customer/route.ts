import { z } from "zod";
import { body, endpoint, json } from "@/lib/server/supabase";
import { receiptLink } from "@/lib/server/tracking";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const receipt = z.object({ order_id: z.uuid(), idempotency_key: z.uuid() }).strict();

export const POST = endpoint(async request => {
  const { order_id, idempotency_key } = receipt.parse(await body(request));
  return json(await receiptLink(order_id, idempotency_key));
});
