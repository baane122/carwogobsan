"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { FormEvent, ReactNode, useEffect, useState } from "react";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Boxes,
  ChevronRight,
  Eye,
  EyeOff,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  Menu,
  PanelsTopLeft,
  Settings2,
  ShoppingBag,
  Truck,
  X,
} from "lucide-react";
import { message, request } from "./console";

const links = [
  { label: "Overview", path: "/admin", icon: LayoutDashboard },
  { label: "Orders", path: "/admin/orders", icon: ShoppingBag },
  { label: "Catalog", path: "/admin/products", icon: Boxes },
  { label: "Delivery", path: "/admin/delivery", icon: Truck },
  { label: "Storefront", path: "/admin/content", icon: PanelsTopLeft },
  { label: "Settings", path: "/admin/settings", icon: Settings2 },
  { label: "System health", path: "/admin/health", icon: Activity },
];
type User = { email: string; id: string };
const logo = (
  <Image
    src="/images/shop/logo.webp"
    priority
    width={104}
    height={95}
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
  }, [path]);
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
      setShow(false);
    } catch (err) {
      setError(message(err));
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
  if (user === undefined)
    return (
      <div className="cg-admin a-start" role="status">
        <LoaderCircle className="a-spin" /> Opening workspace…
      </div>
    );
  if (!user)
    return (
      <div className="cg-admin a-login">
        <div className="a-login-art" aria-hidden="true" />
        <form onSubmit={login}>
          <Link href="/">{logo}</Link>
          <h1>Mission Control</h1>
          <p>Sign in to manage Carwo Gobsan.</p>
          <label>
            Email address
            <input
              name="email"
              type="email"
              autoComplete="username"
              placeholder="name@example.com"
              required
            />
          </label>
          <label>
            Password
            <div className="a-password">
              <input
                name="password"
                type={show ? "text" : "password"}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="a-icon"
                onClick={() => setShow(!show)}
                aria-label={show ? "Hide password" : "Show password"}
              >
                {show ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </label>
          {error && (
            <div className="a-alert" role="alert">
              {error}
            </div>
          )}
          <button disabled={busy} className="a-btn primary">
            {busy ? "Signing in…" : "Sign in"}
            <ArrowRight size={17} />
          </button>
          <Link className="a-shophref" href="/">
            Back to store <ArrowUpRight size={16} />
          </Link>
        </form>
      </div>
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
          {links.map(({ label, path: href, icon: Icon }, index) => (
            <div key={href}>
              {index === 0 && <small>Operations</small>}
              {index === 4 && <small>Store</small>}
              <Link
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
          <strong>{user.email}</strong>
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
          <strong>Mission Control</strong>
          <ChevronRight size={15} />
          <span>{links.find((l) => l.path === path)?.label}</span>
          <Link href="/" className="a-btn a-right">
            View store <ArrowUpRight size={16} />
          </Link>
        </div>
        <div className="a-work" key={path}>
          {error && (
            <div className="a-alert" role="alert">
              {error}
            </div>
          )}
          {children}
        </div>
      </div>
    </div>
  );
}
