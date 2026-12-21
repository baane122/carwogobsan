"use client";

import Image from "next/image";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronRight,
  Clock3,
  Globe2,
  MessageCircle,
  RefreshCw,
  Store,
  Trash2,
  MapPin,
} from "lucide-react";
import { useLanguage } from "@/components/language-context";
import { useShop } from "@/lib/shop";
import { whatsappLink } from "@/lib/delivery";
import { denied, finished, request, type Trip } from "./api";
import s from "./tracking.module.css";

const RiderControls = dynamic(() => import("./rider-controls"), {
  ssr: false,
  loading: () => <div className={s.loading} aria-busy />,
});
const MapView = dynamic(() => import("./map"), {
  ssr: false,
  loading: () => <div className={s.map} aria-busy />,
});
type Recent = { id: string; token: string; created_at: string };
const ref = (id: string) => "#" + id.slice(0, 8).toUpperCase();
const valid = (token: string) => /^[a-zA-Z0-9_.~-]{8,2048}$/.test(token);

function Hero({ so }: { so: boolean }) {
  return (
    <div className={s.hero}>
      <Image
        src="/images/shop/rider.webp"
        alt={so ? "Darawalka Carwo Gobsan" : "Carwo Gobsan delivery rider"}
        fill
        priority
        unoptimized
      />
    </div>
  );
}

export function Tracking({ rider }: { rider: boolean }) {
  const { language, setLanguage } = useLanguage();
  const so = language === "so";
  const [token, setToken] = useState<string | null>(null);
  useEffect(() => {
    const read = () => setToken(location.hash.slice(1));
    read();
    window.addEventListener("hashchange", read);
    window.addEventListener("popstate", read);
    return () => {
      window.removeEventListener("hashchange", read);
      window.removeEventListener("popstate", read);
    };
  }, []);
  return (
    <div className={s.page}>
      {rider && (
        <div className={s.mast}>
          <Image
            src="/images/shop/wordmark.webp"
            alt="Carwo Gobsan"
            width={148}
            height={37}
            priority
            unoptimized
          />
          <button onClick={() => setLanguage(so ? "en" : "so")}>
            <Globe2 size={18} />
            {so ? "EN" : "SO"}
          </button>
        </div>
      )}
      {token === null ? (
        <div className={s.loading} aria-busy />
      ) : token ? (
        <Order key={token} token={token} rider={rider} so={so} />
      ) : (
        <Landing rider={rider} so={so} />
      )}
    </div>
  );
}

function Help({ so, id }: { so: boolean; id?: string }) {
  const { settings } = useShop();
  const msg = so
    ? "Salaan Carwo Gobsan! Waxaan rabaa inaan hubiyo dalabkayga."
    : "Hi Carwo Gobsan, could you check my order?";
  return (
    <a
      className={s.contact}
      href={whatsappLink(msg + (id ? " " + ref(id) : ""), settings?.whatsapp)}
      target="_blank"
      rel="noopener noreferrer"
    >
      <MessageCircle size={19} />
      {so ? "La xidhiidh dukaanka" : "Contact the shop"}
      <ArrowRight size={16} />
    </a>
  );
}

function Landing({ so, rider }: { so: boolean; rider: boolean }) {
  const [history, setHistory] = useState<Recent[]>([]);
  useEffect(() => {
    if (rider) return;
    try {
      const rows = JSON.parse(localStorage.getItem("cg-tracking") || "[]");
      if (Array.isArray(rows))
        setHistory(
          rows
            .filter((row) => typeof row?.id === "string" && typeof row.token === "string" && valid(row.token))
            .slice(0, 10),
        );
    } catch {}
  }, [rider]);
  function remove(token: string) {
    const next = history.filter((row) => row.token !== token);
    try {
      localStorage.setItem("cg-tracking", JSON.stringify(next));
      setHistory(next);
    } catch {}
  }
  return (
    <div className={s.split + " " + s.landing}>
      <Hero so={so} />
      <div className={s.column}>
        <div className={s.kicker}>
          <MapPin size={15} />
          Carwo Gobsan · {so ? "Hargeysa" : "Hargeisa"}
        </div>
        <h1>
          {rider
            ? so
              ? "Bogga darawalka"
              : "Rider dispatch"
            : so
              ? "La soco dalabkaaga"
              : "Track your order"}
        </h1>
        <p>
          {rider
            ? so
              ? "Fur xidhiidhka gaarka ah ee dukaanku kuu soo diray."
              : "Open the private rider link sent by dispatch."
            : so
              ? "Fur xidhiidhka raadraaca ee rasiidhkaaga."
              : "Open the private tracking link on your receipt to see your delivery."}
        </p>
        {!rider && history.length > 0 && (
          <div className={s.recent}>
            <h2>{so ? "Ku kaydsan qalabkan" : "Saved on this device"}</h2>
            {history.map((row) => (
              <div key={row.token}>
                <a href={"#" + row.token}>
                  {ref(row.id)}{" "}
                  <span>
                    {Number.isFinite(Date.parse(row.created_at)) &&
                      new Date(row.created_at).toLocaleDateString("en-GB", {
                        day: "numeric",
                        month: "short",
                      })}
                  </span>
                  <ChevronRight size={17} />
                </a>
                <button
                  aria-label={(so ? "Ka saar " : "Remove ") + ref(row.id)}
                  onClick={() => remove(row.token)}
                >
                  <Trash2 size={17} />
                </button>
              </div>
            ))}
          </div>
        )}
        {!rider && (
          <div className={s.pickup}>
            <Store size={23} />
            <div>
              <h2>{so ? "Dukaanka kala bax" : "Store pickup"}</h2>
              <p>
                {so
                  ? "Sug inta dukaanku xaqiijinayo. Tus shaqaalaha lambarka dalabkaaga markaad timaaddo."
                  : "Wait for the shop to confirm pickup, then show your order reference when you arrive."}
              </p>
              <Link className={s.options} href="/cart#delivery">
                {so ? "Keenis ama soo qaadasho" : "Delivery & pickup options"}
                <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        )}
        <Help so={so} />
      </div>
    </div>
  );
}

