"use client";

import Link from "next/link";
import { Check, Plus } from "lucide-react";
import { useLanguage } from "@/components/language-context";
import type { Product } from "@/lib/data";
import { useShop } from "@/lib/shop";
import { useCartStore } from "@/lib/store";
import { displayName, price, ProductPhoto, SaveButton } from "./catalog/product";
import s from "./catalog/card.module.css";

export function ProductCard({ product }: { product: Product }) {
  const { language } = useLanguage();
  const { add } = useShop();
  const qty = useCartStore((state) => state.items.find((i) => i.id === product.id)?.quantity || 0);
  const so = language === "so";
  const name = displayName(product, so);
  const soldOut = product.stock <= 0 || !product.active;
  const limit = qty >= Math.min(product.stock, 99);
  const action = limit ? (so ? "Dambiisha" : "In cart") : so ? "Ku dar dambiisha" : "Add to cart";
  return (
    <article className={s.card}>
      <Link href={`/products/${encodeURIComponent(product.id)}`} prefetch={false} className={s.link}>
        <div className={s.frame}>
          <ProductPhoto product={product} />
          {soldOut && <span className={s.stock}>{so ? "Wuu dhammaaday" : "Sold out"}</span>}
        </div>
        <h3 className={s.name}>{name}</h3>
        <strong className={s.price}>{price(product.price)}</strong>
      </Link>
      <SaveButton product={product} />
      {!soldOut && (
        <button
          type="button"
          className={s.add}
          disabled={limit}
          aria-label={`${action} · ${name}${qty ? ` (${qty})` : ""}`}
          onClick={() => add(product)}
        >
          <span key={qty}>{limit ? <Check size={18} /> : <Plus size={19} strokeWidth={2.25} />}</span>
        </button>
      )}
    </article>
  );
}
