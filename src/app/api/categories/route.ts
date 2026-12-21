import { getCategoryIndex } from "@/lib/api";
import { endpoint, json, publicOrAdmin } from "@/lib/server/supabase";
import { categorySchema, mutations } from "@/lib/server/records";

export const dynamic = "force-dynamic";

export const GET = endpoint(async request => {
  const { categories, source } = await getCategoryIndex(await publicOrAdmin(request));
  return json({ categories, source });
});

export const { POST, PATCH, DELETE } = mutations("categories", categorySchema);
