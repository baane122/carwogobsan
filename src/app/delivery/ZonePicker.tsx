"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, ChevronDown, MapPin, Truck } from "lucide-react";
import { useLanguage } from "@/components/language-context";
import { deliveryZones, placeName, type DeliveryZone } from "@/lib/delivery";
import s from "./delivery.module.css";

export function usd(value: number) {
  return "$" + value.toFixed(2);
}

export function useDestination() {
  const [zones, setZones] = useState<DeliveryZone[]>([]);
  const [zoneId, setZoneId] = useState("");
  const [cityChoice, setCityChoice] = useState("Hargeisa");
  const [custom, setCustom] = useState("");
  const [state, setState] = useState<"busy" | "live" | "offline">("busy");

  const load = useCallback(async () => {
    setState("busy");
    try {
      const response = await fetch("/api/delivery", {
        cache: "no-store",
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) throw new Error();
      const data = await response.json();
      setZones(data.zones.filter((z: DeliveryZone) => z.active));
      setState(data.source === "fallback" ? "offline" : "live");
    } catch {
      setZones(deliveryZones);
      setState("offline");
    }
  }, []);

  useEffect(() => {
    void load();
    function sync() {
      try {
        setZoneId(localStorage.getItem("cg-zone") || "");
        setCustom(localStorage.getItem("cg-zone-town") || "");
      } catch {
        /* In-memory selection still works in private windows. */
      }
    }
    sync();
    window.addEventListener("storage", sync);
    window.addEventListener("cg-zone", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("cg-zone", sync);
    };
  }, [load]);

  const zone = zones.find((z) => z.id === zoneId);
  const city = zone?.city ?? (zones.some((z) => z.city === cityChoice) ? cityChoice : "");
  const districts = zones.filter((z) => z.city === city);
  const cities = Array.from(new Set(zones.map((z) => z.city))).sort((a, b) => {
    if (a === "Hargeisa" || b === "Other town") return -1;
    if (b === "Hargeisa" || a === "Other town") return 1;
    return a.localeCompare(b);
  });

  function choose(id: string, town = "") {
    setZoneId(id);
    setCustom(town);
    try {
      if (id) localStorage.setItem("cg-zone", id);
      else localStorage.removeItem("cg-zone");
      if (town) localStorage.setItem("cg-zone-town", town);
      else localStorage.removeItem("cg-zone-town");
      window.dispatchEvent(new Event("cg-zone"));
    } catch {
      /* No storage access. */
    }
  }
  function selectCity(value: string) {
    const matches = zones.filter((z) => z.city === value);
    setCityChoice(value);
    choose(matches.length === 1 && !matches[0].district ? matches[0].id : "");
  }

  return { state, zone, zones, city, custom, districts, cities, choose, selectCity, load };
}

export function ZonePicker({ destination }: { destination: ReturnType<typeof useDestination> }) {
  const { language } = useLanguage();
  const so = language === "so";
  const { state, zone, city, custom, cities, districts, choose, selectCity, load } = destination;
  if (state === "busy")
    return (
      <p className={s.notice} role="status">
        {so ? "Qiimaha waa la hubinayaa…" : "Checking delivery rates…"}
      </p>
    );
  return (
    <div>
      {state === "offline" && (
        <p className={s.notice} role="alert">
          {so
            ? "Qiimahan waa qiyaas. Mar kale hubi intaadan dalban."
            : "Showing saved rates. Reconnect to confirm before ordering."}{" "}
          <button type="button" onClick={load}>
            {so ? "Hubi" : "Retry"}
          </button>
        </p>
      )}
      <div className={s.shortcuts}>
        {["Hargeisa", "Berbera", "Burao", "Borama"]
          .filter((c) => cities.includes(c))
          .map((c) => (
            <button
              type="button"
              key={c}
              onClick={() => {
                if (city !== c) selectCity(c);
              }}
              aria-pressed={city === c}
            >
              {placeName(c, so)}
            </button>
          ))}
      </div>
      <div className={s.fields}>
        <label className={s.field}>
          {so ? "Magaalada" : "City or town"}
          <span>
            <select required value={city} onChange={(e) => selectCity(e.target.value)}>
              <option value="" disabled>
                {so ? "Dooro magaalada" : "Choose a city"}
              </option>
              {cities.map((name) => (
                <option key={name} value={name}>
                  {placeName(name, so)}
                </option>
              ))}
            </select>
            <ChevronDown size={17} />
          </span>
        </label>
        {city && districts.some((z) => z.district) && (
          <label className={s.field}>
            {so ? "Degmada ama xaafadda" : "District or area"}
            <span>
              <select required value={zone?.id ?? ""} onChange={(e) => choose(e.target.value)}>
                <option value="" disabled>
                  {so ? "Dooro xaafadda" : "Choose an area"}
                </option>
                {districts.map((z) => (
                  <option key={z.id} value={z.id}>
                    {placeName(z.district || "Other area", so)}
                  </option>
                ))}
              </select>
              <ChevronDown size={17} />
            </span>
          </label>
        )}
        {zone?.id === "other" && (
          <label className={s.field}>
            {so ? "Magaca magaalada" : "Town name"}
            <input
              required
              value={custom}
              minLength={2}
              maxLength={100}
              autoComplete="address-level2"
              placeholder={so ? "Qor magaca" : "Enter your town"}
              onChange={(e) => choose("other", e.target.value)}
            />
          </label>
        )}
      </div>
      <div aria-live="polite">
        {zone && (
          <div className={s.rate} key={zone.id}>
            <div>
              <span>
                {zone.fee === null ? <MapPin size={18} /> : <Truck size={18} />}
                {so ? "Gaadhsiinta" : "Delivery fee"}
              </span>
              <strong>
                {zone.fee === null
                  ? so
                    ? "Waan kuu xaqiijinaynaa"
                    : "Quote required"
                  : zone.fee === 0
                    ? so
                      ? "Bilaash"
                      : "Free"
                    : usd(zone.fee)}
              </strong>
            </div>
            {zone.fee === null && (
              <p>
                {so
                  ? "Soo dir codsigaaga. Waan ku soo wacaynaa si aan u xaqiijinno gaadhsiinta iyo qiimaha ka hor intaadan bixin."
                  : "We’ll confirm your delivery fee before you pay."}
              </p>
            )}
            {zone.eta && <p>{zone.eta}</p>}
            {zone.id === "hargeisa-other-area" && (
              <p>
                {so
                  ? "Cinwaanka ku dar magaca xaafadda."
                  : "Include your neighborhood in the delivery address."}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function PickupNote({ address }: { address?: string }) {
  const so = useLanguage().language === "so";
  return (
    <div className={s.pickup}>
      <CheckCircle2 size={20} />
      <div>
        <strong>{so ? "Dukaanka ka qaado bilaash" : "Pick up at no charge"}</strong>
        <p>
          {address?.replace("Hargeisa", so ? "Hargeysa" : "Hargeisa") ||
            "Suuqa Hadhwanaag Mall, " + (so ? "Hargeysa" : "Hargeisa")}
        </p>
        <p>
          {so
            ? "Sug xaqiijinta dukaanka. Keen tixraaca dalabka markaad imanayso."
            : "Wait for the shop to confirm, then bring your order reference."}
        </p>
      </div>
    </div>
  );
}
