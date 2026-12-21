"use client";

import Link from "next/link";
import { ArrowRight, Check, Plus } from "lucide-react";
import { memo } from "react";
import { useLanguage } from "@/components/language-context";
import type { Product } from "@/lib/data";
import { useShop } from "@/lib/shop";
import { useCartStore } from "@/lib/store";
import { displayName, price, ProductPhoto, SaveButton } from "./catalog/product";
import s from "./catalog/card.module.css";

export const ProductCard = memo(function ProductCard({
  product,
  eager = false,
}: {
  product: Product;
  eager?: boolean;
}) {
  const { language } = useLanguage();
  const { add } = useShop();
  const qty = useCartStore((state) => state.items.find((i) => i.id === product.id)?.quantity || 0);
  const so = language === "so";
  const name = displayName(product, so);
  const soldOut = product.stock <= 0 || !product.active;
  const limit = qty >= Math.min(product.stock, 99);
  const action = limit ? (so ? "Eeg dambiisha" : "View cart") : so ? "Ku dar dambiisha" : "Add to cart";
  const label = action + " · " + name + (qty ? " (" + qty + ")" : "");
  return (
    <article className={s.card}>
      <Link href={"/products/" + encodeURIComponent(product.id)} prefetch={false} className={s.link}>
        <div className={s.frame}>
          <ProductPhoto product={product} eager={eager} />
          {soldOut && <span className={s.stock}>{so ? "Wuu dhammaaday" : "Sold out"}</span>}
        </div>
        <h3 className={s.name}>{name}</h3>
        <strong className={s.price}>{price(product.price)}</strong>
      </Link>
      <SaveButton product={product} />
      {!soldOut &&
        (limit ? (
          <Link className={s.add + " " + s.inBag} aria-label={label} href="/cart">
            <span>
              <Check size={19} strokeWidth={2.3} />
              <ArrowRight size={17} />
            </span>
          </Link>
        ) : (
          <button type="button" className={s.add} aria-label={label} onClick={() => add(product)}>
            <span key={qty}>
              {qty > 0 && <b>{qty}</b>}
              <Plus size={qty ? 15 : 20} strokeWidth={2.35} />
            </span>
          </button>
        ))}
    </article>
  );
});
