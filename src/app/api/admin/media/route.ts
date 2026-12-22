import { admin, endpoint, json, projectUrl, rows, supabase } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";
type Stored = { name: string; created_at: string };
type Entry = { image: string; gallery?: string[]; name_en: string; name_so: string };

async function uploads(token: string) {
  const result: Stored[] = [];
  // Objects live at the bucket root. Never enumerate other buckets.
  for (let offset = 0; offset < 2000; offset += 100) {
    const page = await supabase<Stored[]>("/storage/v1/object/list/cg-images", {
      token,
      method: "POST",
      body: { prefix: "", limit: 100, offset, sortBy: { column: "created_at", order: "desc" } },
    });
    result.push(...page);
    if (page.length < 100) break;
  }
  return result.filter((file) => /^[a-zA-Z0-9_-]+\.(jpe?g|png|avif|webp)$/i.test(file.name));
}
export const GET = endpoint(async (request) => {
  const token = await admin(request);
  const [files, products, categories] = await Promise.all([
    uploads(token).catch(() => null),
    rows<Entry>("cg_products?select=name_en,name_so,image,gallery&active=eq.true&order=id.asc", token),
    rows<Entry>("cg_categories?select=name_en,name_so,image&order=id.asc", token),
  ]);
  const assets = new Map<string, { url: string; name: string; tag: string; search: string }>();
  for (const file of files || []) {
    const url = projectUrl() + "/storage/v1/object/public/cg-images/" + file.name;
    assets.set(url, {
      url,
      name: "Upload · " + file.created_at.slice(0, 10),
      tag: "Uploads",
      search: file.name,
    });
  }
  for (const [key, name] of [
    ["serve", "Pomegranate & glassware"],
    ["collection", "Cookware"],
    ["tea", "Tea service"],
    ["rider", "Delivery rider"],
    ["wordmark", "Wordmark"],
    ["logo", "Brand logo"],
  ]) {
    const url = "/images/shop/" + key + ".webp";
    assets.set(url, { url, name, tag: "Campaigns", search: key });
  }
  for (const entry of [...products, ...categories]) {
    const photos = [entry.image, ...(entry.gallery ?? [])];
    for (let index = 0; index < photos.length; index++) {
      const url = photos[index];
      if (!/^(\/images\/|https:\/\/)/i.test(url)) continue;
      const existing = assets.get(url);
      const label = entry.name_en + (index ? " · Photo " + (index + 1) : "");
      assets.set(url, {
        url,
        name: existing?.tag === "Catalog" ? existing.name : label,
        tag: existing?.tag || "Catalog",
        search: [existing?.search, entry.name_en, entry.name_so].join(" "),
      });
    }
  }
  return json({
    images: Array.from(assets.values()),
    storageAvailable: files !== null,
    truncated: files?.length === 2000,
  });
});
