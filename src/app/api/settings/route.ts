import { z } from "zod";
import { validHomeConfig } from "@/lib/home-settings";
import { admin, ApiError, body, endpoint, json, publicOrAdmin, rest } from "@/lib/server/supabase";
import { image } from "@/lib/server/records";
import { stripeReady } from "@/lib/payment-server";

export const dynamic = "force-dynamic";

const contact = z
  .string()
  .trim()
  .max(40)
  .regex(/^[+()0-9 .-]*$/);
const text = z.string().trim().max(500);
const template = z.string().trim().max(750);
const schema = z
  .object({
    home_config: z.union([z.literal(""), z.string().max(18000).refine(validHomeConfig)]),
    wa_quote_en: template,
    wa_quote_so: template,
    wa_order_en: template,
    wa_order_so: template,
    whatsapp: contact,
    phone: contact,
    address: text,
    hours: text,
    announcement_en: text,
    announcement_so: text,
    hero_en: text,
    hero_so: text,
    hero_image: z.union([z.literal(""), image]),
    zaad: contact,
    edahab: contact,
    stripe_enabled: z.boolean(),
  })
  .partial();

async function read(token?: string) {
  const data = await rest<{ key: string; value: unknown }[]>("cg_settings?select=key,value", { token });
  const settings = schema.parse(Object.fromEntries(data.map(({ key, value }) => [key, value])));
  if (token) return json({ settings, stripe_ready: stripeReady() });
  return json({
    settings: { ...settings, stripe_enabled: Boolean(settings.stripe_enabled && stripeReady()) },
  });
}

export const GET = endpoint(async (request) => read(await publicOrAdmin(request)));

export const PATCH = endpoint(async (request) => {
  const token = await admin(request);
  const changes = schema.parse(await body(request));
  const data = Object.entries(changes).map(([key, value]) => ({ key, value }));
  if (!data.length) throw new ApiError(400, "Please supply at least one change.");
  await rest("cg_settings?on_conflict=key", {
    method: "POST",
    body: data,
    token,
    prefer: "resolution=merge-duplicates,return=minimal",
  });
  return read(token);
});
