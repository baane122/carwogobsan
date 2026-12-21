"use client";

import { useParams } from "next/navigation";
import { useShop } from "@/lib/shop";
import ProductClient from "./ProductClient";
import s from "./detail.module.css";

// Render instantly from the already loaded collection while the product page refreshes.
export default function LoadingProduct() {
  const { id } = useParams<{ id: string }>();
  const { products } = useShop();
  const current = products.find((p) => p.id === id && p.active);
  if (current) return <ProductClient id={id} initial={current} />;
  return (
    <div className={s.page}>
      <div className={s.split} aria-busy="true">
        <div className={s.stage} />
        <div className={s.loading} />
      </div>
    </div>
  );
}
