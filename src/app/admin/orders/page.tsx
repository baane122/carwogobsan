"use client";

import { Dispatch } from "@/components/admin/dispatch";
import { useState } from "react";
import {
  ChevronRight,
  RefreshCw,
  Truck,
  Wallet,
  ReceiptText,
  PackageOpen,
  Store,
  Phone,
  MapPin,
  SlidersHorizontal,
  Copy,
  X,
} from "lucide-react";
import { Queues, Csv } from "./operations";
import s from "./operations.module.css";
import {
  Badge,
  Editor,
  Finder,
  Header,
  LoadState,
  Order,
  Pager,
  fmtDate,
  request,
  usd,
  useResource,
} from "@/components/admin/console";

const states = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"];
const payments = ["pending", "review", "paid", "failed", "refunded"];
export default function Orders() {
  const resource = useResource<{ orders: Order[] }>("orders");
  const params = new URLSearchParams(typeof window === "undefined" ? "" : window.location.search);
  const [q, setQ] = useState(params.get("id") || "");
  const [status, setStatus] = useState(params.get("status") || "");
  const [payment, setPayment] = useState(params.get("payment") || "");
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<Order>();
  const [mode, setMode] = useState("");
  const [method, setMethod] = useState("");
  const [sort, setSort] = useState("new");
  const [extra, setExtra] = useState(false);
  const [notice, setNotice] = useState("");
  const orders = resource.data?.orders || [];
  const needsQuote = (o: Order) => o.delivery_fee === null && o.status === "pending";
  const rows = orders.filter(
    (o) =>
      (!status || (status === "quote" ? needsQuote(o) : status === o.status)) &&
      (!payment || payment === o.payment_status) &&
      (!mode || mode === o.delivery_option) &&
      (!method || method === o.payment_method) &&
      [
        o.id,
        o.customer_name,
        o.customer_phone,
        o.city,
        o.district,
        o.payment_reference,
        ...o.items.map((i) => i.product_name),
      ]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().replace(/^#/, "").toLowerCase()),
  );
  if (sort === "old") rows.reverse();
  if (sort === "value") rows.sort((a, b) => (b.total ?? -1) - (a.total ?? -1));
  const narrowed = !!(status || payment || mode || method || q);
  function apply(status = "", payment = "") {
    setQ("");
    setPayment(payment);
    setStatus(status);
    setMethod("");
    setMode("");
    setPage(0);
  }
  const advanced = Number(!!method) + Number(!!mode) + Number(sort !== "new");
  const csv = () => [
    [
      "Order ID",
      "Created UTC",
      "Status",
      "Method",
      "Payment status",
      "Fulfillment",
      "City",
      "District",
      "Units",
      "Items USD",
      "Delivery USD",
      "Total USD",
    ],
    ...rows.map((o) => [
      o.id,
      o.created_at,
      o.status,
      o.payment_method,
      o.payment_status,
      o.delivery_option,
      o.city,
      o.district,
      o.items.reduce((n, i) => n + i.quantity, 0),
      o.subtotal,
      o.delivery_fee,
      o.total,
    ]),
  ];
  const limit = 20,
    current = Math.max(0, Math.min(page, Math.ceil(rows.length / limit) - 1));
  return (
    <>
      <Header title="Orders" sub="Review payments, quote delivery and assign riders.">
        <div className={s.actions}>
          <button
            className="a-btn"
            onClick={() => {
              setNotice("");
              void resource.reload();
            }}
            disabled={resource.busy}
          >
            <RefreshCw size={16} /> Refresh
          </button>
          <Csv name="orders" disabled={!rows.length || resource.busy} rows={csv} />
        </div>
      </Header>
      {notice && (
        <div className="a-notice" role="status">
          {notice}
        </div>
      )}
      {(!resource.data || resource.error) && <LoadState resource={resource} />}
      {resource.data && (
        <>
          <Queues
            label="Order queues"
            choices={[
              {
                label: "All orders",
                count: orders.length,
                icon: PackageOpen,
                active: !narrowed,
                choose: () => apply(),
              },
              {
                label: "Need quote",
                count: orders.filter(needsQuote).length,
                icon: ReceiptText,
                active: status === "quote",
                choose: () => apply("quote"),
              },
              {
                label: "Review payment",
                count: orders.filter((o) => o.payment_status === "review").length,
                icon: Wallet,
                active: payment === "review" && !status,
                choose: () => apply("", "review"),
              },
              {
                label: "In transit",
                count: orders.filter((o) => o.status === "shipped").length,
                icon: Truck,
                active: status === "shipped",
                choose: () => apply("shipped"),
              },
            ]}
          />
          <div className="a-panel" aria-busy={resource.busy}>
            <div className={"a-tools " + s.tools}>
              <Finder
                value={q}
                onChange={(v) => {
                  setQ(v);
                  setPage(0);
                }}
                hint="Search orders, items, area…"
              />
              <select
                aria-label="Order status"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(0);
                }}
              >
                <option value="">All orders</option>
                <option value="quote">Needs quote</option>
                {states.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <select
                aria-label="Payment status"
                value={payment}
                onChange={(e) => {
                  setPayment(e.target.value);
                  setPage(0);
                }}
              >
                <option value="">All payments</option>
                {payments.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <button
                type="button"
                aria-expanded={extra}
                className="a-btn"
                onClick={() => setExtra(!extra)}
              >
                <SlidersHorizontal size={16} /> Filters{advanced > 0 ? " · " + advanced : ""}
              </button>
            </div>
            {extra && (
              <div className={"a-tools " + s.extra}>
                <label>
                  Fulfillment
                  <select
                    aria-label="Fulfillment"
                    value={mode}
                    onChange={(e) => {
                      setMode(e.target.value);
                      setPage(0);
                    }}
                  >
                    <option value="">All types</option>
                    <option value="pickup">Pickup</option>
                    <option value="delivery">Delivery</option>
                  </select>
                </label>
                <label>
                  Method
                  <select
                    aria-label="Method"
                    value={method}
                    onChange={(e) => {
                      setMethod(e.target.value);
                      setPage(0);
                    }}
                  >
                    <option value="">All methods</option>
                    <option value="cash">Cash</option>
                    <option value="zaad">ZAAD</option>
                    <option value="edahab">eDahab</option>
                    <option value="stripe">Card</option>
                  </select>
                </label>
                <label>
                  Sort by
                  <select
                    aria-label="Sort by"
                    value={sort}
                    onChange={(e) => {
                      setSort(e.target.value);
                      setPage(0);
                    }}
                  >
                    <option value="new">Newest first</option>
                    <option value="old">Oldest first</option>
                    <option value="value">Highest total first</option>
                  </select>
                </label>
              </div>
            )}
            <div className={s.result} aria-live="polite">
              <strong>
                {rows.length} {rows.length === 1 ? "order" : "orders"}
              </strong>
              {rows.length > 0 && (
                <span>
                  · {rows.reduce((n, o) => n + o.items.reduce((t, i) => t + i.quantity, 0), 0)} units
                </span>
              )}
              {(narrowed || advanced > 0) && (
                <button
                  type="button"
                  className={s.actions}
                  onClick={() => {
                    apply();
                    setSort("new");
                  }}
                >
                  <X size={14} /> Reset
                </button>
              )}
            </div>
            {rows.slice(current * limit, (current + 1) * limit).map((o) => (
              <button key={o.id} className="a-row" onClick={() => setSelected(o)}>
                <span className={s.type} data-ship={o.status === "shipped"}>
                  {o.delivery_option === "pickup" ? <Store size={19} /> : <Truck size={19} />}
                </span>
                <span className="a-grow">
                  <strong>{o.customer_name}</strong>
                  <small>
                    #{o.id.slice(0, 8)} · {fmtDate(o.created_at)}
                  </small>
                  <small>
                    {o.delivery_option === "pickup"
                      ? "Store pickup"
                      : [o.city, o.district].filter(Boolean).join(" · ") || "Delivery"}
                  </small>
                  <span className="a-small-only">
                    <small>
                      {o.payment_method.toUpperCase()} · {o.payment_status}
                    </small>
                  </span>
                </span>
                <span className="a-wide">
                  <span className={s.summary}>
                    <small>{o.payment_method.toUpperCase()}</small>
                    <Badge status={o.payment_status} />
                  </span>
                </span>
                <span className="a-cost">
                  <strong>{usd(o.total ?? o.subtotal)}</strong>
                  <small>
                    {needsQuote(o)
                      ? "+ delivery quote"
                      : o.status === "delivered" && o.delivery_option === "pickup"
                        ? "Collected"
                        : o.status}
                  </small>
                </span>
                <ChevronRight size={16} />
              </button>
            ))}
            <Pager count={rows.length} page={current} setPage={setPage} limit={limit} />
          </div>
        </>
      )}
      {selected && (
        <OrderDetails
          order={selected}
          close={() => setSelected(undefined)}
          reload={async () => {
            setNotice("Order #" + selected.id.slice(0, 8) + " updated.");
            await resource.reload();
          }}
        />
      )}
    </>
  );
}

function OrderDetails({
  order: o,
  close,
  reload,
}: {
  order: Order;
  close: () => void;
  reload: () => Promise<void>;
}) {
  const [status, setStatus] = useState(o.status);
  const [payment, setPayment] = useState(o.payment_status);
  const final = ["delivered", "cancelled"].includes(o.status);
  const [fee, setFee] = useState(String(o.delivery_fee ?? ""));
  const save = async () => {
    if (
      status !== o.status &&
      status === "delivered" &&
      o.payment_method !== "cash" &&
      payment !== "paid"
    )
      throw new Error("Confirm the payment before completing delivery.");

    await request("orders", "PATCH", {
      id: o.id,
      ...(o.status !== status ? { status } : {}),
      ...(payment !== o.payment_status ? { payment_status: payment } : {}),
      ...(o.delivery_fee === null && fee ? { delivery_fee: Number(fee) } : {}),
    });
    await reload();
  };
  const changed =
    status !== o.status || payment !== o.payment_status || (o.delivery_fee === null && !!fee);
  return (
    <Editor
      title={"Order #" + o.id.slice(0, 8)}
      close={close}
      onSave={changed ? save : async () => {}}
      submit={changed ? "Update order" : "Close"}
    >
      <div className={s.customer}>
        <strong>{o.customer_name}</strong>
        <a href={"tel:" + o.customer_phone}>
          <Phone size={15} />
          {o.customer_phone}
        </a>
        <p>
          <MapPin size={15} />
          {o.delivery_option === "pickup"
            ? "Store pickup"
            : [o.address, o.district, o.city].filter(Boolean).join(", ")}
        </p>
        {o.notes && <blockquote>{o.notes}</blockquote>}
        <small>
          {fmtDate(o.created_at)} EAT · {o.id}
        </small>
      </div>
      {!final && o.delivery_option === "delivery" && <Dispatch order={o} />}
      <div>
        {o.items.map((i) => (
          <div key={i.product_id} className="a-line">
            <span>
              {i.quantity} × {i.product_name}
            </span>
            <strong>{usd(i.quantity * i.price)}</strong>
          </div>
        ))}
      </div>
      {o.delivery_fee === null && !final ? (
        <label>
          Delivery quote (USD)
          <input
            type="number"
            min={0}
            step="0.01"
            max="100000"
            value={fee}
            onChange={(e) => setFee(e.target.value)}
            required={status !== "cancelled" && (status !== "pending" || payment === "paid")}
          />
        </label>
      ) : (
        <div className="a-flex">
          Delivery
          <strong className="a-right">
            {o.delivery_fee === null ? "Unquoted" : usd(o.delivery_fee)}
          </strong>
        </div>
      )}
      <div className="a-flex">
        {fee === "" ? "Subtotal" : "Total"}
        <strong className="a-right">{usd(Number(o.subtotal) + Number(fee))}</strong>
      </div>
      {!final &&
        o.delivery_option === "delivery" &&
        o.status === "pending" &&
        fee !== "" &&
        Number(fee) >= 0 &&
        Number(fee) <= 100000 && <QuoteDraft key={fee} order={o} fee={Number(fee)} />}
      <div>
        <strong>{o.payment_method.toUpperCase()}</strong>
        <p>{o.payment_reference || "No payment reference"}</p>
      </div>
      <label>
        Payment
        <select
          disabled={o.payment_method === "stripe"}
          value={payment}
          onChange={(e) => setPayment(e.target.value)}
        >
          {payments.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      {payment !== o.payment_status && (
        <label className="a-check">
          <input required type="checkbox" key={payment} />I verified the payment against the merchant or
          cash receipt.
        </label>
      )}
      <label>
        Order status
        <select value={status} disabled={final} onChange={(e) => setStatus(e.target.value)}>
          {states
            .filter((s) => s !== "shipped" || o.delivery_option !== "pickup" || o.status === "shipped")
            .map((s) => (
              <option key={s} value={s}>
                {s === "delivered" && o.delivery_option === "pickup" ? "Collected" : s}
              </option>
            ))}
        </select>
      </label>
      {!final && status === "cancelled" && (
        <label className="a-check">
          <input required type="checkbox" />
          Cancel this order and return items to stock. Refunds must be handled separately.
        </label>
      )}
    </Editor>
  );
}

function QuoteDraft({ order: o, fee }: { order: Order; fee: number }) {
  const [so, setSo] = useState(true);
  const [result, setResult] = useState("");
  const lines = [
    "*Carwo Gobsan*  ·  #" + o.id.slice(0, 8),
    "📍 " + [o.city, o.district].filter(Boolean).join(" · "),
    "",
    (so ? "Alaabta" : "Items") + "  ·  " + usd(o.subtotal),
    (so ? "Gaadhsiinta" : "Delivery") + "  ·  " + usd(fee),
    "*" + (so ? "Wadarta" : "Total") + "  ·  " + usd(Number(o.subtotal) + fee) + "*",
    "",
    so
      ? "Fadlan xaqiiji qiimaha si aan dalabkaaga u diyaarino."
      : "Please confirm this quote so we can prepare your order.",
  ];
  const draft = lines.join("\n");
  return (
    <details className={s.reply}>
      <summary className="cursor-pointer font-semibold">WhatsApp quote reply</summary>
      <div className={s.actions}>
        {[true, false].map((lang) => (
          <button
            key={String(lang)}
            type="button"
            className="a-btn"
            aria-pressed={lang === so}
            onClick={() => {
              setSo(lang);
              setResult("");
            }}
          >
            {lang ? "Somali" : "English"}
          </button>
        ))}
      </div>
      <pre>{draft}</pre>
      <button
        className="a-btn"
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(draft);
            setResult("Copied to clipboard.");
          } catch {
            setResult("Select the message and copy it manually.");
          }
        }}
      >
        <Copy size={15} />
        Copy draft
      </button>
      <small role="status">{result || "Confirm the fee with the customer before saving it."}</small>
    </details>
  );
}
