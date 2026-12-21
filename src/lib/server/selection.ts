import "server-only";
import { cache } from "react";
import { parseSelection } from "../selection-code";
import { rest } from "./supabase";
import type { Product } from "../data";

export type SharedSelection = {
  so: boolean;
  quote: boolean;
  missing: number;
  items: { id: string; quantity: number; name: string; image: string; price: number }[];
};

export const getSelection = cache(async (code: string): Promise<SharedSelection | null> => {
  const parsed = parseSelection(code);
  if (!parsed) return null;
  const { so, quote } = parsed;
  // IDs have already passed a strict allowlist. Never use an admin token or
  // allow the link to set prices, product labels or image source URLs.
  const ids = parsed.items.map((i) => i.id).join(",");
  const products = await rest<Pick<Product, "id" | "name_en" | "name_so" | "image" | "price">[]>(
    "cg_products?active=eq.true&select=id,name_en,name_so,image,price&id=in.(" + ids + ")",
  );
  const lookup = new Map(products.map((item) => [item.id, item]));
  const items = parsed.items.flatMap(({ id, quantity }) => {
    const p = lookup.get(id);
    return p ? [{ id, quantity, name: (so && p.name_so) || p.name_en, price: p.price, image: p.image }] : [];
  });
  if (!items.length) return null;
  return { so, quote, items, missing: parsed.items.length - items.length };
});
