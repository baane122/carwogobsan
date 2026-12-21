import { admin, body, endpoint, json } from "@/lib/server/supabase";
import { manage, managementInput } from "@/lib/server/tracking";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const POST = endpoint(async request => {
  await admin(request);
  return json(await manage(managementInput.parse(await body(request))));
});
