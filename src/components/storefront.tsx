"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useRef, type ReactNode } from "react";
import {
  ArrowRight,
  ChevronDown,
  Heart,
  House,
  LayoutGrid,
  MapPin,
  Search,
  ShoppingBag,
  Truck,
  X,
  Globe2,
  Smartphone,
  Share,
  PlusSquare,
} from "lucide-react";
import { useLanguage } from "./language-context";
import { useShop } from "@/lib/shop";
import { useCartStore } from "@/lib/store";
import { deliveryZones, placeName, type DeliveryZone } from "@/lib/delivery";
import type { Draft } from "@/lib/whatsapp";
import { ChatSource, DraftPreview } from "./chat-context";
import { ChatSheet } from "./chat-sheet";

import { WhatsAppIcon } from "./whatsapp-icon";
export { WhatsAppIcon };
type InstallEvent = Event & { prompt: () => Promise<void> };
export function Storefront({ children }: { children: ReactNode }) {
  const path = usePathname(),
    router = useRouter();
  const { language, setLanguage } = useLanguage(),
    so = language === "so";
  const { settings, saved, products, source } = useShop();
  const items = useCartStore((s) => s.items),
    count = items.reduce((n, i) => n + i.quantity, 0);
  const [zone, setZone] = useState(""),
    [search, setSearch] = useState("");
  const [install, setInstall] = useState<InstallEvent>();
  const [installed, setInstalled] = useState(false);
  const [draft, preview] = useState<Draft | null>(null);
  const [zoneKey, setZoneKey] = useState("");
  const [rate, setRate] = useState<DeliveryZone>();
  const chat = useRef<(() => Draft | null) | null>(null);
  const instructions = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const sync = () => {
      try {
        const key = localStorage.getItem("cg-zone");
        const z = deliveryZones.find((z) => z.id === key);
        setZoneKey(key || "");
        setZone(key === "other" ? localStorage.getItem("cg-zone-town") || "" : z?.district || z?.city || "");
      } catch {}
    };
    sync();
    window.addEventListener("cg-zone", sync);
    window.addEventListener("storage", sync);
    const save = (e: Event) => {
      e.preventDefault();
      setInstall(e as InstallEvent);
    };
    const done = () => setInstalled(true);
    setInstalled(window.matchMedia("(display-mode: standalone)").matches);
    window.addEventListener("beforeinstallprompt", save);
    window.addEventListener("appinstalled", done);
    return () => {
      window.removeEventListener("cg-zone", sync);
      window.removeEventListener("storage", sync);
      window.removeEventListener("beforeinstallprompt", save);
      window.removeEventListener("appinstalled", done);
    };
  }, []);
  useEffect(() => {
    setSearch("");
    preview(null);
  }, [path]);
  // Outside checkout, only fetch a rate for a shopper who already chose
  // a destination. A stale or unavailable rate should invite a quote.
  const readRate = Boolean(
    zoneKey && count && path !== "/cart" && !path.startsWith("/admin") && path !== "/rider",
  );
  useEffect(() => {
    setRate(undefined);
    if (!readRate) return;
    const controller = new AbortController();
    fetch("/api/delivery", { cache: "no-store", signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (controller.signal.aborted || data?.source === "fallback") return;
        const live = data?.zones?.find((z: DeliveryZone) => z.active && z.id === zoneKey);
        if (live) {
          setRate(live);
          if (zoneKey !== "other") setZone(live.district || live.city);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [zoneKey, readRate]);
  if (path.startsWith("/admin") || path === "/rider") return <>{children}</>;
  function openChat() {
    const selected = chat.current?.();
    if (selected) {
      preview(selected);
      return;
    }
    const fee = zoneKey && items.length ? (rate?.id === zoneKey ? rate.fee : null) : undefined;
    const stock = new Map(products.map((p) => [p.id, p]));
    const lines = items.map((item) => {
      const p = source === "supabase" && stock.get(item.id);
      return p ? { ...item, name: p.name_en, nameSo: p.name_so, price: p.price, image: p.image } : item;
    });
    const needsQuote =
      !lines.length ||
      fee === null ||
      lines.some(
        (item) =>
          item.price <= 0 || (source === "supabase" && (stock.get(item.id)?.stock ?? 0) < item.quantity),
      );
    preview({
      so,
      quote: needsQuote,
      items: lines,
      fee,
      destination: items.length ? placeName(zone, so) : "",
    });
  }
  const lang = (
    <button
      className="cg-lang"
      onClick={() => setLanguage(so ? "en" : "so")}
      aria-label={so ? "Switch to English" : "Af Soomaali"}
    >
      <Globe2 size={16} />
      {so ? "EN" : "SO"}
    </button>
  );
  const contact = (
    <button className="cg-contact" aria-haspopup="dialog" onClick={openChat}>
      <WhatsAppIcon size={21} />
      WhatsApp
    </button>
  );
  const bag = (
    <span className="cg-bag">
      <ShoppingBag size={22} />
      {count > 0 && <b>{count}</b>}
    </span>
  );
  const logo = (
    <Link href="/" aria-label="Carwo Gobsan" className="cg-logo">
      <Image
        width={506}
        height={126}
        src="/images/shop/wordmark.webp"
        priority
        unoptimized
        alt="Carwo Gobsan"
      />
    </Link>
  );
  return (
    <>
      <div className="cg-notice" data-home={path === "/"}>
        <div className="cg-width">
          <Link href="/cart#delivery">
            <Truck size={16} />
            {settings[so ? "announcement_so" : "announcement_en"] ||
              (so ? "Gaadhsiin bilaash ah gudaha Hargeysa" : "Free delivery in Hargeisa")}
            <ArrowRight size={14} />
          </Link>
          <div>
            <Link href="/track">{so ? "Raac dalabka" : "Track order"}</Link>
            <Link href="/contact">{so ? "Nala soo xidhiidh" : "Contact"}</Link>
            {lang}
          </div>
        </div>
      </div>
      <header className="cg-header">
        <div className="cg-width cg-top">
          {logo}
          <Link href="/cart#delivery" className="cg-location">
            <MapPin size={19} />
            <span>
              <small>{so ? "Geyn" : "Deliver to"}</small>
              <strong>{placeName(zone || "Hargeisa", so)}</strong>
            </span>
            <ChevronDown size={14} />
          </Link>
          <form
            className="cg-search"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              router.push("/products?q=" + encodeURIComponent(search.trim()));
              setSearch("");
            }}
          >
            <Search size={19} />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label={so ? "Raadi" : "Search shop"}
              placeholder={so ? "Raadi digsiyo, koobab, tarmuusyo…" : "Search cookware, tea sets, glassware…"}
            />
            <button aria-label={so ? "Raadi" : "Search"}>
              <ArrowRight size={19} />
            </button>
          </form>
          <div className="cg-utils">
            {contact}
            {lang}
            <Link href="/saved" aria-label={so ? "Kaydsan" : "Saved items"}>
              <Heart
                size={23}
                fill={saved.length ? "#e60000" : "none"}
                color={saved.length ? "#e60000" : "currentColor"}
              />
            </Link>
            <Link href="/cart" aria-label={(so ? "Dambiisha" : "Cart") + " (" + count + ")"}>
              {bag}
            </Link>
          </div>
        </div>
      </header>
      <ChatSource.Provider value={chat}>
        <DraftPreview.Provider value={preview}>
          <main className="cg-main">{children}</main>
        </DraftPreview.Provider>
      </ChatSource.Provider>
      <footer className="cg-footer" data-checkout={path === "/cart"}>
        <div className="cg-width">
          <section>
            {logo}
            <p>{settings.address || "Suuqa Hadhwanaag Mall, Hargeisa"}</p>
            <a href={"tel:" + (settings.phone || "+252633800999")}>
              {settings.phone && settings.phone !== "+252633800999" ? settings.phone : "+252 63 3800999"}
            </a>
          </section>
          <section>
            <b>{so ? "Dukaanka" : "Shop"}</b>
            <Link href="/products">{so ? "Dhammaan" : "All products"}</Link>
            <Link href="/cart#delivery">{so ? "Dambiisha iyo keenista" : "Cart & delivery"}</Link>
            <Link href="/track">{so ? "Raac dalabka" : "Track your order"}</Link>
          </section>
          <section>
            <b>Carwo Gobsan</b>
            <Link href="/about">{so ? "Nagu saabsan" : "About us"}</Link>
            <Link href="/contact">{so ? "Nala soo xidhiidh" : "Visit the shop"}</Link>
            <a href="https://www.facebook.com/gobsan01" target="_blank" rel="noreferrer">
              Facebook
            </a>
          </section>
          <section>
            {contact}
            {!installed && (
              <button
                className="cg-install"
                onClick={() => {
                  if (install) {
                    void install.prompt();
                    setInstall(undefined);
                  } else instructions.current?.showModal();
                }}
              >
                <Smartphone size={17} />
                {so ? "Ku dar shaashadda" : "Add to home screen"}
              </button>
            )}
          </section>
          <div className="cg-fine">
            <span>© 2026 Carwo Gobsan</span>
            <Link href="/privacy">{so ? "Asturnaanta" : "Privacy"}</Link>
            <Link href="/terms">{so ? "Shuruudaha" : "Terms"}</Link>
          </div>
        </div>
      </footer>
      <nav className="cg-nav" aria-label={so ? "Dukaanka" : "Shop"}>
        <Link href="/" aria-current={path === "/" ? "page" : undefined}>
          <House />
          {so ? "Hoyga" : "Home"}
        </Link>
        <Link href="/products" aria-current={path.startsWith("/products") ? "page" : undefined}>
          <LayoutGrid />
          {so ? "Dukaan" : "Shop"}
        </Link>
        <button aria-haspopup="dialog" onClick={openChat}>
          <WhatsAppIcon />
          WhatsApp
        </button>
        <Link href="/cart" aria-current={path === "/cart" ? "page" : undefined}>
          {bag}
          {so ? "Dambiil" : "Cart"}
        </Link>
      </nav>
      {draft && <ChatSheet draft={draft} settings={settings} dismiss={() => preview(null)} />}
      <dialog className="cg-dialog" ref={instructions}>
        <div>
          <button aria-label={so ? "Xidh" : "Close"} onClick={() => instructions.current?.close()}>
            <X size={20} />
          </button>
          <Smartphone />
          <h2>{so ? "Ku dar shaashadda" : "Add to home screen"}</h2>
          <p>
            <Share size={16} /> iPhone · {so ? "Safari ka taabo Share" : "Open in Safari and tap Share"},{" "}
            {so ? "kadib" : "then"} <b>Add to Home Screen</b>.
          </p>
          <p>
            <PlusSquare size={16} /> Android · {so ? "Fur liiska Chrome" : "From the Chrome menu, choose"}{" "}
            <b>Install app</b>.
          </p>
        </div>
      </dialog>
    </>
  );
}
