"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { request, message } from "./console";

// The old production admin (chunk 6586-079142d8fc3646fc) populated carwo-products
// with this exact serialized 600-item catalog on first visit. Skip unchanged copies.
const seedDigest =
  "45a6238e0ae29ff09425fa00d097e16d18ca853f3cd1cc59dd0cc049263620d9";
const object = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
function pick(value: unknown, keys: string) {
  return Object.fromEntries(
    keys.split(" ").flatMap((key) => {
      const field = object(value)[key];
      return ["string", "number", "boolean"].includes(typeof field)
        ? [[key, field]]
        : [];
    }),
  );
}
function list(value: unknown, keys: string) {
  return (Array.isArray(value) ? value : [])
    .map((row) => pick(row, keys))
    .filter((row) => Object.keys(row).length);
}
function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) || "null");
  } catch {
    return null;
  }
}

async function legacySnapshot() {
  const data: Record<string, unknown> = {};
  const values = read("carwo-products");
  if (Array.isArray(values) && values.length) {
    const hash = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(JSON.stringify(values)),
    );
    if (
      Array.from(new Uint8Array(hash), (v) =>
        v.toString(16).padStart(2, "0"),
      ).join("") !== seedDigest
    ) {
      const products = list(
        values,
        "id name_en name_so description_en description_so price image category_id category stock featured active originalPrice",
      );
      if (products.length) data.products = products;
    }
  }
  const oldOrders = read("carwo-orders");
  if (Array.isArray(oldOrders)) {
    const orders = oldOrders
      .map((order) => ({
        ...pick(
          order,
          "id customer_name customer_phone customer_email total total_sos delivery_option district address notes status created_at updated_at whatsapp_sent",
        ),
        items: list(
          object(order).items,
          "product_id product_name quantity price",
        ),
      }))
      .filter((row) => Object.hasOwn(row, "id"));
    if (orders.length) data.orders = orders;
  }
  const settings = pick(
    read("carwo-settings"),
    "storeName storeAddress whatsappNumber currencyRate primaryCurrency",
  );
  if (Object.keys(settings).length) data.settings = settings;
  const content = object(read("carwo-content"));
  const sections = pick(
    content.sections,
    "hero trustBar categories featuredProducts testimonials newsletter",
  );
  if (Object.keys(sections).length) data.sections = sections;
  const slides = list(
    object(content.heroContent).slides,
    "id title_en title_so subtitle_en subtitle_so description_en description_so image",
  );
  if (slides.length) data.slides = slides;
  const translations = list(
    object(read("carwo-translations")).entries,
    "id key en so context lastEdited",
  );
  if (translations.length) data.translations = translations;
  return data;
}

export function LegacyExport() {
  const [available, setAvailable] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    legacySnapshot()
      .then((d) => setAvailable(!!Object.keys(d).length))
      .catch(() => setAvailable(false));
  }, []);
  if (!available) return null;
  async function download() {
    setBusy(true);
    setError("");
    try {
      await request("admin/session");
      const snapshot = await legacySnapshot();
      if (!Object.keys(snapshot).length) {
        setAvailable(false);
        return;
      }
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(snapshot, null, 2)], {
          type: "application/json",
        }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download =
        "carwo-legacy-" + new Date().toISOString().slice(0, 10) + ".json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="a-panel a-pad">
      <h2>Previous store data</h2>
      <p>
        Download a private copy of records saved in this browser for review. The
        file may contain customer details. Nothing is imported or removed.
      </p>
      <button
        type="button"
        className="a-btn"
        onClick={download}
        disabled={busy}
        style={{ marginTop: 12 }}
      >
        <Download size={16} />
        Download JSON
      </button>
      {error && (
        <div role="alert" className="a-alert">
          {error}
        </div>
      )}
    </section>
  );
}
