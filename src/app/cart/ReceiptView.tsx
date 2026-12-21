"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Check, Clock, MessageCircle, RotateCcw } from "lucide-react";
import { useLanguage } from "@/components/language-context";
import { whatsappLink } from "@/lib/delivery";
import { usd } from "../delivery/ZonePicker";
import { cardCheckout, receiptKey, type Receipt } from "./order";
import { TrackReceipt } from "./TrackReceipt";
import s from "./cart.module.css";

export function ReceiptView({
  receipt,
  number,
  phone,
  startAgain,
}: {
  receipt: Receipt;
  number?: string;
  phone?: string;
  startAgain: () => void;
}) {
  const so = useLanguage().language === "so";
  const [order, setOrder] = useState(receipt);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const paid = order.payment_status === "paid";
  const cancelled = order.status === "cancelled";
  const pending = order.method === "stripe" && !paid && !cancelled;
  const quote = order.total === null;
  const reference = order.id.slice(0, 8).toUpperCase();
  const contact =
    (so ? "Salaan Carwo Gobsan! Waxaan hubinayaa dalabka " : "Hi Carwo Gobsan! Could you check my order ") +
    order.id +
    "?";

  useEffect(() => {
    if (!pending) return;
    let active = true;
    async function check() {
      try {
        const updated = await cardCheckout(receipt, true);
        if (active) setOrder(updated);
      } catch {
        /* Allow a manual retry after a connection failure. */
      }
    }
    void check();
    const retry = setTimeout(check, 3500);
    return () => {
      active = false;
      clearTimeout(retry);
    };
  }, [pending, receipt]);

  async function pay(statusOnly: boolean) {
    setLoading(true);
    setError("");
    try {
      setOrder(await cardCheckout(order, statusOnly));
    } catch {
      setError(
        so
          ? "Lacagta lama xaqiijin. La xidhiidh dukaanka."
          : "Payment could not be confirmed. Contact the store with your reference.",
      );
    } finally {
      setLoading(false);
    }
  }

  function done() {
    try {
      sessionStorage.removeItem(receiptKey);
    } catch {}
    window.history.replaceState(window.history.state, "", "/cart");
    startAgain();
  }

  const heading = cancelled
    ? so
      ? "Dalabku waa la joojiyey"
      : "Order cancelled"
    : pending
      ? so
        ? "Sugaya lacagta"
        : "Payment pending"
      : paid
        ? so
          ? "Lacagta waa la helay"
          : "Payment confirmed"
        : quote
          ? so
            ? "Codsiga waa la helay"
            : "Quote requested"
          : so
            ? "Dalabka waa la helay"
            : "Order received";
  const detail = cancelled
    ? so
      ? "Nala soo xidhiidh haddii aad wax bixisay."
      : "If you made a payment, contact the store."
    : pending
      ? so
        ? "Dalabku wuu kaydsan yahay. Xaqiiji lacagta ka hor intaadan mar kale bixin."
        : "Your order is saved. If you paid, check its status before trying again."
      : quote
        ? so
          ? "Waan ku soo wacaynaa si aan u xaqiijinno kharashka gaadhsiinta."
          : "We’ll call you to confirm availability and delivery fees before you pay."
        : order.payment_status === "review"
          ? so
            ? "Shaqaalaha ayaa hubinaya lacagta."
            : "Our team will check your payment reference and confirm by phone."
          : order.method === "zaad" || order.method === "edahab"
            ? so
              ? "Lacagta sii shaqaalaha markaad alaabta hesho."
              : "Pay our staff by " +
                (order.method === "zaad" ? "ZAAD" : "eDahab") +
                " when you receive your items."
            : so
              ? "Waan kula soo xidhiidhi doonnaa si aan u xaqiijinno dalabkaaga."
              : "We’ll call to confirm your order.";
  return (
    <section className={s.center}>
      <div className={s.stamp}>{pending || cancelled ? <Clock /> : <Check />}</div>
      <h1>{heading}</h1>
      <p>{detail}</p>
      <div className={s.ticket}>
        <span>
          {so ? "Tixraaca" : "Reference"} <strong>#{reference}</strong>
        </span>
        <span>
          {quote ? (so ? "Alaabta" : "Items") : so ? "Wadarta" : "Order total"}{" "}
          <strong>{usd(order.total ?? order.subtotal)}</strong>
        </span>
      </div>
      {pending && (
        <>
          <button className={s.primary} disabled={loading} onClick={() => pay(false)}>
            {so ? "Bixi lacagta" : "Continue to payment"}
            <ArrowRight size={18} />
          </button>
          <button className={s.secondary} disabled={loading} onClick={() => pay(true)}>
            <RotateCcw size={17} />
            {so ? "Xaqiiji lacagta" : "Check payment status"}
          </button>
        </>
      )}
      {error && (
        <p role="alert" className={s.warning}>
          {error}
        </p>
      )}
      {!cancelled && !pending && <TrackReceipt order={order} phone={phone} />}
      <a className={s.whats} target="_blank" rel="noreferrer" href={whatsappLink(contact, number)}>
        <MessageCircle size={19} />
        {so ? "WhatsApp nagala soo xidhiidh" : "Ask about this order"}
      </a>
      <Link className={s.more} href="/products" onClick={done}>
        {so ? "Sii wad wax iibsiga" : "Continue shopping"}
        <ArrowRight size={15} />
      </Link>
    </section>
  );
}
