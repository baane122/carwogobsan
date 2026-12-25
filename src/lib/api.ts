import "server-only";
import { categories as backupCategories, products as backupProducts, type Product } from "./data";
import { rest, rows } from "./server/supabase";

type Category = (typeof backupCategories)[number];

const categoryQuery = "cg_categories?order=created_at.asc,id.asc";

export async function getCatalog(token?: string, homePreview = false) {
  try {
    const [products, categories] = await Promise.all([
      rows<Product>("cg_products?order=created_at.desc,id.asc" + (token ? "" : "&active=eq.true"), token, homePreview),
      rows<Category>(categoryQuery, token, homePreview),
    ]);
    return { products, categories, source: "supabase" as const };
  } catch (error) {
    // An empty live catalog is intentional. Use the bundled catalog only on an outage.
    if (token) throw error;
    return {
      products: backupProducts.filter(product => product.active),
      categories: backupCategories,
      source: "catalog" as const,
    };
  }
}

export async function getCategoryIndex(token?: string) {
  try {
    return { categories: await rows<Category>(categoryQuery, token), source: "supabase" as const };
  } catch (error) {
    if (token) throw error;
    return { categories: backupCategories, source: "catalog" as const };
  }
}

export async function getCategories() { return (await getCategoryIndex()).categories; }
export async function getProducts() { return (await getCatalog()).products; }
export async function getFeaturedProducts() { return (await getProducts()).filter(p => p.featured); }
export async function getProductById(id: string) {
  if (!/^[a-zA-Z0-9_-]{1,150}$/.test(id)) return null;
  try {
    const data = await rest<Product[]>("cg_products?active=eq.true&limit=1&id=eq." + id);
    return data[0] ?? null;
  } catch {
    return backupProducts.find(p => p.active && p.id === id) ?? null;
  }
}
export async function getProductsByCategory(categoryId: string) {
  return (await getProducts()).filter(p => p.category_id === categoryId);
}
