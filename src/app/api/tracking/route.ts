import { body, endpoint, json } from "@/lib/server/supabase";
import { bearer, locationInput, publish, readPosition } from "@/lib/server/tracking";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = endpoint(async request => json(await readPosition(bearer(request))));

export const POST = endpoint(async request => {
  const scope = bearer(request);
  return json(await publish(scope, locationInput.parse(await body(request))));
});
