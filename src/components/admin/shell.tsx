"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { FormEvent, ReactNode, useEffect, useState, useRef } from "react";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Boxes,
  ChartNoAxesCombined,
  Images,
  FileSpreadsheet,
  MessageCircle,
  Search,
  Plus,
  Store,
  ChevronRight,
  Eye,
  EyeOff,
  LayoutDashboard,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  Mail,
  Menu,
  PanelsTopLeft,
  Settings2,
  ShoppingBag,
  Truck,
  X,
} from "lucide-react";
import { message, request, RequestError } from "./console";

const links = [
  {
    label: "Overview",
    path: "/admin",
    icon: LayoutDashboard,
    group: "Workspace",
  },
  { label: "Analytics", path: "/admin/analytics", icon: ChartNoAxesCombined },
  { label: "Orders", path: "/admin/orders", icon: ShoppingBag },
  { label: "Delivery", path: "/admin/delivery", icon: Truck },
  { label: "Products", path: "/admin/products", icon: Boxes, group: "Catalog" },
  { label: "Bulk import", path: "/admin/import", icon: FileSpreadsheet },
  { label: "Media library", path: "/admin/media", icon: Images },
  {
    label: "Home & banners",
    path: "/admin/content",
    icon: PanelsTopLeft,
    group: "Storefront",
  },
  { label: "WhatsApp drafts", path: "/admin/whatsapp", icon: MessageCircle },
  {
    label: "Settings",
    path: "/admin/settings",
    icon: Settings2,
    group: "System",
  },
  { label: "System health", path: "/admin/health", icon: Activity },
];

