"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowUpRight, CalendarDays, Download, RefreshCw } from "lucide-react";
import {
  type Catalog,
  Header,
  LoadState,
  type Order,
  usd,
  useResource,
} from "@/components/admin/console";
import { localDate, makeReport, type Report, salesCSV, shift } from "./report";
import s from "./analytics.module.css";

const shortDay = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const dateLabel = (date: string) => shortDay.format(Date.parse(date));
const periodLabel = (date: string) => dateLabel(date) + " " + date.slice(0, 4);
const dollars = (cents: number) => usd(cents / 100);
const methods: Record<string, string> = {
  cash: "Cash",
  zaad: "ZAAD",
  edahab: "eDahab",
  stripe: "Card",
};
const colors = ["#b9271b", "#17806b", "#d89b31", "#66539c"];

function download(report: Report) {
  const url = URL.createObjectURL(new Blob([salesCSV(report)], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download =
    "gobsan-sales-" +
    report.current[0].date +
    "-to-" +
    report.current[report.current.length - 1].date +
    ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Comparison({ now, before }: { now: number; before: number }) {
  if (!before) return <small>{now ? "Up from zero" : "No change"}</small>;
  const delta = ((now - before) / before) * 100;
  if (!delta) return <small>No change</small>;
  return (
    <span className={s.delta} data-up={delta > 0}>
      {delta > 0 ? "+" : "−"}
      {Math.abs(delta) < 0.1 ? "<0.1" : Math.abs(delta).toFixed(1)}%
    </span>
  );
}
function Trend({ report }: { report: Report }) {
  const [metric, setMetric] = useState<"sales" | "orders">("sales");
  const [selected, select] = useState<number>();
  const { current, previous } = report;
  const index = Math.min(selected ?? current.length - 1, current.length - 1);
  const fmt = metric === "sales" ? dollars : String;
  const max = Math.max(...current.map((d) => d[metric]), ...previous.map((d) => d[metric]));
  const x = (i: number) => (current.length === 1 ? 500 : (i * 1000) / (current.length - 1));
  const y = (n: number) => 154 - (n / (max || 1)) * 146;
  const points = (days: Report["current"]) =>
    days.length === 1
      ? "0," + y(days[0][metric]) + " 1000," + y(days[0][metric])
      : days.map((d, i) => x(i) + "," + y(d[metric])).join(" ");
  const day = current[index],
    prior = previous[index];
  return (
    <section className="a-panel a-pad">
      <div className={s.heading}>
        <h2>Daily performance</h2>
        <div className={s.tabs}>
          <button aria-pressed={metric === "sales"} onClick={() => setMetric("sales")}>
            Paid sales
          </button>
          <button aria-pressed={metric === "orders"} onClick={() => setMetric("orders")}>
            Orders
          </button>
        </div>
      </div>
      <div className={s.legend}>
        <span>
          {dateLabel(day.date)} <b>{fmt(day[metric])}</b>
        </span>
        <span>
          {dateLabel(prior.date)} <b>{fmt(prior[metric])}</b>
        </span>
      </div>
      <div className={s.graph}>
        <div className={s.scale} aria-hidden="true">
          <span>{max ? fmt(max) : ""}</span>
          <span>0</span>
        </div>
        <svg aria-hidden="true" viewBox="0 0 1000 164" preserveAspectRatio="none">
          <defs>
            <linearGradient id="salesFill" x2="0" y2="1">
              <stop stopColor="#d32d21" stopOpacity=".18" />
              <stop offset="1" stopColor="#d32d21" stopOpacity=".01" />
            </linearGradient>
          </defs>
          {[8, 56, 105, 154].map((n) => (
            <path key={n} d={"M0 " + n + "H1000"} stroke="#e9e6e3" strokeDasharray="5 6" />
          ))}
          <polygon points={"0,154 " + points(current) + " 1000,154"} fill="url(#salesFill)" />
          <polyline
            vectorEffect="non-scaling-stroke"
            points={points(previous)}
            fill="none"
            stroke="#9497a1"
            strokeWidth="1.8"
            strokeDasharray="4 5"
          />
          <polyline
            vectorEffect="non-scaling-stroke"
            points={points(current)}
            fill="none"
            stroke="#c32c21"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path d={"M" + x(index) + " 0V154"} stroke="#bcafa4" vectorEffect="non-scaling-stroke" />
        </svg>
        <i style={{ left: x(index) / 10 + "%", top: y(day[metric]) / 1.64 + "%" }} />
        <input
          type="range"
          aria-label="Inspect day"
          min={0}
          max={current.length - 1}
          value={index}
          aria-valuetext={
            day.date +
            " · " +
            fmt(day[metric]) +
            " compared with " +
            prior.date +
            " · " +
            fmt(prior[metric])
          }
          onChange={(e) => select(Number(e.currentTarget.value))}
          onPointerMove={(e) => {
            if (e.pointerType === "mouse") {
              const bounds = e.currentTarget.getBoundingClientRect();
              select(
                Math.max(
                  0,
                  Math.round(((e.clientX - bounds.left) / bounds.width) * (current.length - 1)),
                ),
              );
            }
          }}
        />
      </div>
      <div className={s.axis}>
        {Array.from(new Set([0, Math.floor((current.length - 1) / 2), current.length - 1])).map((i) => (
          <span key={i}>{dateLabel(current[i].date)}</span>
        ))}
      </div>
      <p>
        {!report.now[metric]
          ? metric === "sales"
            ? "No paid sales in this period."
            : "No orders in this period."
          : "Select a day to compare it with the previous period."}
      </p>
    </section>
  );
}

function PaymentMix({ report }: { report: Report }) {
  let angle = 0;
  const mix = report.payments.map(([key, n], i) => {
    const from = angle;
    angle += (n / report.now.paid) * 360;
    return {
      label: methods[key] || key,
      n,
      color: colors[i % colors.length],
      segment: colors[i % colors.length] + " " + from + "deg " + angle + "deg",
    };
  });
  return (
    <section className="a-panel a-pad">
      <h2>Payment methods</h2>
      <div
        className={s.ring}
        style={{
          background: mix.length
            ? "conic-gradient(" + mix.map((m) => m.segment).join(",") + ")"
            : "var(--line)",
        }}
      >
        <div>
          <b>{report.now.paid}</b>
          <small>Paid orders</small>
        </div>
      </div>
      {mix.length ? (
        mix.map((m) => (
          <div key={m.label} className={s.key}>
            <i style={{ background: m.color }} />
            {m.label}
            <b>
              {m.n} · {Math.round((m.n / report.now.paid) * 100)}%
            </b>
          </div>
        ))
      ) : (
        <p>Payment shares appear after a paid order.</p>
      )}
    </section>
  );
}

function ReportBody({ report }: { report: Report }) {
  const { now, before, deliveries, pickups } = report;
  return (
    <>
      <div className={"a-panel " + s.stats}>
        {(
          [
            ["Paid sales", "sales", dollars],
            ["Orders", "orders", String],
            ["Avg. paid order", "average", dollars],
            ["Units sold", "units", String],
          ] as const
        ).map(([label, key, fmt]) => (
          <div key={key}>
            <span>{label}</span>
            <strong>{fmt(now[key])}</strong>
            {key === "average" && (!now.paid || !before.paid) ? (
              <small>{now.paid ? "No prior average" : "No paid orders"}</small>
            ) : (
              <Comparison now={now[key]} before={before[key]} />
            )}
          </div>
        ))}
      </div>
      <div className={s.split}>
        <Trend report={report} />
        <PaymentMix report={report} />
      </div>
      <div className={s.split}>
        <section className="a-panel a-pad">
          <h2>Top products</h2>
          <p>Ranked by paid units · {dollars(now.sales - now.fees)} in merchandise</p>
          {report.products.slice(0, 6).map((item) => (
            <div key={item.id} className={s.product}>
              <span
                className="a-thumb"
                style={{ backgroundImage: "url(" + JSON.stringify(item.image) + ")" }}
              />
              <div>
                <b>{item.name}</b>
                <small>
                  {item.units} {item.units === 1 ? "unit" : "units"}
                </small>
              </div>
              <strong>{dollars(item.sales)}</strong>
            </div>
          ))}
          {!report.products.length && <div className="a-empty">No paid products for these dates.</div>}
        </section>
        <section className="a-panel a-pad">
          <h2>Fulfillment</h2>
          <p>Excludes cancellations · {dollars(now.fees)} in paid delivery fees</p>
          <div className={s.fulfilled}>
            <span>
              Delivery <b>{deliveries}</b>
            </span>
            <span>
              Pickup <b>{pickups}</b>
            </span>
          </div>
          <div className={s.bar} data-present={deliveries + pickups > 0}>
            <i style={{ width: (deliveries / (deliveries + pickups || 1)) * 100 + "%" }} />
          </div>
          <h3 className={s.subtitle}>Top delivery cities</h3>
          {report.cities.slice(0, 5).map(([name, n]) => (
            <div key={name} className={s.city}>
              <span>{name}</span>
              <strong>{n}</strong>
              <div className={s.bar}>
                <i style={{ width: (n / deliveries) * 100 + "%" }} />
              </div>
            </div>
          ))}
          {!deliveries && <p>No deliveries yet.</p>}
        </section>
      </div>
      <p className={s.note}>
        Orders include {now.cancelled} cancelled and {now.refunded} refunded. Sales count paid,
        non-cancelled orders including delivery. All figures use the order creation date in Hargeisa.
      </p>
    </>
  );
}

export default function AnalyticsPage() {
  const orders = useResource<{ orders: Order[] }>("orders");
  const inventory = useResource<Catalog>("products?admin=1");
  const today = localDate(Date.now());
  const [days, setDays] = useState(30);
  const [custom, setCustom] = useState({ start: shift(today, -29), end: today });
  const { start, end } = days ? { start: shift(today, 1 - days), end: today } : custom;
  const data = orders.data;
  const valid = start >= "1900-01-01" && end <= today;
  const report = useMemo(
    () => (valid && data ? makeReport(data.orders, start, end) : null),
    [data, start, end, valid],
  );
  const products = inventory.data?.products.filter((p) => p.active) || [];
  const out = products.filter((p) => !p.stock).length,
    low = products.filter((p) => p.stock > 0 && p.stock <= 5).length;
  return (
    <>
      <Header title="Analytics" sub="Sales and inventory · Hargeisa time">
        <div className={s.actions}>
          <button
            className="a-btn"
            aria-label="Refresh report"
            disabled={orders.busy || inventory.busy}
            onClick={() => {
              void orders.reload();
              void inventory.reload();
            }}
          >
            <RefreshCw size={16} />
          </button>
          <button
            className="a-btn primary"
            disabled={!report || orders.busy || !!orders.error}
            onClick={() => report && download(report)}
          >
            <Download size={16} />
            Daily CSV
          </button>
        </div>
      </Header>
      <div className={s.range}>
        <div className={s.tabs}>
          {[7, 30, 90, 0].map((n) => (
            <button key={n} aria-pressed={days === n} onClick={() => setDays(n)}>
              {n ? n + " days" : "Custom"}
            </button>
          ))}
        </div>
        {!days && (
          <div className={s.dates}>
            <label>
              From
              <input
                type="date"
                value={start}
                min="1900-01-01"
                max={end || today}
                onChange={(e) => setCustom({ ...custom, start: e.target.value })}
              />
            </label>
            <label>
              Through
              <input
                type="date"
                value={end}
                min={start}
                max={today}
                onChange={(e) => setCustom({ ...custom, end: e.target.value })}
              />
            </label>
          </div>
        )}
        {report ? (
          <span className={s.period}>
            <CalendarDays size={15} />
            {periodLabel(start)} – {periodLabel(end)} vs. {periodLabel(report.previous[0].date)} –{" "}
            {periodLabel(report.previous[report.previous.length - 1].date)}
          </span>
        ) : (
          data && <span role="alert">Select 1 to 366 days ending today or earlier.</span>
        )}
      </div>
      <LoadState resource={orders} />
      {report && <ReportBody report={report} />}
      <LoadState resource={inventory} />
      {inventory.data && (
        <section className="a-panel a-pad">
          <div className={s.heading}>
            <div>
              <h2>Inventory now</h2>
              <p>
                {products.length} listed products · {out} sold out · {low} with 1–5 units left
              </p>
            </div>
            <Link href="/admin/products?status=low" className="a-btn">
              Review stock <ArrowUpRight size={16} />
            </Link>
          </div>
        </section>
      )}
    </>
  );
}
