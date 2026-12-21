"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Boxes,
  ChevronRight,
  RefreshCw,
  Truck,
  Wallet,
} from "lucide-react";
import {
  Badge,
  Catalog,
  Header,
  LoadState,
  Order,
  fmtDate,
  usd,
  useResource,
} from "@/components/admin/console";

const day = (time: number) =>
  new Date(time + 3 * 3600000).toISOString().slice(0, 10);
export default function Overview() {
  const orders = useResource<{ orders: Order[] }>("orders");
  const catalog = useResource<Catalog>("products?admin=1");
  const [days, setDays] = useState(7);
  const all = orders.data?.orders || [];
  const timeline = Array.from({ length: days }, (_, i) =>
    day(Date.now() - (days - i - 1) * 86400000),
  );
  const recent = all.filter((o) =>
    timeline.includes(day(Date.parse(o.created_at))),
  );
  const paid = recent.filter(
    (o) => o.payment_status === "paid" && o.status !== "cancelled",
  );
  const amounts = timeline.map((dt) =>
    paid
      .filter((o) => day(Date.parse(o.created_at)) === dt)
      .reduce((a, b) => a + Number(b.total), 0),
  );
  const max = Math.max(...amounts, 1);
  const products = catalog.data?.products || [];
  const low = products
    .filter((p) => p.active && p.stock <= 5)
    .sort((a, b) => a.stock - b.stock);
  const open = all.filter(
    (o) => !["cancelled", "delivered"].includes(o.status),
  );
  return (
    <>
      <Header title="Store overview" sub="Carwo Gobsan · Hargeisa, Somaliland">
        <button
          className="a-btn"
          onClick={() => {
            orders.reload();
            catalog.reload();
          }}
          disabled={orders.busy || catalog.busy}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </Header>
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
              <h1>{usd(amounts.reduce((a, b) => a + b, 0))}</h1>
              <p>
                {paid.length} paid of {recent.length} orders placed
              </p>
              {paid.length ? (
                <div className="a-chart">
                  {amounts.map((amount, i) => (
                    <div
                      key={timeline[i]}
                      tabIndex={0}
                      aria-label={timeline[i] + " " + usd(amount)}
                      title={timeline[i] + " · " + usd(amount)}
                    >
                      <div
                        style={{
                          height: Math.max(1, (amount / max) * 100) + "%",
                        }}
                      />
                      {(days === 7 || i % 7 === 0) && (
                        <small>{timeline[i].slice(-2)}</small>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="a-empty">No paid orders in this period.</div>
              )}
              <small>
                By order date, including delivery · East Africa Time
              </small>
            </section>
            <section className="a-panel a-pad">
              <h2>Needs attention</h2>
              <p>Across all dates</p>
              {[
                {
                  icon: Truck,
                  n: open.filter((o) => o.delivery_fee === null).length,
                  label: "Delivery quotes",
                  filter: "status=quote",
                },
                {
                  icon: Wallet,
                  n: open.filter((o) => o.payment_status === "review").length,
                  label: "Payment reviews",
                  filter: "payment=review",
                },
                {
                  icon: Boxes,
                  n: open.filter((o) => o.status === "pending").length,
                  label: "Pending orders",
                  filter: "status=pending",
                },
              ].map(({ icon: Icon, n, label, filter }) => (
                <Link
                  key={label}
                  href={"/admin/orders?" + filter}
                  className="a-action"
                >
                  <Icon size={17} />
                  {label}
                  <strong className="a-right">{n}</strong>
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
              <Link
                className="a-row"
                key={o.id}
                href={"/admin/orders?id=" + encodeURIComponent(o.id)}
              >
                <span className="a-grow">
                  <strong>{o.customer_name}</strong>
                  <small>{fmtDate(o.created_at)}</small>
                </span>
                <Badge status={o.status} />
                <strong>{o.total === null ? "Quote" : usd(o.total)}</strong>
              </Link>
            ))}
            {!all.length && (
              <div className="a-empty">
                Orders will appear here after checkout.
              </div>
            )}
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
            <Link
              className="a-row"
              key={p.id}
              href={"/admin/products?id=" + encodeURIComponent(p.id)}
            >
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
          {!low.length && (
            <div className="a-empty">No products below the threshold.</div>
          )}
        </section>
      )}
    </>
  );
}