function QuickAccess() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, search] = useState("");
  const items = [
    { label: "Add a product", path: "/admin/products?new=1", icon: Plus },
    ...links,
    { label: "View store", path: "/", icon: Store },
  ].filter((link) =>
    (link.label + " " + link.path)
      .toLowerCase()
      .includes(query.toLowerCase().trim()),
  );
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (!document.querySelector("dialog[open]"))
          dialog.current?.showModal();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  return (
    <>
      <button
        className="a-jump a-right"
        onClick={() => dialog.current?.showModal()}
        aria-label="Quick access"
      >
        <Search size={17} />
        <span>Quick access</span>
        <kbd>⌘ K</kbd>
      </button>
      <dialog
        className="a-finder"
        ref={dialog}
        aria-label="Quick access"
        onClose={() => search("")}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <div>
          <div className="a-flex">
            <Search size={19} />
            <input
              type="search"
              value={query}
              onChange={(e) => search(e.target.value)}
              aria-label="Find a page"
              placeholder="Find a page or action"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  dialog.current?.querySelector("a")?.click();
                }
              }}
            />
            <button
              type="button"
              className="a-icon"
              aria-label="Close quick access"
              onClick={() => dialog.current?.close()}
            >
              <X size={18} />
            </button>
          </div>
          <div className="a-matches">
            {items.map((item) => (
              <Link
                prefetch={false}
                key={item.path}
                href={item.path}
                onClick={(e) => {
                  dialog.current?.close();
                  if (
                    item.path.includes("?new") &&
                    location.pathname === "/admin/products"
                  ) {
                    e.preventDefault();
                    window.dispatchEvent(new Event("cg:new-product"));
                  }
                }}
              >
                <item.icon size={18} />
                {item.label}
                <ChevronRight size={14} className="a-right" />
              </Link>
            ))}
            {!items.length && <p className="a-empty">No matching tools</p>}
          </div>
        </div>
      </dialog>
    </>
  );
}
type User = { email: string; id: string };
const logo = (
  <Image
    src="/images/shop/wordmark.webp"
    unoptimized
    priority
    width={166}
    height={41}
    alt="Carwo Gobsan"
  />
);
export function ConsoleShell({ children }: { children: ReactNode }) {
  const path = usePathname().replace(/\/$/, "");
  const [user, setUser] = useState<User | null>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let active = true;
    const expire = () => {
      setOpen(false);
      setShow(false);
      setUser(null);
      setError("Your session ended. Please sign in again.");
    };
    request<{ user: User }>("admin/session")
      .then((r) => {
        if (active) setUser(r.user || null);
      })
      .catch(() => {
        if (active) setUser(null);
      });
    window.addEventListener("cg:signout", expire);
    return () => {
      active = false;
      window.removeEventListener("cg:signout", expire);
    };
  }, []);
  useEffect(() => {
    setOpen(false);
    if (!user) return;
    const strip = document.querySelector<HTMLElement>(".a-strip");
    const current = strip?.querySelector<HTMLElement>('[aria-current="page"]');
    if (strip && current)
      strip.scrollLeft =
        current.offsetLeft - (strip.clientWidth - current.clientWidth) / 2;
  }, [path, user]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setShow(false);
    if (user === undefined || busy) return;
    setError("");
    setBusy(true);
    const form = new FormData(event.currentTarget);
    try {
      const result = await request<{ user: User }>(
        "admin/session",
        "POST",
        Object.fromEntries(form),
      );
      setUser(result.user);
    } catch (err) {
      setError(
        err instanceof RequestError &&
          err.status === 403 &&
          err.message === "Store administrator access is required."
          ? "This account needs admin access. If it was recreated, ask the owner to grant access to the new account."
          : err instanceof RequestError
            ? err.message
            : "Couldn’t reach the store. Check your connection and try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function logout() {
    setError("");
    setBusy(true);
    try {
      await request("admin/session", "DELETE");
      setOpen(false);
      setUser(null);
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }
  if (!user)
    return (
      <main className="cg-admin a-login">
        <div className="a-login-art" aria-hidden="true" />
        <form method="post" onSubmit={login} onInvalid={() => setShow(false)}>
          <Link className="a-brand" href="/" prefetch={false}>
            {logo}
          </Link>
          <header>
            <span className="a-eyebrow">Staff sign-in</span>
            <h1>Mission Control</h1>
            <p>Manage orders, products and deliveries.</p>
          </header>
          <div>
            <label htmlFor="admin-email">Email address</label>
            <div className="a-field">
              <Mail size={19} aria-hidden="true" />
              <input
                id="admin-email"
                name="email"
                type="email"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="name@example.com"
                required
              />
            </div>
          </div>
          <div>
            <label htmlFor="admin-password">Password</label>
            <div className="a-field">
              <LockKeyhole size={19} aria-hidden="true" />
              <input
                id="admin-password"
                name="password"
                type={show ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter your password"
                spellCheck={false}
                autoCapitalize="none"
                required
              />
              <button
                type="button"
                disabled={busy}
                className="a-icon"
                onClick={() => setShow(!show)}
                aria-label={show ? "Hide password" : "Show password"}
              >
                {show ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>
          </div>
          {error && (
            <div className="a-alert" role="alert">
              {error}
            </div>
          )}
          <button
            type="submit"
            disabled={busy || user === undefined}
            className="a-btn primary"
          >
            {user === undefined
              ? "Checking session…"
              : busy
                ? "Signing in…"
                : "Sign in"}
            {busy || user === undefined ? (
              <LoaderCircle className="a-spin" size={18} />
            ) : (
              <ArrowRight size={18} />
            )}
          </button>
          <Link className="a-shophref" href="/" prefetch={false}>
            <ArrowLeft size={16} /> Back to store
          </Link>
        </form>
      </main>
    );
  return (
    <div className="cg-admin">
      {open && (
        <button
          className="a-shade"
          aria-label="Close navigation"
          onClick={() => setOpen(false)}
        />
      )}
      <aside className={"a-nav" + (open ? " open" : "")}>
        <div className="a-flex">
          <Link href="/admin" onClick={() => setOpen(false)}>
            {logo}
          </Link>
          <button
            className="a-icon a-mobile a-right"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
          >
            <X size={20} />
          </button>
        </div>
        <nav aria-label="Administration">
          {links.map(({ label, path: href, icon: Icon, group }) => (
            <div key={href}>
              {group && <small>{group}</small>}
              <Link
                prefetch={false}
                href={href}
                onClick={() => setOpen(false)}
                aria-current={href === path ? "page" : undefined}
              >
                <Icon size={18} />
                {label}
              </Link>
            </div>
          ))}
        </nav>
        <div className="a-account">
          <div className="a-flex">
            <b aria-hidden="true">{user.email.slice(0, 1).toUpperCase()}</b>
            <div className="a-grow">
              <strong>{user.email}</strong>
              <small>Administrator</small>
            </div>
          </div>
          <button onClick={logout} disabled={busy}>
            <LogOut size={17} />
            Sign out
          </button>
        </div>
      </aside>
      <div className="a-main">
        <div className="a-top">
          <button
            className="a-icon a-mobile"
            aria-label="Open menu"
            aria-expanded={open}
            onClick={() => setOpen(true)}
          >
            <Menu size={21} />
          </button>
          <Link
            href="/admin"
            className="a-mobile"
            aria-label="Mission Control overview"
          >
            {logo}
          </Link>
          <strong>
            <LayoutDashboard size={17} />
            Mission Control
          </strong>
          <ChevronRight size={15} />
          <span>{links.find((l) => l.path === path)?.label}</span>
          <QuickAccess />
          <Link href="/" className="a-btn">
            View store <ArrowUpRight size={16} />
          </Link>
        </div>
        <nav aria-label="Workspace shortcuts" className="a-strip">
          {links.map(({ path: href, label, icon: Icon }) => (
            <Link
              prefetch={false}
              key={href}
              aria-current={href === path ? "page" : undefined}
              href={href}
            >
              <Icon size={15} />
              {label}
            </Link>
          ))}
        </nav>
        <main className="a-work" key={path}>
          {error && (
            <div className="a-alert" role="alert">
              {error}
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