function Order({ token, rider, so }: { token: string; rider: boolean; so: boolean }) {
  const [trip, setTrip] = useState<Trip>();
  const [closed, setClosed] = useState(!valid(token));
  const [stopped, setStopped] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [loading, setLoading] = useState(false);
  const [now, setNow] = useState(Date.now);
  const inflight = useRef<AbortController>();
  const closedOrder = !!trip && finished(trip);
  const expired = !!trip && Date.parse(trip.expires_at) <= now;
  const update = useCallback(
    (data: Trip) => {
      if (data.role !== (rider ? "driver" : "customer")) {
        setClosed(true);
        return;
      }
      setTrip(data);
      setNow(Date.now());
      setUnavailable(false);
    },
    [rider],
  );

  const refresh = useCallback(async () => {
    if (inflight.current || closed || expired || stopped || document.hidden) return;
    const ac = new AbortController();
    inflight.current = ac;
    const timeout = setTimeout(() => ac.abort(), 12000);
    setLoading(true);
    try {
      const data = await request<Trip>(token, undefined, ac.signal);
      if (inflight.current === ac) update(data);
    } catch (e) {
      if (inflight.current !== ac) return;
      if (denied(e)) setClosed(true);
      else setUnavailable(true);
    } finally {
      clearTimeout(timeout);
      if (inflight.current === ac) {
        inflight.current = undefined;
        setLoading(false);
      }
    }
  }, [token, closed, expired, stopped, update]);

  useEffect(() => {
    if (closed || expired || stopped || closedOrder) return;
    void refresh();
    const poll = setInterval(refresh, 15000);
    const tick = setInterval(() => {
      if (!document.hidden) setNow(Date.now());
    }, 5000);
    window.addEventListener("online", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(poll);
      clearInterval(tick);
      inflight.current?.abort();
      inflight.current = undefined;
      window.removeEventListener("online", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [refresh, closed, expired, stopped, closedOrder]);

  if (closed || expired || stopped)
    return (
      <div className={s.notice}>
        <h1>
          {stopped
            ? so
              ? "Wadaagista waa la joojiyey"
              : "Sharing stopped"
            : so
              ? "Xidhiidhkan ma shaqaynayo"
              : "This link is unavailable"}
        </h1>
        <p>{so ? "Dukaanka ka codso xidhiidh cusub." : "Ask the shop for a fresh tracking link."}</p>
        <Help so={so} />
      </div>
    );
  if (!trip)
    return unavailable ? (
      <div className={s.notice}>
        <h1>{so ? "Xogta lama helin" : "Tracking unavailable"}</h1>
        <p>{so ? "Hubi internetka oo isku day mar kale." : "Check your connection or contact the shop."}</p>
        <button className={s.primary} onClick={refresh} disabled={loading}>
          <RefreshCw size={17} />
          {so ? "Isku day mar kale" : "Try again"}
        </button>
        <Help so={so} />
      </div>
    ) : (
      <div className={s.loading} aria-busy />
    );

  const stages = so
    ? ["Waa la helay", "Waa la xaqiijiyey", "Waa la diyaarinayaa", "Wuu soo socdaa", "Waa la geeyey"]
    : ["Order received", "Confirmed", "Preparing your order", "Out for delivery", "Delivered"];
  const index = ["pending", "confirmed", "processing", "shipped", "delivered"].indexOf(trip.status);
  const headline = index < 0 ? (so ? "Waa la joojiyey" : "Order cancelled") : stages[index];
  const driver = closedOrder || !trip.active ? null : trip.driver;
  const destination = closedOrder ? null : trip.destination;
  const age = driver ? Math.max(0, Math.floor((now - Date.parse(driver.updated_at)) / 1000)) : 0;
  const stale = age >= 120 || unavailable;
  const since =
    age < 60
      ? so
        ? "Hadda"
        : "Just now"
      : age < 3600
        ? so
          ? Math.floor(age / 60) + " daqiiqo ka hor"
          : Math.floor(age / 60) + " min ago"
        : so
          ? Math.floor(age / 3600) + " saacadood ka hor"
          : Math.floor(age / 3600) + " h ago";
  const eta = !unavailable && trip.eta_minutes != null && trip.eta_minutes > 0 ? trip.eta_minutes : null;

  return (
    <>
      <div className={s.line}>
        <div>
          <span>
            {rider ? (so ? "Darawal" : "Rider") : so ? "Dalab" : "Order"} {ref(trip.order_id)}
          </span>
          <h1 aria-live="polite">{headline}</h1>
        </div>
        {!closedOrder && (
          <button disabled={loading} aria-label={so ? "Cusboonaysii" : "Refresh tracking"} onClick={refresh}>
            <RefreshCw size={19} />
          </button>
        )}
      </div>
      {unavailable && (
        <p role="alert" className={s.warning}>
          {so
            ? "Xogtu ma cusboona. Hubi internetka."
            : "Updates interrupted. Showing the last available details."}
        </p>
      )}
      <div className={s.split}>
        <div className={s.visual}>
          {driver || destination ? (
            <MapView driver={driver} destination={destination} stale={stale} so={so} />
          ) : (
            <Hero so={so} />
          )}
          {(driver || destination) && (
            <div className={s.legend}>
              {driver && (
                <span className={stale ? s.old : s.live}>
                  {stale ? (so ? "Goobtii u dambaysay" : "Last known") : so ? "Darawalka" : "Rider"} · {since}
                </span>
              )}
              {destination && (
                <span>
                  <MapPin size={14} />
                  {so ? "Goobta keenista" : "Destination"}
                </span>
              )}
            </div>
          )}
        </div>
        <div className={s.column}>
          {rider && trip.active && !closedOrder && (
            <RiderControls token={token} trip={trip} so={so} update={update} close={() => setStopped(true)} />
          )}
          {rider && !trip.active && (
            <p>{so ? "Dukaanka ka codso xidhiidh cusub." : "Ask dispatch for a new rider link."}</p>
          )}
          {!closedOrder && (
            <div className={s.arrival}>
              <Clock3 size={22} />
              <div>
                <h2>
                  {eta
                    ? so
                      ? "Qiyaastii " + eta + " daqiiqo"
                      : "About " + eta + " min to arrival"
                    : so
                      ? "Waqtiga weli lama xaqiijin"
                      : "Arrival time pending"}
                </h2>
                <p>
                  {driver
                    ? stale
                      ? so
                        ? "Sug cusboonaysiinta goobta."
                        : "Waiting for a fresh GPS update."
                      : so
                        ? "Goobta waxaa bixiyey GPS-ka darawalka."
                        : "Location from the rider’s GPS."
                    : so
                      ? "Goobta darawalka ayaa soo muuqanaysa marka la wadaago."
                      : "The rider’s location will appear once shared."}
                </p>
              </div>
            </div>
          )}
          {!rider && index >= 0 && (
            <ol className={s.steps}>
              {stages.map((label, i) => (
                <li
                  key={i}
                  aria-current={i === index ? "step" : undefined}
                  className={i <= index ? s.done : undefined}
                >
                  <span>
                    {(i < index || (i === 4 && index === 4)) && <Check size={13} strokeWidth={3} />}
                  </span>
                  {label}
                </li>
              ))}
            </ol>
          )}
          {rider && trip.expires_at && (
            <p>
              {so ? "Xidhiidhku wuxuu dhacayaa " : "Link expires at "}
              {new Date(trip.expires_at).toLocaleTimeString("en-GB", {
                hour: "2-digit",
                minute: "2-digit",
                timeZone: "Africa/Mogadishu",
              })}{" "}
              EAT
            </p>
          )}
          <Help so={so} id={trip.order_id} />
          {!rider && (
            <a className={s.other} href="/track">
              {so ? "Dalabyada kale" : "Other orders"}
            </a>
          )}
        </div>
      </div>
    </>
  );
}
