"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { MessageCircle, ArrowRight, Route, ArrowUpRight } from "lucide-react";
import { useLanguage } from "@/components/language-context";
import { useCartStore } from "@/lib/store";
import { placeName, whatsappLink } from "@/lib/delivery";
import { PickupNote, useDestination, ZonePicker } from "./ZonePicker";
import s from "./delivery.module.css";

export default function DeliveryPage() {
  const so = useLanguage().language === "so";
  const hasItems = useCartStore((state) => state.items.length > 0);
  const destination = useDestination();
  const { city, zone, custom, cities, selectCity } = destination;
  const [number, setNumber] = useState("");
  useEffect(() => {
    fetch("/api/settings", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => setNumber(data.settings?.whatsapp ?? ""))
      .catch(() => {});
  }, []);
  const address = [
    zone?.id === "other" ? custom.trim() : placeName(city, so),
    placeName(zone?.district || "", so),
  ]
    .filter(Boolean)
    .join(", ");
  const request = so
    ? "Salaan Carwo Gobsan! Imisa ayay ku kacaysaa gaadhsiintu" + (address ? " ilaa " + address : "") + "?"
    : "Hi Carwo Gobsan! Could you quote delivery" + (address ? " to " + address : "") + "?";
  const ready = zone && (zone.id !== "other" || custom.trim().length > 1);
  return (
    <div className={s.wrap}>
      <section className={s.lead}>
        <div className={s.intro}>
          <span>
            <Route size={17} />
            Somaliland
          </span>
          <h1>{so ? "Xaggee kuu keennaa?" : "Where should we deliver?"}</h1>
          <p>
            {so
              ? "Dooro magaalada si aad u hubiso qiimaha gaadhsiinta."
              : "Choose a destination to see the delivery fee before you shop."}
          </p>
        </div>
        <Link href="/track" className={s.rider}>
          <Image
            priority
            fill
            unoptimized
            sizes="(max-width: 760px) 100vw, 480px"
            src="/images/shop/rider.webp"
            alt={so ? "Darawalka Carwo Gobsan" : "Carwo Gobsan motorcycle courier"}
          />
          <span>
            {so ? "La soco dalabka" : "Track a delivery"} <ArrowUpRight size={18} />
          </span>
        </Link>
      </section>
      <section className={s.box}>
        <h2>{so ? "Goobta gaadhsiinta" : "Delivery location"}</h2>
        <div className={s.shortcuts}>
          {["Hargeisa", "Berbera", "Burao", "Borama"]
            .filter((c) => cities.includes(c))
            .map((c) => (
              <button key={c} onClick={() => selectCity(c)} aria-pressed={city === c}>
                {placeName(c, so)}
              </button>
            ))}
        </div>
        <ZonePicker destination={destination} />
        {ready && (
          <Link href={hasItems ? "/cart" : "/products"} className={s.primary}>
            {hasItems
              ? so
                ? "U gudub dambiisha"
                : "Continue to cart"
              : so
                ? "Bilow wax iibsiga"
                : "Start shopping"}
            <ArrowRight size={19} />
          </Link>
        )}
        <a className={s.whats} href={whatsappLink(request, number)} rel="noreferrer" target="_blank">
          <MessageCircle size={19} />
          {so ? "Qiimaha ku weydii WhatsApp" : "Request quote on WhatsApp"}
        </a>
        <PickupNote />
      </section>
    </div>
  );
}
