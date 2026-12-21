"use client";
import {
  useState,
  useRef,
  useMemo,
  useCallback,
  useContext,
  createContext,
  useEffect,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Check } from "lucide-react";
import { useCartStore } from "./store";
import { useLanguage } from "@/components/language-context";
import type { Product, categories } from "./data";
import { orderedCategories } from "./highlights";

type Catalog = { products: Product[]; categories: typeof categories };
type Shop = Catalog & {
  busy: boolean;
  source: "supabase" | "catalog";
  refresh: () => Promise<void>;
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
type Stock = Catalog & { source: Shop["source"] };
async function read(url: string) {
  const ctrl = new AbortController();
  const timeout = setTimeout(() => ctrl.abort(), 14000);
  try {
    const res = await fetch(url, { signal: ctrl.signal, cache: "no-store" });
    if (!res.ok) throw Error("Shop request failed");
    return await res.json();
  } finally {
    clearTimeout(timeout);
  }
}
export function ShopProvider({ children }: { children: ReactNode }) {
  const path = usePathname();
  const admin = path.startsWith("/admin") || path === "/rider";
  const browsing = path === "/" || path === "/cart" || path === "/saved" || path.startsWith("/products");
  const [catalog, setCatalog] = useState<Stock>({ products: [], categories: [], source: "catalog" });
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(true);
  const [saved, setSaved] = useState<string[]>([]);
  const [toast, setToast] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const so = useLanguage().language === "so";
  const stockRequest = useRef<Promise<void>>();
  const settingsRequest = useRef<Promise<void>>();
  const lastStock = useRef(0),
    lastSettings = useRef(0);

  // Keep one request in flight across client-side route changes. Checkout still
  // validates every price and stock level on the server at submission.
  const load = useCallback(
    async (force: boolean) => {
      const now = Date.now();
      if (browsing && !stockRequest.current && (force || now - lastStock.current > 30000)) {
        if (!lastStock.current) setBusy(true);
        stockRequest.current = read("/api/products")
          .then((data) => {
            if (!Array.isArray(data.products) || !Array.isArray(data.categories))
              throw Error("Incomplete catalog");
            const source = data.source === "supabase" ? "supabase" : "catalog";
            setCatalog({ products: data.products, categories: orderedCategories(data.categories), source });
            if (source === "supabase") lastStock.current = Date.now();
          })
          .catch(() => {
            lastStock.current = 0;
            setCatalog((previous) => ({ ...previous, source: "catalog" }));
          })
          .finally(() => {
            setBusy(false);
            stockRequest.current = undefined;
          });
      }
      if (!settingsRequest.current && (force || now - lastSettings.current > 60000)) {
        settingsRequest.current = read("/api/settings")
          .then((data) => {
            setSettings(data.settings || {});
            lastSettings.current = Date.now();
          })
          .catch(() => {})
          .finally(() => {
            settingsRequest.current = undefined;
          });
      }
      await Promise.all([stockRequest.current, settingsRequest.current]);
    },
    [browsing],
  );
  const refresh = useCallback(() => load(true), [load]);
  useEffect(() => {
    if (admin) return;
    void useCartStore.persist.rehydrate();
    try {
      const data = JSON.parse(localStorage.getItem("cg-saved") || "[]");
      if (Array.isArray(data)) setSaved(data.filter((id) => typeof id === "string"));
    } catch {}
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production")
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    return () => clearTimeout(timer.current);
  }, [admin]);

  useEffect(() => {
    if (admin) return;
    const sync = () => void load(false);
    sync();
    window.addEventListener("online", refresh);
    window.addEventListener("focus", sync);
    return () => {
      window.removeEventListener("online", refresh);
      window.removeEventListener("focus", sync);
    };
  }, [admin, path, load, refresh]);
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
  const value = useMemo(
    () => ({ ...catalog, busy, saved, settings, toggleSaved, add, refresh }),
    [catalog, busy, saved, settings, toggleSaved, add, refresh],
  );
  return (
    <context.Provider value={value}>
      {children}
      {toast && !admin && path !== "/cart" && (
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
