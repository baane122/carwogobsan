"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Expand,
  Minus,
  Plus,
  Share2,
  ShoppingBag,
  X,
} from "lucide-react";
import { useLanguage } from "@/components/language-context";
import { ProductCard } from "@/components/product-card";
import { displayName, price, ProductPhoto, SaveButton } from "@/components/catalog/product";
import type { Product } from "@/lib/data";
import { useShop } from "@/lib/shop";
import { useDraftPreview, useWhatsAppSource } from "@/components/chat-context";
import { WhatsAppIcon } from "@/components/storefront";
import { useCartStore } from "@/lib/store";
import grid from "@/components/catalog/catalog.module.css";
import s from "./detail.module.css";

export default function ProductClient({ id, initial }: { id: string; initial: Product | null }) {
  const { language } = useLanguage();
  const so = language === "so";
  const { products, busy, categories, add, source } = useShop();
  const [selected, setSelected] = useState(1);
  const [shareStatus, setShareStatus] = useState("");
  const zoom = useRef<HTMLDialogElement>(null);
  const inCart = useCartStore((state) => state.items.find((item) => item.id === id)?.quantity || 0);
  const product =
    ((busy || source === "catalog") && initial) || products.find((p) => p.id === id && p.active);
  const preview = useDraftPreview();
  const available = Math.max(0, Math.min(99, product?.stock ?? 0) - inCart);
  const quantity = Math.max(1, Math.min(selected, available));
  const draft = product
    ? {
        so,
        quote: product.stock <= 0 || product.price <= 0,
        items: [
          {
            id: product.id,
            name: product.name_en,
            nameSo: product.name_so,
            image: product.image,
            quantity,
            price: product.price,
          },
        ],
      }
    : null;
  useWhatsAppSource(() => draft);
  const shop = so ? "Dukaanka" : "Shop";
  if (!product) {
    return (
      <div className={s.page}>
        {busy ? (
          <div className={s.split} aria-busy="true">
            <div className={s.stage} />
            <div className={s.loading} />
          </div>
        ) : (
          <div className={grid.empty}>
            <h1>{so ? "Alaabtan lama heli karo" : "This item is unavailable"}</h1>
            <p>{so ? "Dukaanka ka eeg alaabta kale." : "Browse the shop for other options."}</p>
            <Link href="/products" className={grid.primary}>
              {shop} <ArrowRight size={18} />
            </Link>
          </div>
        )}
      </div>
    );
  }

  const category = categories.find((c) => c.id === product.category_id);
  const categoryName = category ? displayName(category, so) : product.category;
  const href = category ? `/products?category=${encodeURIComponent(category.slug)}` : "/products";
  const name = displayName(product, so);
  const photoNote = product.image?.startsWith("/images/shop/");
  const description = (so && product.description_so) || product.description_en;
  const related = products
    .filter((p) => p.id !== id && p.category_id === product.category_id && p.active)
    .slice(0, 4);
  const link = "https://carwogobsan.com/products/" + encodeURIComponent(id);
  const unitPrice = price(product.price);
  const lineTotal = price(quantity * product.price);
  async function share() {
    try {
      if (navigator.share) return await navigator.share({ title: name, url: link });
      await navigator.clipboard.writeText(link);
      setShareStatus(so ? "Xidhiidhka waa la koobiyeeyay" : "Link copied");
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      setShareStatus(link);
    }
  }

  return (
    <section className={s.page}>
      <nav className={s.trail} aria-label={so ? "Qaybta" : "Breadcrumb"}>
        <Link href="/products">
          <ChevronLeft size={16} /> {shop}
        </Link>
        {categoryName && (
          <>
            <ChevronRight size={13} />
            <Link href={href}>{categoryName}</Link>
          </>
        )}
        <button type="button" aria-label={so ? "La wadaag" : "Share"} onClick={share}>
          <Share2 size={18} />
        </button>
      </nav>
      {shareStatus && (
        <p className={s.status} role="status">
          {shareStatus}
        </p>
      )}
      <div className={s.split}>
        <div className={s.stage}>
          <button
            className={s.expand}
            aria-label={so ? "Weynee sawirka" : "View larger photo"}
            onClick={() => zoom.current?.showModal()}
          >
            <ProductPhoto product={product} large />
            {photoNote && <span>{so ? "Sawir tusaale ah" : "Illustrative photo"}</span>}
            <Expand size={18} />
          </button>
          <SaveButton product={product} />
        </div>

        <div className={s.details}>
          <h1>{name}</h1>
          <div className={s.info}>
            <strong>{unitPrice}</strong>
            <span data-empty={!product.stock}>
              {!product.stock
                ? so
                  ? "Wuu dhammaaday"
                  : "Sold out"
                : so
                  ? "Xaqiiji helitaanka"
                  : "Confirm availability"}
            </span>
          </div>
          <div className={s.purchase}>
            <div className={s.stepper} role="group" aria-label={so ? "Tirada" : "Quantity"}>
              <button
                aria-label={so ? "Ka jar" : "Decrease quantity"}
                disabled={quantity <= 1}
                onClick={() => setSelected(quantity - 1)}
              >
                <Minus size={17} />
              </button>
              <output>{quantity}</output>
              <button
                aria-label={so ? "Ku dar" : "Increase quantity"}
                disabled={quantity >= available}
                onClick={() => setSelected(quantity + 1)}
              >
                <Plus size={17} />
              </button>
            </div>
            <button
              className={s.add}
              disabled={!available}
              onClick={() => {
                add(product, quantity);
                setSelected(1);
              }}
            >
              <ShoppingBag size={19} />
              {!product.stock
                ? so
                  ? "Wuu dhammaaday"
                  : "Sold out"
                : !available
                  ? so
                    ? "Dambiisha ku jirta"
                    : "In cart"
                  : so
                    ? "Ku dar"
                    : "Add to cart"}{" "}
              {available > 0 && <span>{lineTotal}</span>}
            </button>
          </div>
          {inCart > 0 && (
            <Link className={s.inCart} href="/cart">
              {so ? "Eeg dambiisha" : "View cart"} ({inCart}) <ArrowRight size={17} />
            </Link>
          )}

          {draft && (
            <div className={s.contact}>
              <button type="button" aria-haspopup="dialog" onClick={() => preview(draft)}>
                <WhatsAppIcon size={20} />
                {draft.quote
                  ? so
                    ? "Qiimaha ku weydii WhatsApp"
                    : "Request a quote on WhatsApp"
                  : so
                    ? "Ka dalbo WhatsApp"
                    : "Order on WhatsApp"}
              </button>
            </div>
          )}

          <Link className={s.delivery} href="/cart#delivery">
            <Image alt="" src="/images/shop/rider.webp" width={72} height={54} loading="lazy" />
            <span>
              <b>{so ? "Gaadhsiin ama ka qaado dukaanka" : "Delivery or store pickup"}</b>
              <small>{so ? "Hubi kharashka keenista" : "Check delivery prices"}</small>
            </span>
            <ChevronRight size={18} />
          </Link>
          {description && (
            <div className={s.copy}>
              <h2>{so ? "Faahfaahinta" : "Product details"}</h2>
              <p>{description}</p>
            </div>
          )}
        </div>
      </div>

      {!!related.length && (
        <section className={s.related}>
          <div className={grid.heading}>
            <h2>{so ? "Alaab la mid ah" : "You may also like"}</h2>
            <Link className={grid.more} href={href}>
              {so ? "Dhammaan" : "See all"} <ArrowRight size={15} />
            </Link>
          </div>
          <div className={`${grid.grid} ${s.cards}`}>
            {related.map((p) => (
              <ProductCard product={p} key={p.id} />
            ))}
          </div>
        </section>
      )}

      <dialog ref={zoom} aria-label={name} className={s.zoom} onClick={() => zoom.current?.close()}>
        <ProductPhoto product={product} />
        <button aria-label={so ? "Xidh" : "Close"}>
          <X />
        </button>
      </dialog>
    </section>
  );
}
