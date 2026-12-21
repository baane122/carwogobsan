"use client";

import Image from "next/image";
import { Heart, ImageOff } from "lucide-react";
import { useState } from "react";
import { useLanguage } from "@/components/language-context";
import type { Product } from "@/lib/data";
import { useShop } from "@/lib/shop";
import styles from "./card.module.css";

export function displayName(item: { name_en: string; name_so?: string | null }, so: boolean) {
  return (so && item.name_so) || item.name_en;
}

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
export const price = (amount: number) => usd.format(amount);

export function ProductPhoto({
  product,
  large = false,
  eager = false,
}: {
  product: Product;
  large?: boolean;
  eager?: boolean;
}) {
  const { language } = useLanguage();
  const { categories } = useShop();
  const [failed, setFailed] = useState<string[]>([]);
  const src =
    product.image && !failed.includes(product.image)
      ? product.image
      : categories.find((cat) => cat.id === product.category_id)?.image;
  if (!src || failed.includes(src))
    return (
      <span className={styles.missing}>
        <ImageOff size={24} strokeWidth={1.5} />
        {language === "so" ? "Sawir lama hayo" : "Image unavailable"}
      </span>
    );
  return (
    <Image
      src={src}
      alt={displayName(product, language === "so")}
      fill
      sizes={
        large ? "(min-width: 900px) 560px, 95vw" : "(min-width: 960px) 260px, (min-width: 640px) 32vw, 48vw"
      }
      className={styles.photo}
      priority={large}
      loading={large || eager ? "eager" : "lazy"}
      draggable={false}
      unoptimized={src.endsWith(".webp") || src.startsWith("https://")}
      onError={() => setFailed((values) => [...values, src])}
    />
  );
}

export function SaveButton({ product }: { product: Product }) {
  const { language } = useLanguage();
  const { saved, toggleSaved } = useShop();
  const selected = saved.includes(product.id);
  const so = language === "so";
  const label = selected ? (so ? "Ka saar kaydka" : "Remove from saved") : so ? "Kaydi" : "Save";
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={`${label} ${displayName(product, so)}`}
      className={styles.heart}
      onClick={() => toggleSaved(product.id)}
    >
      <Heart size={19} strokeWidth={1.75} fill={selected ? "currentColor" : "none"} />
    </button>
  );
}
