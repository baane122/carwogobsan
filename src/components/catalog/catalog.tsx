"use client";

import { CatalogImage } from "@/components/catalog-image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ArrowDownUp,
  LayoutGrid,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Heart,
  Search,
  SearchX,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useLanguage } from "@/components/language-context";
import { ProductCard } from "@/components/product-card";
import { useShop } from "@/lib/shop";
import type { Product } from "@/lib/data";
import { displayName } from "./product";
import s from "./catalog.module.css";

function normalize(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const pageSize = 24;
const newest = (p: Product & { created_at?: string }) => Date.parse(p.created_at || "") || 0;

export default function Catalog({ savedOnly = false }: { savedOnly?: boolean }) {
  const { language } = useLanguage();
  const so = language === "so";
  const { categories, products, saved, busy, source, refresh } = useShop();
  const loading = busy && products.length === 0;
  const params = useSearchParams();
  const rail = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const filters = useRef<HTMLDialogElement>(null);
  const visible = Math.min(1000, Math.max(pageSize, Number(params.get("show")) || pageSize));
  const [invalidRange, setInvalidRange] = useState(false);
  const [arrows, setArrows] = useState({ start: false, end: false });

  const category = params.get("category") || "";
  const sort = params.get("sort") || "";
  const social = params.get("collection") === "facebook";
  const featured = params.get("featured") === "1";
  const stock = params.get("stock") === "1";
  const min = params.get("min") || "";
  const max = params.get("max") || "";
  const query = params.get("q") || "";
  const [text, setText] = useState(query);
  const focus = params.get("focus") === "1";

  useEffect(() => {
    setText(query);
  }, [query]);
  useEffect(() => {
    if (focus) input.current?.focus();
  }, [focus]);

  function update(changes: Record<string, string>, reset = false) {
    const url = new URL(window.location.href);
    if (reset) {
      url.search = "";
      setText("");
    }
    url.searchParams.delete("focus");
    url.searchParams.delete("show");
    for (const [key, value] of Object.entries(changes)) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    window.history.replaceState(null, "", url);
  }

  const active = categories.find((c) => c.slug === category || c.id === category);
  const count = Number(featured) + Number(stock) + Number(Boolean(min || max));
  const searchData = useMemo(() => {
    const lookup = new Map(categories.map((c) => [c.id, normalize(c.name_en + " " + c.name_so)]));
    return new Map(
      products.map((p) => [
        p.id,
        normalize(p.name_en + " " + p.name_so + " " + p.id) + " " + (lookup.get(p.category_id) || ""),
      ]),
    );
  }, [products, categories]);
  const savedIndex = useMemo(() => new Map(saved.map((id, i) => [id, i])), [saved]);
  const results = useMemo(() => {
    const keywords = normalize(query).split(" ");
    const matches = products.filter((p) => {
      if (
        social &&
        !p.id.startsWith("gobsan-") &&
        !["juice-service", "tea-service", "rose-flask", "teal-flask"].includes(p.id)
      )
        return false;
      if (!p.active || (savedOnly && !savedIndex.has(p.id))) return false;
      if (category && category !== "all" && p.category_id !== active?.id) return false;
      if ((featured && !p.featured) || (stock && !p.stock)) return false;
      if ((min && p.price < Number(min)) || (max && p.price > Number(max))) return false;
      if (!query) return true;
      const index = searchData.get(p.id) || "";
      return keywords.every((word) => index.includes(word));
    });
    if (sort === "low") return matches.sort((a, b) => a.price - b.price);
    if (sort === "high") return matches.sort((a, b) => b.price - a.price);
    if (sort === "new") return matches.sort((a, b) => newest(b) - newest(a));
    if (savedOnly) return matches.sort((a, b) => (savedIndex.get(a.id) ?? 0) - (savedIndex.get(b.id) ?? 0));
    return matches.sort((a, b) => Number(b.featured) - Number(a.featured));
  }, [
    products,
    searchData,
    savedIndex,
    savedOnly,
    social,
    sort,
    category,
    active?.id,
    query,
    min,
    max,
    featured,
    stock,
  ]);

  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    const check = () => {
      const start = el.scrollLeft > 1,
        end = el.scrollLeft + el.offsetWidth < el.scrollWidth - 1;
      setArrows((prev) => (prev.start === start && prev.end === end ? prev : { start, end }));
    };
    const observer = new ResizeObserver(check);
    observer.observe(el);
    el.addEventListener("scroll", check, { passive: true });
    const tab = el.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
    if (tab) {
      const center = tab.offsetLeft + tab.offsetWidth / 2;
      el.scrollLeft = Math.max(0, center - el.clientWidth / 2);
    }
    check();
    return () => {
      observer.disconnect();
      el.removeEventListener("scroll", check);
    };
  }, [category, categories.length, language, social]);

  function apply(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const low = String(form.get("min") ?? "");
    const high = String(form.get("max") ?? "");
    if (low && high && Number(low) > Number(high)) {
      setInvalidRange(true);
      return;
    }
    update({
      min: low,
      max: high,
      stock: form.has("stock") ? "1" : "",
      featured: form.has("featured") ? "1" : "",
    });
    filters.current?.close();
  }

  const title = social
    ? so
      ? "Ka aragtay Facebook"
      : "As seen on Facebook"
    : savedOnly
      ? so
        ? "Alaabta kaydsan"
        : "Saved items"
      : active
        ? displayName(active, so)
        : featured
          ? so
            ? "Xulashada dukaanka"
            : "Shop picks"
          : sort === "new"
            ? so
              ? "Alaabta cusub"
              : "New arrivals"
            : so
              ? "Dhammaan alaabta"
              : "All products";
  const sortLabels: Record<string, string> = {
    "": savedOnly ? (so ? "Sida loo kaydiyey" : "Saved order") : so ? "Xulashada" : "Featured first",
    new: so ? "Ugu cusub" : "Newest first",
    low: so ? "Qiime hoose" : "Lowest price",
    high: so ? "Qiime sare" : "Highest price",
  };
  const savedEmpty = savedOnly && !products.some((p) => p.active && savedIndex.has(p.id));
  const picks = savedEmpty ? products.filter((p) => p.active && p.featured && p.stock > 0).slice(0, 4) : [];
  const accent = active
    ? active.image
    : social || savedOnly
      ? "/images/shop/tea.webp"
      : "/images/shop/collection.webp";
  const placeholder = so ? "Raadi alaab" : "Search products";
  const close = so ? "Xidh" : "Close";

  return (
    <section className={s.page}>
      <div className={s.hero} data-category={!!active}>
        <div>
          <h1>{title}</h1>
          {savedOnly && (
            <Link href="/products" className={s.more}>
              {so ? "Dukaanka" : "Shop all"} <ArrowRight size={16} />
            </Link>
          )}
        </div>
        {accent && (
          <CatalogImage
            key={accent}
            className={s.heroPhoto}
            src={accent}
            alt=""
            fill
            sizes="(max-width: 640px) 55vw, 560px"
            priority
          />
        )}
      </div>
      {!savedEmpty && (
        <>
          <form
            className={savedOnly ? s.savedSearch : s.search}
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              update({ q: text.trim() });
              input.current?.blur();
            }}
          >
            <Search size={20} strokeWidth={1.8} />
            <input
              type="search"
              ref={input}
              maxLength={120}
              enterKeyHint="search"
              value={text}
              aria-label={placeholder}
              placeholder={placeholder}
              onChange={(e) => {
                setText(e.target.value);
                update({ q: e.target.value });
              }}
            />
            {text && (
              <button
                type="button"
                aria-label={so ? "Tirtir" : "Clear search"}
                onClick={() => {
                  setText("");
                  update({ q: "" });
                  input.current?.focus();
                }}
              >
                <X size={18} />
              </button>
            )}
          </form>

          {!savedOnly && (
            <div className={s.tabs}>
              {arrows.start && (
                <button
                  className={s.prev}
                  aria-label={so ? "Qaybihii hore" : "Previous categories"}
                  onClick={() => rail.current?.scrollBy({ left: -360 })}
                >
                  <ChevronLeft size={18} />
                </button>
              )}
              <div
                className={s.rail}
                data-start={arrows.start}
                data-end={arrows.end}
                ref={rail}
                role="group"
                aria-label={so ? "Qaybaha" : "Categories"}
              >
                <button
                  aria-pressed={!social && (!category || category === "all")}
                  onClick={() => update({ category: "", collection: "" })}
                >
                  <LayoutGrid size={15} /> {so ? "Dhammaan" : "All"}
                </button>
                <button
                  aria-pressed={social}
                  onClick={() => update({ collection: social ? "" : "facebook", category: "" })}
                >
                  Facebook
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    aria-pressed={active?.id === cat.id}
                    onClick={() => update({ category: cat.slug, collection: "" })}
                  >
                    {displayName(cat, so)}
                  </button>
                ))}
              </div>
              {arrows.end && (
                <button
                  className={s.next}
                  aria-label={so ? "Qaybaha xiga" : "More categories"}
                  onClick={() => rail.current?.scrollBy({ left: 360 })}
                >
                  <ChevronRight size={18} />
                </button>
              )}
            </div>
          )}

          <div className={s.tools}>
            <span aria-live="polite">
              {loading ? "…" : `${results.length} ${so ? "alaab" : results.length === 1 ? "item" : "items"}`}
            </span>
            <label className={s.sort}>
              <ArrowDownUp size={16} /> {sortLabels[sort] || sortLabels[""]}
              <select
                value={sort}
                aria-label={so ? "Kala saar" : "Sort by"}
                onChange={(e) => update({ sort: e.target.value })}
              >
                {Object.entries(sortLabels).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <button
              className={s.filters}
              onClick={() => {
                setInvalidRange(false);
                filters.current?.querySelector("form")?.reset();
                filters.current?.showModal();
              }}
            >
              <SlidersHorizontal size={16} /> {so ? "Shaandhee" : "Filters"} {count > 0 && <b>{count}</b>}
            </button>
          </div>
          {(count > 0 || query) && (
            <div className={s.applied}>
              {query && (
                <button onClick={() => update({ q: "" })}>
                  “{query}” <X size={14} />
                </button>
              )}
              {featured && (
                <button onClick={() => update({ featured: "" })}>
                  {so ? "Xulashada" : "Shop picks"} <X size={14} />
                </button>
              )}
              {stock && (
                <button onClick={() => update({ stock: "" })}>
                  {so ? "La dalban karo" : "Available to order"} <X size={14} />
                </button>
              )}
              {(min || max) && (
                <button onClick={() => update({ min: "", max: "" })}>
                  {min ? "$" + min : "$0"} – {max ? "$" + max : "∞"} <X size={14} />
                </button>
              )}
            </div>
          )}
        </>
      )}

      {loading ? (
        <LoadingGrid />
      ) : source === "catalog" && !products.length ? (
        <div className={s.empty} role="status">
          <h2>{so ? "Xidhiidhka hubi" : "We couldn’t load the shop"}</h2>
          <button className={s.primary} onClick={() => void refresh()}>
            {so ? "Mar kale isku day" : "Try again"}
          </button>
        </div>
      ) : results.length === 0 ? (
        <>
          <div className={s.empty}>
            {savedEmpty ? <Heart size={40} strokeWidth={1.35} /> : <SearchX size={40} strokeWidth={1.4} />}
            <h2>
              {savedEmpty
                ? so
                  ? "Weli waxba ma kaydsan"
                  : "No saved items yet"
                : so
                  ? "Alaab lama helin"
                  : "No items found"}
            </h2>
            <p>
              {savedEmpty
                ? so
                  ? "Taabo wadnaha alaabta aad jeceshahay si aad halkan ugu kaydiso."
                  : "Tap the heart on a product to keep it here."
                : so
                  ? "Raadi eray kale ama beddel shaandhada."
                  : "Try a different search or clear your filters."}
            </p>
            {savedOnly && !count && !query ? (
              <Link className={s.primary} href="/products">
                {so ? "Eeg alaabta" : "Explore the shop"} <ArrowRight size={17} />
              </Link>
            ) : (
              <button className={s.primary} onClick={() => update({}, true)}>
                {so ? "Dib u bilow" : "Clear filters"}
              </button>
            )}
          </div>
          {picks.length > 0 && (
            <div className={s.picks}>
              <div className={s.heading}>
                <h2>{so ? "Xulashada dukaanka" : "Shop picks"}</h2>
              </div>
              <div className={s.four}>
                {picks.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          <div className={results.length === 4 ? s.four : s.grid}>
            {results.slice(0, visible).map((product, index) => (
              <ProductCard key={product.id} product={product} eager={index < 4} />
            ))}
          </div>
          {visible < results.length && (
            <button className={s.load} onClick={() => update({ show: String(visible + pageSize) })}>
              {so ? "Sii eeg" : "Show more"}{" "}
              <span>
                {visible} / {results.length}
              </span>
            </button>
          )}
        </>
      )}

      <dialog
        className={s.dialog}
        ref={filters}
        aria-labelledby="catalog-filters"
        onClick={(e) => {
          if (e.target === e.currentTarget) filters.current?.close();
        }}
      >
        <form key={[min, max, stock, featured].join("/")} onSubmit={apply}>
          <div className={s.heading}>
            <h2 id="catalog-filters">{so ? "Shaandhee" : "Filters"}</h2>
            <button type="button" aria-label={close} onClick={() => filters.current?.close()}>
              <X size={21} />
            </button>
          </div>
          <fieldset>
            <legend>{so ? "Qiimaha" : "Price range"} · USD</legend>
            <div className={s.range}>
              <label>
                {so ? "Ugu yar" : "Minimum"}
                <input
                  name="min"
                  inputMode="decimal"
                  type="number"
                  min="0"
                  step=".01"
                  placeholder="0"
                  defaultValue={min}
                />
              </label>
              <label>
                {so ? "Ugu badan" : "Maximum"}
                <input
                  name="max"
                  inputMode="decimal"
                  type="number"
                  min="0"
                  step=".01"
                  placeholder={so ? "Xad ma leh" : "No limit"}
                  defaultValue={max}
                />
              </label>
            </div>
            {invalidRange && (
              <p role="alert">
                {so
                  ? "Qiimaha ugu yar ayaa ka badan kan ugu sarreeya."
                  : "Maximum must be at least the minimum."}
              </p>
            )}
          </fieldset>
          <label className={s.check}>
            {so ? "Keliya alaabta la dalban karo" : "Available to order"}
            <input name="stock" type="checkbox" defaultChecked={stock} />
          </label>
          <label className={s.check}>
            {so ? "Xulashada dukaanka" : "Shop picks only"}
            <input name="featured" type="checkbox" defaultChecked={featured} />
          </label>
          <div className={s.buttons}>
            <button
              type="button"
              onClick={() => {
                update({ stock: "", featured: "", min: "", max: "" });
                filters.current?.querySelector("form")?.reset();
                filters.current?.close();
              }}
            >
              {so ? "Nadiifi" : "Reset"}
            </button>
            <button className={s.primary}>{so ? "Muuji alaabta" : "Apply filters"}</button>
          </div>
        </form>
      </dialog>
    </section>
  );
}

export function LoadingGrid() {
  return (
    <div className={s.grid} aria-busy="true">
      {Array.from({ length: 8 }, (_, i) => (
        <div className={s.skeleton} key={i} />
      ))}
    </div>
  );
}
