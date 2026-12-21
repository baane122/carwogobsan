"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  Banknote,
  CreditCard,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Smartphone,
  Store,
  Trash2,
  Truck,
} from "lucide-react";
import { useLanguage } from "@/components/language-context";
import { useCartStore } from "@/lib/store";
import { placeName } from "@/lib/delivery";
import type { Product } from "@/lib/data";
import { PickupNote, usd, useDestination, ZonePicker } from "../delivery/ZonePicker";
import {
  cardCheckout,
  openChat,
  postOrderApi,
  receiptKey,
  type Settings,
  type Payment,
  type Receipt,
} from "./order";
import { DeliveryPin, type Pin } from "./DeliveryPin";
import { ReceiptView } from "./ReceiptView";
import s from "./cart.module.css";

export default function CartPage() {
  const so = useLanguage().language === "so";
  const { items, updateQuantity, removeItem, getTotalPrice, clearCart, getTotalItems } = useCartStore();
  const destination = useDestination();
  const { zone, city, custom } = destination;
  const [hydrated, setHydrated] = useState(false);
  const [pin, setPin] = useState<Pin>();
  const [pickup, setPickup] = useState(false);
  const [settings, setSettings] = useState<Settings>({});
  const [selected, setSelected] = useState<Payment>("cash");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState<Receipt>();
  const [stock, setStock] = useState<Map<string, number>>();
  const [changed, setChanged] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const retry = useRef({ payload: "", key: "" });

  useEffect(() => {
    setHydrated(true);
    const checkout = new URLSearchParams(location.search).get("checkout");
    if (checkout === "return" || checkout === "cancel") {
      try {
        const saved = sessionStorage.getItem(receiptKey);
        if (saved) setReceipt(JSON.parse(saved));
        else
          setError(
            so ? "La xidhiidh dukaanka si aad lacagta u xaqiijiso." : "Contact us to verify your payment.",
          );
      } catch {
        /* Storage disabled */
      }
    }
  }, [so]);

  async function loadSettings() {
    try {
      const data = await fetch("/api/settings", { cache: "no-store" }).then((r) => r.json());
      setSettings(data.settings || {});
    } catch {
      setSettings({});
    }
  }

  async function refreshItems() {
    try {
      const data = await fetch("/api/products", { cache: "no-store" }).then((r) => r.json());
      if (data.source !== "supabase") return;
      const products = new Map<string, Product>(data.products.map((p: Product) => [p.id, p]));
      setStock(new Map(Array.from(products, ([id, p]) => [id, p.stock])));
      const previous = useCartStore.getState().items;
      if (previous.some((item) => products.has(item.id) && products.get(item.id)?.price !== item.price)) {
        useCartStore.setState({
          items: previous.map((item) => ({
            ...item,
            price: products.get(item.id)?.price ?? item.price,
          })),
        });
        setChanged(true);
      }
    } catch {
      /* The order endpoint always checks live prices and stock. */
    }
  }

  const hasItems = items.length > 0;
  useEffect(() => {
    void loadSettings();
    if (hasItems) void refreshItems();
  }, [hasItems]);

  useEffect(() => {
    setPin(undefined);
  }, [pickup, zone?.id, custom]);

  const deliveryCity = zone?.id === "other" ? custom.trim() : city;
  const fee = pickup ? 0 : (zone?.fee ?? null);
  const quote = !pickup && zone?.fee === null;
  const selectedArea = pickup || Boolean(zone && (zone.id !== "other" || deliveryCity.length > 1));
  const subtotal = getTotalPrice();
  const total = subtotal + (fee ?? 0);
  const unavailable = (id: string, n: number) => n > (stock ? (stock.get(id) ?? 0) : 99);
  const unavailableItems = items.some((i) => unavailable(i.id, i.quantity));
  const methods: { id: Payment; name: string; icon: typeof Store }[] = [];
  methods.push({
    id: "cash",
    name: pickup
      ? so
        ? "Ka bixi dukaanka"
        : "Pay at pickup"
      : so
        ? "Bixi marka laguu keeno"
        : "Cash on delivery",
    icon: Banknote,
  });
  if (!quote || !settings.zaad?.trim()) methods.push({ id: "zaad", name: "ZAAD", icon: Smartphone });
  if (!quote || !settings.edahab?.trim()) methods.push({ id: "edahab", name: "eDahab", icon: Smartphone });
  if (!quote && selectedArea && settings.stripe_enabled && total >= 0.5 && total <= 999999.99)
    methods.push({ id: "stripe", name: so ? "Kaarka bangiga" : "Credit or debit card", icon: CreditCard });
  const payment = methods.find((m) => m.id === selected)?.id || "cash";
  const mobile = payment === "zaad" || payment === "edahab";
  const merchant = mobile && !quote && selectedArea ? settings[payment]?.trim() : "";
  const direct = pickup || destination.state === "live";

  const details = () => {
    const values = new FormData(form.current!);
    const get = (key: string) => String(values.get(key) || "").trim();
    return {
      customer_name: get("name"),
      customer_phone: get("phone"),
      address: pickup ? null : get("address"),
      notes: get("notes"),
      payment_reference: merchant ? get("reference") : null,
    };
  };

  function whatsapp(requestQuote: boolean) {
    const d = details();
    const delivery = pickup
      ? so
        ? "Dukaanka ayaan ka qaadayaa"
        : "Store pickup"
      : [placeName(deliveryCity, so), placeName(zone?.district || "", so), d.address]
          .filter(Boolean)
          .join(", ");
    openChat({
      so,
      quote: requestQuote,
      items,
      number: settings.whatsapp,
      delivery,
      name: d.customer_name,
      phone: d.customer_phone,
      subtotal,
      fee,
    });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!direct || busy || unavailableItems) return;
    if (!selectedArea) {
      setError(so ? "Dooro goobta." : "Select a delivery area first.");
      return;
    }
    const fields = details();
    const phone = fields.customer_phone.replace(/[\s.()-]/g, "");
    if (!/^\+?\d{7,15}$/.test(phone)) {
      setError(so ? "Hubi lambarka telefoonka." : "Enter a phone number with 7 to 15 digits.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const payload = {
        ...fields,
        customer_phone: phone,
        items: items.map((i) => ({ product_id: i.id, quantity: i.quantity, price: i.price })),
        delivery_option: pickup ? "pickup" : "delivery",
        zone_id: pickup ? null : zone?.id,
        city: pickup ? null : deliveryCity,
        district: pickup ? null : zone?.district,
        delivery_fee: fee,
        ...(!pickup && pin ? { destination_lat: pin.lat, destination_lng: pin.lng } : {}),
        payment_method: payment,
      };
      const serialized = JSON.stringify(payload);
      if (retry.current.payload !== serialized)
        retry.current = { payload: serialized, key: crypto.randomUUID() };
      const key = retry.current.key;
      const { order } = await postOrderApi("/api/orders", { ...payload, idempotency_key: key });
      if (!order?.id) throw new Error("No receipt");
      const saved: Receipt = { ...order, method: payment, key, pickup };
      setReceipt(saved);
      clearCart();
      window.scrollTo(0, 0);
      if (payment === "stripe") {
        try {
          sessionStorage.setItem(receiptKey, JSON.stringify(saved));
          await cardCheckout(saved, false);
        } catch {
          /* Receipt view provides a safe retry without placing another order. */
        }
      }
    } catch (err) {
      const result = err as { code?: string; message?: string };
      if (["price_changed", "stock_unavailable"].includes(result.code || "")) void refreshItems();
      if (["fee_changed", "zone_unavailable"].includes(result.code || "")) void destination.load();
      if (result.code === "payment_unavailable") void loadSettings();
      setError(
        so
          ? "Dalabka lama xaqiijin. Hubi faahfaahinta ama WhatsApp nagala soo xidhiidh."
          : result.code && result.message
            ? result.message
            : "We couldn’t confirm your order. Retry or contact us on WhatsApp.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (!hydrated)
    return (
      <div className={s.center} role="status">
        {so ? "Waa la soo rarayaa…" : "Loading cart…"}
      </div>
    );
  if (receipt)
    return (
      <ReceiptView
        receipt={receipt}
        number={settings.whatsapp}
        phone={settings.phone}
        startAgain={() => setReceipt(undefined)}
      />
    );
  if (!hasItems)
    return (
      <div className={s.center}>
        <div className={s.stamp}>
          <ShoppingBag />
        </div>
        <h1>{so ? "Dambiishaadu way madhan tahay" : "Your cart is empty"}</h1>
        <p>
          {error ||
            (so
              ? "Dooro alaabta aad gurigaaga u baahan tahay."
              : "Find something for your kitchen or table.")}
        </p>
        <Link className={s.primary} href="/products">
          {so ? "Bilow wax iibsiga" : "Explore products"}
          <ArrowRight size={18} />
        </Link>
        <Link className={s.more} href="/delivery">
          <Truck size={17} />
          {so ? "Hubi gaadhsiinta" : "Check delivery fees"}
        </Link>
      </div>
    );

  return (
    <form className={s.wrap} ref={form} onSubmit={submit}>
      <header className={s.heading}>
        <h1>
          {so ? "Dambiishaada" : "Your cart"} <sup>{getTotalItems()}</sup>
        </h1>
        <Link className={s.more} href="/products">
          {so ? "Ku dar" : "Shop more"}
          <ArrowRight size={16} />
        </Link>
      </header>
      <div className={s.columns}>
        <fieldset className={s.main} disabled={busy}>
          {changed && (
            <p className={s.warning} role="status">
              {so ? "Qiimaha ayaa isbeddelay. Hubi wadarta." : "Prices have changed. Check your new total."}
            </p>
          )}
          <div className={s.list}>
            {items.map((item, index) => {
              const title = (so && item.nameSo) || item.name;
              return (
                <article className={s.item} key={item.id}>
                  <Link className={s.image} href={"/products/" + item.id}>
                    <Image
                      unoptimized
                      priority={index < 2}
                      src={item.image}
                      alt={title}
                      fill
                      sizes="110px"
                    />
                  </Link>
                  <div className={s.info}>
                    <Link href={"/products/" + item.id}>{title}</Link>
                    <div className={s.price}>{usd(item.price * item.quantity)}</div>
                    {unavailable(item.id, item.quantity) && (
                      <small>
                        {so ? "Inta hadhay" : "Available"} · {stock?.get(item.id) || 0}
                      </small>
                    )}
                    <div className={s.adjust}>
                      <div className={s.stepper}>
                        <button
                          type="button"
                          disabled={item.quantity === 1}
                          aria-label={so ? "Ka jar" : "Decrease quantity"}
                          onClick={() => updateQuantity(item.id, item.quantity - 1)}
                        >
                          <Minus size={16} />
                        </button>
                        <span>{item.quantity}</span>
                        <button
                          type="button"
                          disabled={item.quantity >= 99 || unavailable(item.id, item.quantity + 1)}
                          aria-label={so ? "Ku dar" : "Increase quantity"}
                          onClick={() => updateQuantity(item.id, item.quantity + 1)}
                        >
                          <Plus size={16} />
                        </button>
                      </div>
                      <button
                        className={s.remove}
                        type="button"
                        aria-label={(so ? "Ka saar " : "Remove ") + title}
                        onClick={() => removeItem(item.id)}
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <section className={s.section}>
            <h2>{so ? "Sideed u helaysaa?" : "How would you like it?"}</h2>
            <div className={s.mode}>
              <button type="button" aria-pressed={!pickup} onClick={() => setPickup(false)}>
                <Truck size={19} />
                {so ? "Ii keen" : "Delivery"}
              </button>
              <button type="button" aria-pressed={pickup} onClick={() => setPickup(true)}>
                <Store size={19} />
                {so ? "Waan qaadanayaa" : "Store pickup"}
              </button>
            </div>
            {pickup ? (
              <PickupNote />
            ) : (
              <>
                <ZonePicker destination={destination} />
                <label className={s.label}>
                  {so ? "Cinwaanka iyo meel caan ah" : "Address and nearby landmark"}
                  <input
                    required
                    minLength={3}
                    maxLength={300}
                    autoComplete="street-address"
                    name="address"
                    placeholder={
                      so ? "Jidka, guriga ama dhisme kuu dhow" : "Street, building, or nearby shop"
                    }
                  />
                </label>
                {selectedArea && <DeliveryPin key={zone?.id + custom} pin={pin} onChange={setPin} />}
              </>
            )}
          </section>
          <section className={s.section}>
            <h2>{so ? "Xogtaada" : "Your details"}</h2>
            <div className={s.contact}>
              <label className={s.label}>
                {so ? "Magacaaga" : "Full name"}
                <input required minLength={2} maxLength={120} autoComplete="name" name="name" />
              </label>
              <label className={s.label}>
                {so ? "Telefoonka" : "Phone number"}
                <input
                  required
                  minLength={7}
                  maxLength={25}
                  type="tel"
                  autoComplete="tel"
                  name="phone"
                  placeholder="+252 63 …"
                />
              </label>
            </div>
            <label className={s.label}>
              {so ? "Faahfaahin dheeraad ah" : "Order notes"}{" "}
              <span>{so ? "(ikhtiyaari)" : "(optional)"}</span>
              <input maxLength={1000} name="notes" />
            </label>
          </section>
          <section className={s.section}>
            <h2>{so ? "Lacag bixinta" : "Payment"}</h2>
            {methods.map(({ id, name, icon: Icon }) => (
              <label key={id} className={s.payment}>
                <Icon size={21} />
                {name}
                <input
                  type="radio"
                  name="payment"
                  value={id}
                  checked={payment === id}
                  onChange={() => setSelected(id)}
                />
              </label>
            ))}
            {merchant && (
              <div className={s.transfer} key={payment}>
                <strong>
                  {payment === "zaad" ? "ZAAD" : "eDahab"} · {merchant} · {usd(total)}
                </strong>
                <p>
                  {so
                    ? "Marka hore dukaanka ka xaqiiji alaabta iyo lambarka. Geli tixraaca lacagta si loo hubiyo. Ha gelin PIN."
                    : "Confirm stock and the payee with the shop before transferring. Enter your receipt reference for staff verification. Never enter a PIN."}
                </p>
                <label className={s.label}>
                  {so ? "Tixraaca lacagta" : "Transaction reference"}
                  <input required name="reference" minLength={3} maxLength={100} autoComplete="off" />
                </label>
              </div>
            )}
            {mobile && !merchant && (
              <p className={s.transfer}>
                {so
                  ? "Lacagta sii shaqaalaha markaad alaabta hesho. Hadda waxba ha dirin."
                  : "Pay our staff when you receive your items. No transfer is due now."}
              </p>
            )}
          </section>
        </fieldset>
        <aside className={s.summary}>
          <h2>{so ? "Dalabkaaga" : "Order summary"}</h2>
          <div className={s.row}>
            <span>{so ? "Alaabta" : "Subtotal"}</span>
            <strong>{usd(subtotal)}</strong>
          </div>
          <div className={s.row}>
            <span>{pickup ? (so ? "Dukaanka" : "Pickup") : so ? "Gaadhsiinta" : "Delivery"}</span>
            <strong>
              {!selectedArea
                ? so
                  ? "Dooro goob"
                  : "Select area"
                : fee === null
                  ? so
                    ? "La xaqiijinayo"
                    : "By quote"
                  : fee === 0
                    ? so
                      ? "Bilaash"
                      : "Free"
                    : usd(fee)}
            </strong>
          </div>
          <div className={s.total} aria-live="polite">
            <span>
              {fee === null ? (so ? "Alaabta oo keliya" : "Items only") : so ? "Wadarta" : "Total"}
            </span>
            <strong>{usd(total)}</strong>
          </div>
          {error && (
            <p className={s.warning} role="alert">
              {error}
            </p>
          )}
          {items.length > 50 && (
            <p className={s.warning}>
              {so
                ? "Dalabka weyn isticmaal WhatsApp."
                : "For more than 50 different products, order on WhatsApp."}
            </p>
          )}
          {direct && (
            <button
              className={s.primary}
              type="submit"
              disabled={busy || unavailableItems || items.length > 50}
            >
              {busy
                ? so
                  ? "Sug…"
                  : "Please wait…"
                : quote
                  ? so
                    ? "Codso qiimaha"
                    : "Request delivery quote"
                  : payment === "stripe"
                    ? so
                      ? "Bixi lacagta"
                      : "Continue to payment"
                    : so
                      ? "Dir dalabka"
                      : "Place order"}
              <ArrowRight size={18} />
            </button>
          )}
          <button type="button" className={s.whats} disabled={busy} onClick={() => whatsapp(false)}>
            <MessageCircle size={19} />
            {so ? "WhatsApp ku dalbo" : "Order on WhatsApp"}
          </button>
          <button type="button" className={s.secondary} disabled={busy} onClick={() => whatsapp(true)}>
            {so ? "Qiimaha ku weydii WhatsApp" : "Request quote on WhatsApp"}
          </button>
        </aside>
      </div>
    </form>
  );
}
