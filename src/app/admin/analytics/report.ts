import type { Order } from "@/components/admin/console";

const DAY = 86400000;
const EAT = 3 * 3600000;

// ISO calendar dates are represented as whole UTC days after shifting to Hargeisa.
export function localDate(time: number) {
  return new Date(time + EAT).toISOString().slice(0, 10);
}
export function shift(date: string, offset: number) {
  return new Date(Date.parse(date) + offset * DAY).toISOString().slice(0, 10);
}
export function rangeDays(start: string, end: string) {
  return (Date.parse(end) - Date.parse(start)) / DAY + 1;
}
export const paidSale = (order: Order) =>
  order.payment_status === "paid" && order.status !== "cancelled" && order.total !== null;
const cents = (amount: number) => Math.round(amount * 100);

function emptyDay(date: string) {
  return { date, orders: 0, paid: 0, sales: 0, fees: 0, units: 0, cancelled: 0, refunded: 0 };
}
type Day = ReturnType<typeof emptyDay>;
function totals(series: Day[]) {
  const total = emptyDay("");
  for (const point of series) {
    total.sales += point.sales;
    total.fees += point.fees;
    total.orders += point.orders;
    total.paid += point.paid;
    total.units += point.units;
    total.cancelled += point.cancelled;
    total.refunded += point.refunded;
  }
  return { ...total, average: total.paid ? Math.round(total.sales / total.paid) : 0 };
}

type SoldItem = { id: string; name: string; image: string; units: number; sales: number };
const sorted = (map: Map<string, number>) => Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
function count(map: Map<string, number>, key: string) {
  map.set(key, (map.get(key) || 0) + 1);
}

// Always compare equal-length, adjacent ranges and keep zeros for quiet days.
// Money is accumulated in cents using the historical checkout price, never today's catalog price.
export function makeReport(orders: Order[], start: string, end: string) {
  const length = rangeDays(start, end);
  if (!Number.isInteger(length) || length < 1 || length > 366) return null;
  const first = Date.parse(start) - length * DAY;
  const days = Array.from({ length: length * 2 }, (_, i) => emptyDay(shift(start, i - length)));
  const products = new Map<string, SoldItem>();
  const payments = new Map<string, number>(),
    cities = new Map<string, number>();
  let pickups = 0,
    deliveries = 0;
  for (const order of orders) {
    const index = Math.floor((Date.parse(order.created_at) + EAT - first) / DAY);
    const day = days[index];
    if (!day) continue;
    day.orders++;
    if (order.status === "cancelled") day.cancelled++;
    if (order.payment_status === "refunded") day.refunded++;
    if (index >= length && order.status !== "cancelled") {
      if (order.delivery_option === "pickup") pickups++;
      else {
        deliveries++;
        count(cities, order.city?.trim() || "Unspecified");
      }
    }
    if (!paidSale(order)) continue;
    day.paid++;
    day.sales += cents(order.total!);
    day.fees += cents(order.delivery_fee || 0);
    if (index >= length) count(payments, order.payment_method);
    for (const item of order.items) {
      day.units += item.quantity;
      if (index < length) continue;
      const p = products.get(item.product_id) || {
        id: item.product_id,
        name: item.product_name,
        image: item.image,
        units: 0,
        sales: 0,
      };
      p.units += item.quantity;
      p.sales += item.quantity * cents(item.price);
      products.set(item.product_id, p);
    }
  }
  const current = days.slice(length),
    previous = days.slice(0, length);
  return {
    current,
    previous,
    now: totals(current),
    before: totals(previous),
    pickups,
    deliveries,
    payments: sorted(payments),
    cities: sorted(cities),
    products: Array.from(products.values()).sort((a, b) => b.units - a.units || b.sales - a.sales),
  };
}
export type Report = NonNullable<ReturnType<typeof makeReport>>;

// Daily aggregates only. Never put customer information or free text into a spreadsheet.
export function salesCSV(report: Report) {
  return [
    "Order date (EAT),Orders,Cancelled orders,Refunded orders,Paid orders,Paid units,Paid merchandise USD,Paid delivery USD,Paid total USD",
    ...report.current.map((d) =>
      [
        d.date,
        d.orders,
        d.cancelled,
        d.refunded,
        d.paid,
        d.units,
        ((d.sales - d.fees) / 100).toFixed(2),
        (d.fees / 100).toFixed(2),
        (d.sales / 100).toFixed(2),
      ].join(","),
    ),
  ].join("\r\n");
}
