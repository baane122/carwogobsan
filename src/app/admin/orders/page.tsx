"use client";

import { Dispatch } from "@/components/admin/dispatch";
import { useState } from "react";
import { ChevronRight, RefreshCw } from "lucide-react";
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

const states = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
];
const payments = ["pending", "review", "paid", "failed", "refunded"];
export default function Orders() {
  const resource = useResource<{ orders: Order[] }>("orders");
  const params = new URLSearchParams(
    typeof window === "undefined" ? "" : window.location.search,
  );
  const [q, setQ] = useState(params.get("id") || "");
  const [status, setStatus] = useState(params.get("status") || "");
  const [payment, setPayment] = useState(params.get("payment") || "");
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<Order>();
  const rows = (resource.data?.orders || []).filter(
    (o) =>
      (!status ||
        (status === "quote"
          ? o.delivery_fee === null && o.status === "pending"
          : o.status === status)) &&
      (!payment || o.payment_status === payment) &&
      [o.id, o.customer_name, o.customer_phone, o.city, o.payment_reference]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  const limit = 20,
    current = Math.max(0, Math.min(page, Math.ceil(rows.length / limit) - 1));
  return (
    <>
      <Header title="Orders" sub="Check payments and manage fulfillment.">
        <button
          className="a-btn"
          onClick={resource.reload}
          disabled={resource.busy}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </Header>
      <LoadState resource={resource} />
      {resource.data && (
        <div className="a-panel">
          <div className="a-tools">
            <Finder
              value={q}
              onChange={(v) => {
                setQ(v);
                setPage(0);
              }}
              hint="Customer, order or reference"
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
          </div>
          {rows.slice(current * limit, (current + 1) * limit).map((o) => (
            <button key={o.id} className="a-row" onClick={() => setSelected(o)}>
              <span className="a-grow">
                <strong>{o.customer_name}</strong>
                <small>
                  #{o.id.slice(0, 8)} · {fmtDate(o.created_at)}
                </small>
                <span className="a-small-only">
                  <small>
                    {o.payment_method.toUpperCase()} · {o.payment_status}
                  </small>
                </span>
              </span>
              <span className="a-wide">
                <Badge status={o.payment_status} />
              </span>
              <span className="a-cost">
                <strong>{usd(o.total ?? o.subtotal)}</strong>
                <small>
                  {o.delivery_fee === null && o.status === "pending"
                    ? "Quote needed"
                    : o.status}
                </small>
              </span>
              <ChevronRight size={16} />
            </button>
          ))}
          <Pager
            count={rows.length}
            page={current}
            setPage={setPage}
            limit={limit}
          />
        </div>
      )}
      {selected && (
        <OrderDetails
          order={selected}
          close={() => setSelected(undefined)}
          reload={resource.reload}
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
    status !== o.status ||
    payment !== o.payment_status ||
    (o.delivery_fee === null && !!fee);
  return (
    <Editor
      title={"Order #" + o.id.slice(0, 8)}
      close={close}
      onSave={changed ? save : async () => {}}
      submit={changed ? "Update order" : "Close"}
    >
      <div>
        <strong>{o.customer_name}</strong> ·{" "}
        <a href={"tel:" + o.customer_phone}>{o.customer_phone}</a>
        <p>
          {o.delivery_option === "pickup"
            ? "Store pickup"
            : [o.address, o.district, o.city].filter(Boolean).join(", ")}
        </p>
        {o.notes && <p>{o.notes}</p>}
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
            value={fee}
            onChange={(e) => setFee(e.target.value)}
            required={
              status !== "cancelled" &&
              (status !== "pending" || payment === "paid")
            }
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
        <strong className="a-right">
          {usd(Number(o.subtotal) + Number(fee))}
        </strong>
      </div>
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
          <input required type="checkbox" key={payment} />I verified the payment
          against the merchant or cash receipt.
        </label>
      )}
      <label>
        Order status
        <select
          value={status}
          disabled={final}
          onChange={(e) => setStatus(e.target.value)}
        >
          {states.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      {!final && status === "cancelled" && (
        <label className="a-check">
          <input required type="checkbox" />
          Cancel this order and return items to stock. Refunds must be handled
          separately.
        </label>
      )}
    </Editor>
  );
}
