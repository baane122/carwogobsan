"use client";
import Link from "next/link";
import Image from "next/image";
import { CatalogImage } from "@/components/catalog-image";
import { useRef, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import type { Product } from "@/lib/data";
import { highlights } from "@/lib/highlights";
import { homeSettings, homeSlides, type HomeConfig } from "@/lib/home-settings";
import { displayName, price } from "@/components/catalog/product";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  ChevronLeft,
  Search,
  Truck,
  Store,
  Pause,
  Play,
} from "lucide-react";
import { useShop } from "@/lib/shop";
import { useLanguage } from "@/components/language-context";
import { ProductCard } from "@/components/product-card";
import { WhatsAppIcon } from "@/components/storefront";
import { useDraftPreview } from "./chat-context";

function QuickFind({ products, so }: { products: Product[]; so: boolean }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const term = query.trim().toLowerCase();
  const matches = term
    ? products
        .filter((p) => (p.name_en + " " + p.name_so + " " + p.category).toLowerCase().includes(term))
        .slice(0, 4)
    : [];
  const path = "/products?q=" + encodeURIComponent(query.trim());
  return (
    <form
      className="cg-find"
      role="search"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
      onSubmit={(e) => {
        e.preventDefault();
        setOpen(false);
        router.push(path);
      }}
    >
      <div className="cg-mobile-search">
        <Search size={19} aria-hidden />
        <input
          type="search"
          autoComplete="off"
          enterKeyHint="search"
          aria-label={so ? "Raadi alaab" : "Search products"}
          placeholder={so ? "Raadi koobab, digsiyo…" : "Search cookware, tea sets…"}
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
        />
        <button type="submit" aria-label={so ? "Raadi" : "Search"}>
          <ArrowRight size={17} />
        </button>
      </div>
      {open && term && (
        <div className="cg-suggest" onMouseDown={(e) => e.preventDefault()}>
          {matches.map((item) => (
            <Link key={item.id} prefetch={false} href={"/products/" + encodeURIComponent(item.id)}>
              {item.image && <CatalogImage alt="" src={item.image} width={42} height={42} />}
              <span>{displayName(item, so)}</span>
              <strong>{price(item.price)}</strong>
            </Link>
          ))}
          <Link href={path}>
            {so ? "Eeg natiijooyinka oo dhan" : "See all results"} <ArrowRight size={17} />
          </Link>
        </div>
      )}
    </form>
  );
}

