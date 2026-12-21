"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Bookmark, Check, Phone, Route } from "lucide-react";
import { useLanguage } from "@/components/language-context";
import { postOrderApi, type Receipt } from "./order";
import s from "./cart.module.css";

export function TrackReceipt({ order, phone }: { order: Receipt; phone?: string }) {
  const so = useLanguage().language === "so";
  const [attempt, setAttempt] = useState(0);
  const [url, setUrl] = useState("");
  const [error, setError] = useState(false);
  const [saved, setSaved] = useState<"new" | "saved" | "failed">("new");

  useEffect(() => {
    if (order.pickup) return;
    let active = true;
    setError(false);
    postOrderApi("/api/tracking/customer", { order_id: order.id, idempotency_key: order.key })
      .then((data) => {
        if (!active) return;
        if (typeof data.customer_url !== "string" || !/^\/track#[\w.-]+$/.test(data.customer_url)) {
          throw new Error("Invalid tracking link");
        }
        setUrl(data.customer_url);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [order.id, order.key, order.pickup, attempt]);

  function remember() {
    try {
      const existing = JSON.parse(localStorage.getItem("cg-tracking") || "[]");
      const entries = Array.isArray(existing) ? existing.filter((it) => it && it.id !== order.id) : [];
      const entry = { id: order.id, token: url.split("#")[1], created_at: new Date().toISOString() };
      localStorage.setItem("cg-tracking", JSON.stringify([entry, ...entries].slice(0, 10)));
      setSaved("saved");
    } catch {
      setSaved("failed");
    }
  }

  if (order.pickup) {
    const digits = phone?.replace(/\D/g, "") || "252633800999";
    return (
      <div className={s.tracking}>
        <p>
          {so
            ? "Wac dukaanka ka hor intaadan iman. Sheeg tixraaca dalabka."
            : "Call the shop with your order reference before you come to collect."}
        </p>
        <a className={s.primary} href={"tel:+" + digits}>
          <Phone size={18} />
          {so ? "Wac dukaanka" : "Call store"}
        </a>
      </div>
    );
  }

  return (
    <div className={s.tracking} aria-live="polite">
      {error ? (
        <>
          <p>
            {so
              ? "Dalabkaagu wuu kaydsan yahay. Hadda lama heli karo raadraaca."
              : "Your order is saved. Tracking is temporarily unavailable."}
          </p>
          <button className={s.secondary} onClick={() => setAttempt((value) => value + 1)}>
            {so ? "Mar kale isku day" : "Retry tracking"}
          </button>
        </>
      ) : url ? (
        <>
          <a className={s.primary} href={url} referrerPolicy="no-referrer">
            <Route size={18} />
            {so ? "La soco dalabka" : "Track order"}
            <ArrowRight size={17} />
          </a>
          <button className={s.saveLink} onClick={remember} disabled={saved === "saved"}>
            {saved === "saved" ? <Check size={16} /> : <Bookmark size={16} />}
            {saved === "saved"
              ? so
                ? "Waa la kaydiyey"
                : "Tracking saved"
              : so
                ? "Ku kaydi qalabkan"
                : "Save tracking on this device"}
          </button>
          <p>
            {saved === "failed"
              ? so
                ? "Kaydintu ma shaqayn. Fur bogga raadraaca."
                : "Storage unavailable. Open tracking now."
              : so
                ? "Cid kasta oo qalabkan isticmaasha waxay arki kartaa raadraaca la kaydiyey."
                : "Anyone using this device can see saved tracking links."}
          </p>
        </>
      ) : (
        <p>{so ? "Raadraaca waa la diyaarinayaa…" : "Getting your private tracking link…"}</p>
      )}
    </div>
  );
}
