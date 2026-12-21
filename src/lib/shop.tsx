"use client";
import { useState, useRef, useCallback, useContext, createContext, useEffect, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Check } from "lucide-react";
import { useCartStore } from "./store";
import { useLanguage } from "@/components/language-context";
import type { Product, categories } from "./data";

type Catalog = { products: Product[]; categories: typeof categories };
type Shop = Catalog & {
  busy: boolean;
  saved: string[];
  settings: Record<string, string>;
  toggleSaved: (id: string) => void;
  add: (p: Product, quantity?: number) => void;
};
const context = createContext<Shop | null>(null);
export function useShop() {
  const value = useContext(context);
  if (!value) throw Error("Store unavailable");
  return value;
}
const priority = [
  "cookware",
  "geeg",
  "koobab-shaah",
  "set",
  "small-appliances",
  "qurarad",
  "bileedh",
  "caag",
  "kulayliso",
  "macaan",
  "koobab-sharaab",
  "gees",
  "shabag-khudrad",
];
export function ShopProvider({ children, initial }: { children: ReactNode; initial: Catalog }) {
  const admin = usePathname().startsWith("/admin");
  const [catalog, setCatalog] = useState(initial);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(true);
  const [saved, setSaved] = useState<string[]>([]);
  const [toast, setToast] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const so = useLanguage().language === "so";
  useEffect(() => {
    if (admin) return;
    void useCartStore.persist.rehydrate();
    try {
      const data = JSON.parse(localStorage.getItem("cg-saved") || "[]");
      if (Array.isArray(data)) setSaved(data.filter((id) => typeof id === "string"));
    } catch {}
    const ctrl = new AbortController();
    function read(url: string) {
      return fetch(url, { signal: ctrl.signal, cache: "no-store" }).then((res) => {
        if (!res.ok) throw Error();
        return res.json();
      });
    }
    function load() {
      read("/api/products")
        .then((data) => {
          if (Array.isArray(data.products) && Array.isArray(data.categories))
            setCatalog({ products: data.products, categories: data.categories });
        })
        .catch(() => {})
        .finally(() => {
          if (!ctrl.signal.aborted) setBusy(false);
        });
      read("/api/settings")
        .then((data) => setSettings(data.settings || {}))
        .catch(() => {});
    }
    load();
    window.addEventListener("online", load);
    window.addEventListener("focus", load);
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production")
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    return () => {
      ctrl.abort();
      clearTimeout(timer.current);
      window.removeEventListener("online", load);
      window.removeEventListener("focus", load);
    };
  }, [admin]);
  const toggleSaved = useCallback((id: string) => {
    setSaved((ids) => {
      const next = ids.includes(id) ? ids.filter((i) => i !== id) : [id, ...ids];
      try {
        localStorage.setItem("cg-saved", JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);
  const add = useCallback(
    (p: Product, quantity = 1) => {
      const store = useCartStore.getState(),
        was = store.items.find((i) => i.id === p.id)?.quantity || 0;
      const next = Math.min(99, p.stock, was + quantity);
      if (!p.active || next <= was) return;
      if (!was)
        store.addItem({
          id: p.id,
          name: p.name_en,
          nameSo: p.name_so,
          image: p.image,
          price: p.price,
          category: p.category,
        });
      if (was || quantity > 1) store.updateQuantity(p.id, next);
      setToast((so ? p.name_so : p.name_en) || p.name_en);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setToast(""), 2800);
    },
    [so],
  );
  const ordered = [...catalog.categories].sort(
    (a, b) => (priority.indexOf(a.slug) + 1 || 100) - (priority.indexOf(b.slug) + 1 || 100),
  );
  return (
    <context.Provider value={{ ...catalog, categories: ordered, busy, saved, settings, toggleSaved, add }}>
      {children}
      {toast && !admin && (
        <div className="cg-toast" role="status">
          <Check size={17} />
          <span>
            {so ? "Waa lagu daray" : "Added"} · {toast}
          </span>
          <Link href="/cart" onClick={() => setToast("")}>
            {so ? "Dambiisha" : "View cart"}
          </Link>
        </div>
      )}
    </context.Provider>
  );
}
