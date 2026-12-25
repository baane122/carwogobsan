"use client";

import { CatalogImage } from "@/components/catalog-image";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { ChevronLeft, ChevronRight, Expand, ImageOff, X } from "lucide-react";
import { SaveButton } from "@/components/catalog/product";
import { useShop } from "@/lib/shop";
import type { Product } from "@/lib/data";
import s from "./gallery.module.css";

type Props = { product: Product; name: string; so: boolean };

export default function ProductGallery({ product, name, so }: Props) {
  const { categories } = useShop();
  const [failed, setFailed] = useState<string[]>([]);
  const [zoomed, setZoomed] = useState(false);
  const [sharpPhoto, setSharpPhoto] = useState("");
  const [selected, select] = useState("");
  const track = useRef<HTMLDivElement>(null);
  const enlarged = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const strip = useRef<HTMLDivElement>(null);

  const photos = Array.from(new Set([product.image, ...(product.gallery ?? [])])).filter(
    (url) => url && !failed.includes(url),
  );
  const fallback = categories.find((item) => item.id === product.category_id)?.image;
  if (!photos.length && fallback && !failed.includes(fallback)) photos.push(fallback);
  const index = Math.max(0, photos.indexOf(selected));
  const count = photos.length;
  const multiple = count > 1;
  const label = (i: number) => (so ? `Sawirka ${i + 1} ee ${count}` : `Photo ${i + 1} of ${count}`);

  // CSS snap handles touch scrolling natively. Only sync the other viewport
  // on open/close, so a programmatic scroll never interrupts a gesture.
  function jump(node: HTMLDivElement | null, i: number) {
    if (node) node.scrollLeft = i * node.clientWidth;
  }

  function choose(i: number) {
    const next = (i + count) % count;
    select(photos[next]);
    jump(dialog.current?.open ? enlarged.current : track.current, next);
  }

  function keyDown(event: KeyboardEvent) {
    if (!multiple || event.altKey || event.ctrlKey || event.metaKey) return;
    const key = event.key;
    if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(key)) return;
    event.preventDefault();
    const next = key === "Home" ? 0 : key === "End" ? count - 1 : index + (key === "ArrowRight" ? 1 : -1);
    choose(next);
    const target = event.target as Node;
    const container = strip.current?.contains(target)
      ? strip.current
      : track.current?.contains(target)
        ? track.current
        : null;
    container?.querySelectorAll("button")[(next + count) % count]?.focus({ preventScroll: true });
  }

  useEffect(() => {
    const rail = strip.current;
    const thumb = rail?.children[index] as HTMLElement | undefined;
    if (!rail || !thumb) return;
    const left = thumb.offsetLeft - (rail.clientWidth - thumb.clientWidth) / 2;
    rail.scrollTo({
      left,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  }, [index, count]);

  function open() {
    setZoomed(true);
    dialog.current?.showModal();
    jump(enlarged.current, index);
  }

  function restore() {
    setZoomed(false);
    setSharpPhoto("");
    jump(track.current, index);
    track.current?.querySelectorAll("button")[index]?.focus({ preventScroll: true });
  }

  function viewer(full: boolean) {
    return (
      <>
        <div
          className={s.track}
          ref={full ? enlarged : track}
          tabIndex={-1}
          onScroll={(event) => {
            const node = event.currentTarget;
            if (!node.clientWidth || full !== Boolean(dialog.current?.open)) return;
            const photo = photos[Math.round(node.scrollLeft / node.clientWidth)];
            if (photo) select(photo);
          }}
        >
          {photos.map((url, i) => (
            <div key={url} className={s.slide} aria-hidden={i !== index}>
              {(!full || zoomed) && Math.abs(index - i) <= 1 && (
                <CatalogImage
                  src={url}
                  alt={multiple ? name + " · " + label(i) : name}
                  fill
                  sizes="(min-width: 610px) 560px, 92vw"
                  priority={!full && i === 0}
                  draggable={false}
                  onError={() => setFailed((old) => (old.includes(url) ? old : [...old, url]))}
                />
              )}
              {/* Keep the already loaded photo visible while the selected original decodes. */}
              {full && zoomed && i === index && (
                <CatalogImage
                  src={url}
                  alt=""
                  fill
                  original
                  draggable={false}
                  style={{ opacity: sharpPhoto === url ? 1 : 0 }}
                  onLoad={() => setSharpPhoto(url)}
                  onError={() => setSharpPhoto("")}
                />
              )}
              {!full && (
                <button
                  className={s.expand}
                  type="button"
                  tabIndex={i === index ? 0 : -1}
                  aria-label={so ? "Weynee sawirka" : "View larger photo"}
                  aria-haspopup="dialog"
                  onClick={open}
                />
              )}
            </div>
          ))}
        </div>
        {multiple && (
          <>
            <span className={s.count} role="status">
              <span aria-hidden="true">
                {index + 1} / {count}
              </span>
              <span className="sr-only">{label(index)}</span>
            </span>
            <button
              type="button"
              aria-label={so ? "Sawirkii hore" : "Previous photo"}
              className={s.prev}
              onClick={() => choose(index - 1)}
            >
              <ChevronLeft size={21} />
            </button>
            <button
              type="button"
              aria-label={so ? "Sawirka xiga" : "Next photo"}
              className={s.next}
              onClick={() => choose(index + 1)}
            >
              <ChevronRight size={21} />
            </button>
          </>
        )}
        {photos[index]?.startsWith("/images/shop/") && (
          <span className={s.note}>{so ? "Sawir tusaale ah" : "Illustrative photo"}</span>
        )}
      </>
    );
  }

  return (
    <section
      className={s.gallery}
      aria-label={so ? "Sawirrada alaabta" : "Product photos"}
      onKeyDown={keyDown}
    >
      <div className={s.stage}>
        {count ? (
          <>
            {viewer(false)}
            <Expand className={s.expandIcon} aria-hidden="true" size={18} />
          </>
        ) : (
          <div className={s.missing}>
            <ImageOff size={24} />
            {so ? "Sawir lama hayo" : "Image unavailable"}
          </div>
        )}
        <SaveButton product={product} />
      </div>
      {multiple && (
        <div className={s.strip} ref={strip}>
          {photos.map((url, i) => (
            <button
              key={url}
              type="button"
              aria-label={label(i)}
              aria-pressed={i === index}
              onClick={() => choose(i)}
            >
              <CatalogImage
                src={url}
                alt=""
                width={72}
                height={72}
                draggable={false}
              />
            </button>
          ))}
        </div>
      )}
      <dialog ref={dialog} className={s.lightbox} aria-label={name} onClose={restore}>
        <button
          className={s.close}
          type="button"
          aria-label={so ? "Xidh" : "Close"}
          onClick={() => dialog.current?.close()}
        >
          <X size={22} />
        </button>
        {viewer(true)}
      </dialog>
    </section>
  );
}
