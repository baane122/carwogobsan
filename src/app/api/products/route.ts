import { getCatalog } from "@/lib/api";
import { ApiError, endpoint, json, publicOrAdmin } from "@/lib/server/supabase";
import { mutations, productSchema } from "@/lib/server/records";

export const dynamic = "force-dynamic";

export const GET = endpoint(async request => {
  const catalog = await getCatalog(await publicOrAdmin(request));
  const id = request.nextUrl.searchParams.get("id");
  if (!id) return json(catalog);
  const product = catalog.products.find(p => p.id === id);
  if (!product) throw new ApiError(404, "Product not found.");
  return json({ product, categories: catalog.categories, source: catalog.source });
});

export const { POST, PATCH, DELETE } = mutations("products", productSchema);
