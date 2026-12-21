"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Plus,
  ChartNoAxesCombined,
  FileSpreadsheet,
  PanelsTopLeft,
  MessageCircle,
  ShoppingBag,
  ChevronRight,
  RefreshCw,
  Truck,
  Wallet,
} from "lucide-react";
import { Badge, Catalog, LoadState, Order, fmtDate, usd, useResource } from "@/components/admin/console";

import { localDate as day, paidSale } from "./analytics/report";
import s from "./analytics/analytics.module.css";

const shortcuts = [
  {
    label: "Analytics",
    detail: "Sales and trends",
    path: "/admin/analytics",
    icon: ChartNoAxesCombined,
  },
  { label: "Bulk import", detail: "Add products", path: "/admin/import", icon: FileSpreadsheet },
  { label: "Homepage", detail: "Edit banners", path: "/admin/content", icon: PanelsTopLeft },
  { label: "WhatsApp", detail: "Message templates", path: "/admin/whatsapp", icon: MessageCircle },
];
export default function Overview() {
  const orders = useResource<{ orders: Order[] }>("orders");
  const catalog = useResource<Catalog>("products?admin=1");
  const [days, setDays] = useState(7);
  const all = orders.data?.orders || [];
  // Bucket each order once in East Africa Time, even on the 30-day view.
  const now = Date.now();
  const sales = new Map(
    Array.from({ length: days }, (_, i) => [day(now - (days - i - 1) * 86400000), 0] as [string, number]),
  );
  let recent = 0,
    paid = 0,
    pending = 0,
    quotes = 0,
    reviews = 0;
  for (const order of all) {
    if (order.status === "pending") {
      pending++;
      if (order.delivery_fee === null) quotes++;
    }
    if (order.payment_status === "review") reviews++;
    const dt = day(Date.parse(order.created_at));
    const amount = sales.get(dt);
    if (amount === undefined) continue;
    recent++;
    if (paidSale(order)) {
      paid++;
      sales.set(dt, amount + Math.round(Number(order.total) * 100));
    }
  }
  const timeline = Array.from(sales.keys());
  const amounts = Array.from(sales.values());
  const max = Math.max(...amounts, 1);
  const products = catalog.data?.products || [];
  const low = products.filter((p) => p.active && p.stock <= 5).sort((a, b) => a.stock - b.stock);
  return (
    <>
      <section className={s.masthead}>
        <div>
          <span>
            Hargeisa ·{" "}
            {new Intl.DateTimeFormat("en-GB", {
              day: "numeric",
              month: "short",
              weekday: "short",
              timeZone: "Africa/Mogadishu",
            }).format(now)}
          </span>
          <h1>Store overview</h1>
          <div>
            <Link className="a-btn" href="/admin/products?new=1">
              <Plus size={16} /> Add product
            </Link>
            <button
              className="a-icon"
              title="Refresh"
              aria-label="Refresh"
              onClick={() => {
                orders.reload();
                catalog.reload();
              }}
              disabled={orders.busy || catalog.busy}
            >
              <RefreshCw className={orders.busy || catalog.busy ? "a-spin" : ""} size={17} />
            </button>
          </div>
        </div>
      </section>
      <nav className={s.shortcuts} aria-label="Quick actions">
        {shortcuts.map(({ label, detail, path, icon: Icon }) => (
          <Link key={path} href={path}>
            <i>
              <Icon size={18} />
            </i>
            <span>
              {label}
              <small>{detail}</small>
            </span>
          </Link>
        ))}
      </nav>
      <LoadState resource={orders} />
      {orders.data && (
        <>
          <div className="a-summary">
            <section className="a-panel a-pad">
              <div className="a-flex">
                <h2>Paid sales</h2>
                <select
                  className="a-right"
                  value={days}
                  onChange={(e) => setDays(Number(e.target.value))}
                  aria-label="Sales period"
                >
                  <option value={7}>Last 7 days</option>
                  <option value={30}>Last 30 days</option>
                </select>
              </div>
              <strong className="a-sales">{usd(amounts.reduce((a, b) => a + b, 0) / 100)}</strong>
              <p>
                {paid} paid out of {recent} {recent === 1 ? "order" : "orders"}
              </p>
              {paid ? (
                <div className="a-chart">
                  {amounts.map((amount, i) => (
                    <div
                      key={timeline[i]}
                      tabIndex={0}
                      role="img"
                      aria-label={timeline[i] + " · " + usd(amount / 100)}
                    >
                      <div
                        style={{
                          height: amount > 0 ? Math.max(1, (amount / max) * 100) + "%" : 0,
                        }}
                      />
                      {(days === 7 || i % 7 === 0) && <small>{timeline[i].slice(-2)}</small>}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="a-empty a-sales-empty">No paid orders in this period.</div>
              )}
              <small>By order date, including delivery · East Africa Time</small>
            </section>
            <section className="a-panel a-pad">
              <h2>Needs attention</h2>
              <p>Across all dates</p>
              {[
                {
                  icon: Truck,
                  n: quotes,
                  label: "Delivery quotes",
                  filter: "status=quote",
                },
                {
                  icon: Wallet,
                  n: reviews,
                  label: "Payment reviews",
                  filter: "payment=review",
                },
                {
                  icon: ShoppingBag,
                  n: pending,
                  label: "Pending orders",
                  filter: "status=pending",
                },
              ].map(({ icon: Icon, n, label, filter }) => (
                <Link key={label} href={"/admin/orders?" + filter} className="a-action">
                  <span className="a-action-icon">
                    <Icon size={18} />
                  </span>
                  {label}
                  <strong className={"a-right" + (n > 0 ? " a-warn" : "")}>{n}</strong>
                  <ChevronRight size={16} />
                </Link>
              ))}
            </section>
          </div>
          <section className="a-panel">
            <div className="a-tools">
              <h2>Latest orders</h2>
              <Link href="/admin/orders" className="a-btn a-right">
                All orders
                <ArrowUpRight size={16} />
              </Link>
            </div>
            {all.slice(0, 5).map((o) => (
              <Link className="a-row" key={o.id} href={"/admin/orders?id=" + encodeURIComponent(o.id)}>
                <span className="a-grow">
                  <strong>{o.customer_name}</strong>
                  <small>{fmtDate(o.created_at)}</small>
                </span>
                <Badge status={o.status} />
                <strong>{o.total === null ? "Quote" : usd(o.total)}</strong>
              </Link>
            ))}
            {!all.length && <div className="a-empty">Orders will appear here after checkout.</div>}
          </section>
        </>
      )}
      <LoadState resource={catalog} />
      {catalog.data && (
        <section className="a-panel">
          <div className="a-tools">
            <div>
              <h2>Low stock · {low.length}</h2>
              <small>Active products with 5 units or fewer</small>
            </div>
            <Link className="a-btn a-right" href="/admin/products?status=low">
              Catalog <ArrowUpRight size={16} />
            </Link>
          </div>
          {low.slice(0, 5).map((p) => (
            <Link className="a-row" key={p.id} href={"/admin/products?id=" + encodeURIComponent(p.id)}>
              <span
                className="a-thumb"
                style={{
                  backgroundImage: "url(" + JSON.stringify(p.image) + ")",
                }}
              />
              <strong className="a-grow">{p.name_en}</strong>
              <span className="a-warn">{p.stock} units</span>
            </Link>
          ))}
          {!low.length && <div className="a-empty">No products below the threshold.</div>}
        </section>
      )}
    </>
  );
}
