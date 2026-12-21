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
import { deliveryZones, placeName, whatsappLink } from "@/lib/delivery";

export function WhatsAppIcon({ size = 22 }: { size?: number }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path
        fillRule="evenodd"
        d="M12 1a10.88 10.88 0 0 0-9.5 16.22L1 23l5.93-1.53A10.93 10.93 0 1 0 12 1Zm0 1.96a8.96 8.96 0 1 1-4.58 16.65l-.36-.2-3.34.88.87-3.3-.22-.38A8.96 8.96 0 0 1 12 2.96Zm-3.37 4.1c-.26 0-.58.04-.85.32-.36.38-1.25 1.2-1.25 2.87s1.23 3.24 1.4 3.47c.17.22 2.4 3.72 5.87 4.88 2.48.82 3.28.39 3.95-.08.61-.43 1.09-1.38 1.1-2.04.02-.38.01-.49-.19-.59-.24-.13-2.25-1.12-2.56-1.23-.32-.11-.55-.17-.78.17-.24.36-.95 1.21-1.16 1.45-.23.24-.47.25-.82.08-1.2-.6-2.48-1.26-3.81-3.29-.28-.42.16-.68.81-1.52.22-.27.37-.56.2-.91l-1.07-2.6c-.24-.55-.48-.98-.84-.98Z"
        transform="translate(0 -.5)"
      />
    </svg>
  );
}
type InstallEvent = Event & { prompt: () => Promise<void> };
export function Storefront({ children }: { children: ReactNode }) {
  const path = usePathname(),
    router = useRouter();
  const { language, setLanguage } = useLanguage(),
    so = language === "so";
  const { settings, saved } = useShop();
  const items = useCartStore((s) => s.items),
    count = items.reduce((n, i) => n + i.quantity, 0);
  const [zone, setZone] = useState(""),
    [search, setSearch] = useState("");
  const [install, setInstall] = useState<InstallEvent>();
  const [installed, setInstalled] = useState(false);
  const chat = useRef<HTMLDialogElement>(null),
    instructions = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const sync = () => {
      try {
        const key = localStorage.getItem("cg-zone");
        const z = deliveryZones.find((z) => z.id === key);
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
    chat.current?.close();
  }, [path]);
  if (path.startsWith("/admin") || path === "/rider") return <>{children}</>;
  const ask = (quote: boolean) =>
    whatsappLink(
      [
        so ? "*Salaan Carwo Gobsan!*" : "*Hi Carwo Gobsan!*",
        quote
          ? so
            ? "Fadlan ii soo dir qiimaha iyo kharashka keenista."
            : "Could I get a quote including delivery?"
          : so
            ? "Waxaan rabaa inaan dalbado."
            : "I’d like to place an order.",
        ...items.map(
          (i) =>
            i.quantity + " × " + ((so && i.nameSo) || i.name) + " · $" + (i.price * i.quantity).toFixed(2),
        ),
        zone,
      ]
        .filter(Boolean)
        .join("\n"),
      settings.whatsapp,
    );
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
    <button className="cg-contact" onClick={() => chat.current?.showModal()}>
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
      <div className="cg-notice">
        <div className="cg-width">
          <Link href="/delivery">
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
          <Link href="/delivery" className="cg-location">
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
      <main className="cg-main">{children}</main>
      <footer className="cg-footer">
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
            <Link href="/delivery">{so ? "Gaadhsiinta" : "Delivery prices"}</Link>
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
      <nav className="cg-nav" aria-label="Shop">
        <Link href="/" data-active={path === "/"}>
          <House />
          {so ? "Hoyga" : "Home"}
        </Link>
        <Link href="/products" data-active={path.startsWith("/products")}>
          <LayoutGrid />
          {so ? "Dukaan" : "Shop"}
        </Link>
        <button onClick={() => chat.current?.showModal()}>
          <WhatsAppIcon />
          WhatsApp
        </button>
        <Link href="/delivery" data-active={path === "/delivery" || path === "/track"}>
          <Truck />
          {so ? "Keenis" : "Delivery"}
        </Link>
        <Link href="/cart" data-active={path === "/cart"}>
          {bag}
          {so ? "Dambiil" : "Cart"}
        </Link>
      </nav>
      <dialog
        className="cg-dialog"
        ref={chat}
        onClick={(e) => {
          if (e.target === e.currentTarget) chat.current?.close();
        }}
      >
        <div>
          <button aria-label="Close" onClick={() => chat.current?.close()}>
            <X size={20} />
          </button>
          <WhatsAppIcon size={35} />
          <h2>WhatsApp</h2>
          <p>
            {so ? "La hadal Carwo Gobsan" : "Chat with Carwo Gobsan"} ·{" "}
            {settings.whatsapp && settings.whatsapp !== "252633800999"
              ? settings.whatsapp
              : "+252 63 3800999"}
          </p>
          <a target="_blank" rel="noreferrer" href={ask(false)} onClick={() => chat.current?.close()}>
            {so ? "Dalbo" : "Order on WhatsApp"}
            <ArrowRight size={18} />
          </a>
          <a target="_blank" rel="noreferrer" href={ask(true)} onClick={() => chat.current?.close()}>
            {so ? "Weydii qiimaha" : "Request a quote"}
            <ArrowRight size={18} />
          </a>
        </div>
      </dialog>
      <dialog className="cg-dialog" ref={instructions}>
        <div>
          <button aria-label="Close" onClick={() => instructions.current?.close()}>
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