function Campaign({ jug, config }: { jug?: Product; config: HomeConfig }) {
  const so = useLanguage().language === "so";
  const slides = homeSlides(config, so, jug);
  const count = slides.length;
  const [position, show] = useState(0);
  const index = position % count;
  const touch = useRef(0),
    ref = useRef<HTMLElement>(null);
  const [paused, setPaused] = useState(false);
  const [stopped, stop] = useState(false);
  useEffect(() => {
    if (count < 2 || stopped || paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      return;
    const id = setInterval(() => {
      if (!document.hidden && ref.current && ref.current.getBoundingClientRect().bottom > 50)
        show((i) => (i + 1) % count);
    }, 8500);
    return () => clearInterval(id);
  }, [paused, index, stopped, count]);
  const slide = slides[index];
  const headline = slide.headline;
  function move(delta: number) {
    show((i) => (i + delta + count) % count);
  }
  return (
    <section
      className={"cg-hero scene-" + slide.scene}
      data-paused={stopped || paused}
      ref={ref}
      aria-label={so ? "Alaab iyo adeegyo" : "Shop highlights"}
      aria-roledescription="carousel"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={(e) => {
        if (e.target.matches(":focus-visible")) setPaused(true);
      }}
      onBlur={() => setPaused(false)}
      onTouchStart={(e) => {
        touch.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        const dx = e.changedTouches[0].clientX - touch.current;
        if (Math.abs(dx) > 55) move(dx < 0 ? 1 : -1);
      }}
    >
      <div className="cg-picture" key={slide.id + slide.image}>
        <picture>
          {slide.scene === "serve" && (
            <source media="(max-width: 720px)" srcSet="/images/shop/serve-sm.webp" />
          )}
          <CatalogImage
            fill
            sizes="(max-width: 1280px) 100vw,1240px"
            src={slide.image}
            alt=""
            loading="eager"
            fetchPriority="high"
          />
        </picture>
      </div>
      <div className="cg-copy" key={index}>
        <span>{slide.label}</span>
        <h1 className={headline ? "cg-custom" : ""}>
          {headline || (
            <>
              {slide.first}
              <br />
              <i>{slide.last}</i>
            </>
          )}
        </h1>
        <Link href={slide.path}>
          {slide.btn}
          <ArrowRight size={17} />
        </Link>
      </div>
      {count > 1 && (
        <>
          <div className="cg-dots">
            <button
              className="cg-play"
              aria-label={
                stopped ? (so ? "Daar sawirrada" : "Play slides") : so ? "Haki sawirrada" : "Pause slides"
              }
              onClick={() => {
                stop(!stopped);
                setPaused(false);
              }}
            >
              {stopped ? <Play size={12} /> : <Pause size={12} />}
            </button>
            {slides.map((item, i) => (
              <button
                key={item.id}
                aria-current={i === index}
                onClick={() => show(i)}
                aria-label={item.label}
              >
                <span />
              </button>
            ))}
          </div>
          <div className="cg-pagers">
            <button aria-label={so ? "Hore" : "Previous"} onClick={() => move(-1)}>
              <ChevronLeft />
            </button>
            <button aria-label={so ? "Xiga" : "Next"} onClick={() => move(1)}>
              <ChevronRight />
            </button>
          </div>
        </>
      )}
    </section>
  );
}
export default function Home({
  preview,
}: {
  preview: { categories: typeof import("@/lib/data").categories; products: Product[] };
}) {
  const previewChat = useDraftPreview();
  const shop = useShop(),
    { settings } = shop,
    so = useLanguage().language === "so";
  const { categories, products } =
    shop.busy || (shop.source === "catalog" && !shop.products.length) ? preview : shop;
  const config = homeSettings(settings);
  const { sections, featuredIds } = config;
  const { featured: defaults, less } = highlights(products);
  const picks = featuredIds
    .map((id) => products.find((p) => p.id === id && p.active))
    .filter((p): p is Product => Boolean(p));
  const featured = picks.length ? picks : defaults;
  const rail = useRef<HTMLDivElement>(null);
  const [expanded, toggle] = useState(false);
  return (
    <div className="cg-width cg-home">
      <QuickFind products={products} so={so} />
      <Campaign config={config} jug={products.find((p) => p.id === "juice-service")} />
      {sections.categories && (
        <section className="cg-section">
          <div className="cg-title">
            <h2>{so ? "Qaybaha" : "Shop by category"}</h2>
            <button aria-expanded={expanded} onClick={() => toggle((v) => !v)}>
              {expanded ? (so ? "Yaree" : "Show less") : so ? "Dhammaan" : "View all"}
              <ChevronRight size={16} />
            </button>
          </div>
          <div className="cg-catbox">
            <div className={"cg-cats" + (expanded ? " expanded" : "")} ref={rail}>
              {categories.map((c) => (
                <Link prefetch={false} key={c.id} href={"/products?category=" + encodeURIComponent(c.slug)}>
                  <span>
                    {c.image && <CatalogImage src={c.image} alt="" width={108} height={108} />}
                  </span>
                  {so ? c.name_so : c.name_en}
                </Link>
              ))}
            </div>
            {!expanded && (
              <button
                className="cg-nextcat"
                aria-label={so ? "Qaybo kale" : "More categories"}
                onClick={() => {
                  const el = rail.current;
                  if (el)
                    el.scrollTo({
                      left:
                        el.clientWidth + el.scrollLeft >= el.scrollWidth - 5
                          ? 0
                          : el.scrollLeft + el.clientWidth * 0.7,
                      behavior: "smooth",
                    });
                }}
              >
                <ChevronRight size={18} />
              </button>
            )}
          </div>
        </section>
      )}
      {sections.featured && featured.length > 0 && (
        <section className="cg-section">
          <div className="cg-title">
            <h2>{so ? "Alaabta la xushay" : "Featured picks"}</h2>
            <Link href={picks.length ? "/products" : "/products?featured=1"}>
              {so ? "Dhammaan" : "View all"}
              <ChevronRight size={16} />
            </Link>
          </div>
          <div className="cg-cards">
            {featured.map((p, index) => (
              <ProductCard key={p.id} product={p} eager={index < 2} />
            ))}
          </div>
        </section>
      )}
      {sections.delivery && (
        <section className="cg-rider">
          <div>
            <span>
              <Truck size={18} />
              {so ? "Gaadhsiinta" : "Delivery in Somaliland"}
            </span>
            <h2>{so ? "Ka soo qaado dukaanka ama guriga ku hel." : "Pick it up or have it delivered."}</h2>
            <p>
              {so
                ? "Dalabka ka qaado Suuqa Hadhwanaag ama hubi qiimaha gaadhsiinta magaaladaada."
                : "Collect your order at Suuqa Hadhwanaag Mall or check delivery to your district or town."}
            </p>
            <div>
              <Link href="/cart#delivery">
                {so ? "Eeg qiimaha" : "Check delivery"} <ArrowRight size={16} />
              </Link>
              <Link href="/track">
                {so ? "Raac dalabka" : "Track order"} <ArrowUpRight size={16} />
              </Link>
            </div>
          </div>
          <Image
            width={1380}
            height={774}
            src="/images/shop/rider.webp"
            alt={so ? "Gaadhsiinta Carwo Gobsan" : "Carwo Gobsan delivery rider"}
            unoptimized
          />
        </section>
      )}
      {sections.facebook && less.length > 0 && (
        <section className="cg-section">
          <div className="cg-title">
            <h2>{so ? "Ka aragtay Facebook" : "As seen on Facebook"}</h2>
            <Link href="/products?collection=facebook">
              {so ? "Dhammaan" : "Shop all"}
              <ChevronRight size={16} />
            </Link>
          </div>
          <div className="cg-cards cg-social">
            {less.map((p) => (
              <ProductCard key={p.id} product={p} eager />
            ))}
          </div>
        </section>
      )}
      {sections.quote && (
        <section className="cg-help">
          <div>
            <Store size={27} />
            <div>
              <h2>{so ? "Ma weyday alaab?" : "Looking for something else?"}</h2>
              <p>
                {so
                  ? "Sawirka noogu soo dir WhatsApp."
                  : "Send a photo on WhatsApp and we’ll check the price."}
              </p>
            </div>
          </div>
          <button type="button" aria-haspopup="dialog" onClick={() => previewChat({ so, quote: true })}>
            <WhatsAppIcon size={19} />
            {so ? "Weydii qiimaha" : "Request a quote"}
          </button>
        </section>
      )}
    </div>
  );
}
