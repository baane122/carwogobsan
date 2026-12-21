"use client";
import Link from "next/link";
import Image from "next/image";
import { useRef, useState, useEffect } from "react";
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
import { whatsappLink } from "@/lib/delivery";

function Campaign() {
  const { settings } = useShop();
  const so = useLanguage().language === "so";
  const [index, show] = useState(0);
  const touch = useRef(0),
    ref = useRef<HTMLElement>(null);
  const [paused, setPaused] = useState(false);
  const [stopped, stop] = useState(false);
  useEffect(() => {
    if (stopped || paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => {
      if (!document.hidden && ref.current && ref.current.getBoundingClientRect().bottom > 50)
        show((i) => (i + 1) % 3);
    }, 8500);
    return () => clearInterval(id);
  }, [paused, index, stopped]);
  const slides = [
    {
      label: so ? "Qalabka jikada" : "The cookware collection",
      first: so ? "Jikada" : "Kitchen",
      last: so ? "gurigaaga" : "essentials",
      btn: so ? "Hadda iibso" : "Shop cookware",
      path: "/products?category=cookware",
      image: settings.hero_image || "/images/shop/collection.webp",
    },
    {
      label: so ? "Koobab iyo tarmuusyo" : "Tea sets & flasks",
      first: so ? "Waqtiga" : "Time for",
      last: so ? "shaaha" : "tea",
      btn: so ? "Eeg alaabta" : "Shop tea sets",
      path: "/products?category=koobab-shaah",
      image: "/images/shop/tea.webp",
    },
    {
      label: so ? "Gaadhsiinta" : "Delivery & pickup",
      first: so ? "Ilaa" : "To your",
      last: so ? "gurigaaga" : "doorstep",
      btn: so ? "Eeg qiimaha" : "Check delivery",
      path: "/delivery",
      image: "/images/shop/rider.webp",
    },
  ];
  const slide = slides[index],
    title = index === 0 && settings[so ? "hero_so" : "hero_en"];
  return (
    <section
      className={"cg-hero scene-" + index}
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
        if (Math.abs(dx) > 55) show((i) => (i + (dx < 0 ? 1 : 2)) % 3);
      }}
    >
      <div className="cg-picture" key={slide.image}>
        <Image fill sizes="(max-width: 1280px) 100vw,1240px" src={slide.image} unoptimized alt="" priority />
      </div>
      <div className="cg-copy" key={index}>
        <span>{slide.label}</span>
        <h1 className={title ? "cg-custom" : ""}>
          {title || (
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
      <div className="cg-dots">
        <button
          className="cg-play"
          aria-label={stopped ? "Play slides" : "Pause slides"}
          onClick={() => {
            stop(!stopped);
            setPaused(false);
          }}
        >
          {stopped ? <Play size={12} /> : <Pause size={12} />}
        </button>
        {slides.map((item, i) => (
          <button key={item.label} aria-current={i === index} onClick={() => show(i)} aria-label={item.label}>
            <span />
          </button>
        ))}
      </div>
      <div className="cg-pagers">
        <button aria-label="Previous" onClick={() => show((index + 2) % 3)}>
          <ChevronLeft />
        </button>
        <button aria-label="Next" onClick={() => show((index + 1) % 3)}>
          <ChevronRight />
        </button>
      </div>
    </section>
  );
}
const featuredOrder = [
  "juice-service",
  "tea-service",
  "gobsan-61-milton-blush",
  "gobsan-48-grey-gold-flask",
  "cookware-enameled-dutch-oven",
  "teal-flask",
  "set-family-dinner-set",
  "rose-flask",
  "bileedh-decorative-plate",
  "kulayliso-herb-carousel",
  "qurarad-crystal-vase",
  "koobab-sharaab-juice-glass",
];
export default function Home() {
  const { categories, products, settings } = useShop(),
    so = useLanguage().language === "so";
  const rail = useRef<HTMLDivElement>(null);
  const featured = products
    .filter((p) => p.featured)
    .sort((a, b) => (featuredOrder.indexOf(a.id) + 1 || 100) - (featuredOrder.indexOf(b.id) + 1 || 100))
    .slice(0, 10);
  const less = products
    .filter((p) => p.id.startsWith("gobsan-") && !p.featured)
    .sort((a, b) => a.price - b.price)
    .slice(0, 6);
  const [expanded, toggle] = useState(false);
  return (
    <div className="cg-width cg-home">
      <Link href="/products?focus=1" className="cg-mobile-search">
        <Search size={19} />
        <span>{so ? "Raadi koobab, digsiyo, tarmuusyo…" : "Search cookware, tea sets, glassware…"}</span>
      </Link>
      <Campaign />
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
              <Link key={c.id} href={"/products?category=" + encodeURIComponent(c.slug)}>
                <span>{c.image && <Image src={c.image} alt="" width={108} height={108} unoptimized />}</span>
                {so ? c.name_so : c.name_en}
              </Link>
            ))}
          </div>
          {!expanded && (
            <button
              className="cg-nextcat"
              aria-label="More categories"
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
      {featured.length > 0 && (
        <section className="cg-section">
          <div className="cg-title">
            <h2>{so ? "Alaabta la xushay" : "Featured picks"}</h2>
            <Link href="/products?featured=1">
              {so ? "Dhammaan" : "View all"}
              <ChevronRight size={16} />
            </Link>
          </div>
          <div className="cg-cards">
            {featured.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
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
            <Link href="/delivery">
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
      {less.length > 0 && (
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
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
      <section className="cg-help">
        <div>
          <Store size={27} />
          <div>
            <h2>{so ? "Ma weyday alaab?" : "Looking for something else?"}</h2>
            <p>
              {so ? "Sawirka noogu soo dir WhatsApp." : "Send a photo on WhatsApp and we’ll check the price."}
            </p>
          </div>
        </div>
        <a
          target="_blank"
          rel="noreferrer"
          href={whatsappLink(
            so
              ? "Salaan Carwo Gobsan! Waxaan rabaa inaan qiime weydiiyo."
              : "Hello Carwo Gobsan! Could I get a quote for an item?",
            settings.whatsapp,
          )}
        >
          <WhatsAppIcon size={19} />
          {so ? "Weydii qiimaha" : "Request a quote"}
        </a>
      </section>
    </div>
  );
}
