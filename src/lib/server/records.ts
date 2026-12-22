import { z } from "zod";
import { maxGalleryPhotos, validGalleryPhoto } from "../gallery";
import { admin, ApiError, body, endpoint, json, rest } from "./supabase";

export const id = z.string().trim().regex(/^[a-zA-Z0-9_-]{1,150}$/);
export const money = z.number().min(0).max(9999999).multipleOf(0.01);
const title = z.string().trim().min(1).max(200);
const detail = z.string().trim().max(4000);
export const image = z.string().trim().max(2048).refine(value => {
  if (value.startsWith("/") && !value.startsWith("//") && !/[\\\s]/.test(value)) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch { return false; }
});

export const productSchema = z.object({
  id, name_en: title, name_so: title, description_en: detail, description_so: detail,
  price: money.positive().lt(1000000), originalPrice: money.nullable(), image,
  gallery: z.array(z.string().trim().refine(validGalleryPhoto))
    .max(maxGalleryPhotos)
    .refine(photos => new Set(photos).size === photos.length)
    .optional(),
  category_id: id, category: title, stock: z.number().int().min(0).max(1000000),
  featured: z.boolean(), active: z.boolean(),
});
export const categorySchema = z.object({ id, name_en: title.max(150), name_so: title, slug: z.string().regex(/^[a-z0-9][a-z0-9-]{0,149}$/), image });
export const zoneSchema = z.object({
  id, city: title.min(2).max(100), district: title.max(100).nullable(), fee: money.max(100000).nullable(),
  active: z.boolean(), eta: z.string().trim().max(200),
});
export const orderSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"]),
  payment_status: z.enum(["pending", "review", "paid", "failed", "refunded"]),
  delivery_fee: money.max(100000),
});

type Table = "products" | "categories" | "delivery_zones" | "orders";
const singular = { products: "product", categories: "category", delivery_zones: "zone", orders: "order" };

export function mutations(table: Table, schema: z.ZodObject) {
  const mutate = endpoint(async request => {
    const token = await admin(request);
    const method = request.method as "POST" | "PATCH" | "DELETE";
    const input = method === "DELETE" ? { id: request.nextUrl.searchParams.get("id") } : await body(request);
    const data = method === "POST" ? schema.parse(input) : schema.partial().parse(input);
    // Never allow an unfiltered PATCH or DELETE. All table names and identifiers are constrained.
    const key = id.parse(data.id);
    if (table === "products" && Array.isArray(data.gallery) && data.gallery.includes(data.image))
      throw new ApiError(400, "Select each photo only once, including the cover.");
    let path = "cg_" + table + (method === "POST" ? "" : "?id=eq." + key);
    if (method === "PATCH") {
      delete data.id;
      if (table === "orders") {
        if (data.payment_status) path += "&payment_method=neq.stripe";
        path += "&select=id,status,payment_status,delivery_fee,total,updated_at";
      }
      if (!Object.keys(data).length) throw new ApiError(400, "Please supply at least one change.");
    }
    const changed = await rest<unknown[]>(path, {
      token, method, body: method === "DELETE" ? undefined : data, prefer: "return=representation",
    });
    if (!changed.length && table === "orders" && data.payment_status)
      throw new ApiError(409, "Unable to update this order. Stripe payments require verification from Stripe.");
    if (!changed.length) throw new ApiError(404, "This record no longer exists.");
    return json({ [singular[table]]: changed[0] }, method === "POST" ? 201 : 200);
  });
  return { POST: mutate, PATCH: mutate, DELETE: mutate };
}
