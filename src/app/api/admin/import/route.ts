import { z } from "zod";
import { admin, ApiError, body, endpoint, json, rest, rows } from "@/lib/server/supabase";
import { productSchema } from "@/lib/server/records";
import { validGalleryPhoto } from "@/lib/gallery";
import { maxItems, normalize } from "@/app/admin/import/common";

export const dynamic = "force-dynamic";

const draft = productSchema
  .omit({ category: true, active: true, featured: true })
  .strict()
  .refine((p) => validGalleryPhoto(p.image), "Check the photo URL.")
  .refine((p) => !p.gallery?.includes(p.image), "Keep the cover separate from the extra photos.");

export const POST = endpoint(async (request) => {
  const token = await admin(request);
  const input = z
    .object({ drafts: z.array(draft).min(1).max(maxItems) })
    .strict()
    .parse(await body(request));
  const [existing, groups] = await Promise.all([
    rows<{ id: string; name_en: string }>("cg_products?select=id,name_en&order=id.asc", token),
    rows<{ id: string; name_en: string }>("cg_categories?select=id,name_en&order=id.asc", token),
  ]);
  const categories = new Map(groups.map((g) => [g.id, g.name_en]));
  const ids = new Set(existing.map((p) => normalize(p.id)));
  const names = new Set(existing.map((p) => normalize(p.name_en)));
  const records = input.drafts.map((p, i) => {
    const category = categories.get(p.category_id);
    if (!category) throw new ApiError(400, "Choose an existing category for item " + (i + 1) + ".");
    if (ids.has(normalize(p.id)) || names.has(normalize(p.name_en)))
      throw new ApiError(409, "Item " + (i + 1) + " matches another product. Check its name and ID.");
    ids.add(normalize(p.id));
    names.add(normalize(p.name_en));
    return productSchema.parse({ ...p, gallery: p.gallery ?? [], category, active: false, featured: false });
  });
  // One transactional insert. A conflicting ID fails the whole request without updating any stock.
  const created = await rest<{ id: string }[]>("cg_products?select=id", {
    method: "POST",
    token,
    body: records,
    prefer: "return=representation",
  });
  return json({ created: created.length }, 201);
});
