"use client";

import { useEffect, useRef, useState } from "react";
import { LocateFixed, OctagonX, Navigation2 } from "lucide-react";
import { denied, request, type Trip } from "./api";
import s from "./tracking.module.css";

type Props = {
  token: string;
  trip: Trip;
  so: boolean;
  update: (data: Trip) => void;
  close: () => void;
};

export default function RiderControls({ token, trip, so, update, close }: Props) {
  const [sharing, setSharing] = useState(false);
  const [ending, setEnding] = useState(false);
  const [error, setError] = useState("");
  const [minutes, setMinutes] = useState("");
  const [waiting, setWaiting] = useState(false);
  const watch = useRef<number | null>(null);
  const posting = useRef<AbortController>();
  const pendingEta = useRef<number | null | undefined>(undefined);
  const last = useRef(0);
  const active = useRef(false);

  function halt() {
    active.current = false;
    if (watch.current !== null) navigator.geolocation.clearWatch(watch.current);
    watch.current = null;
    posting.current?.abort();
    posting.current = undefined;
    last.current = 0;
  }
  useEffect(() => {
    const onExit = () => {
      halt();
      setSharing(false);
      setWaiting(false);
    };
    window.addEventListener("pagehide", onExit);
    return () => {
      halt();
      window.removeEventListener("pagehide", onExit);
    };
  }, []);

  const permission = so
    ? "Oggolow GPS-ka boggan oo isku day mar kale."
    : "Allow location access for this site and try again.";
  const unavailable = so
    ? "GPS lama helin. Hubi goobta taleefanka."
    : "No GPS fix. Check your device’s location settings.";
  const disconnected = so
    ? "Goobta lama dirin. Hubi internetka oo isku day mar kale."
    : "Location wasn’t sent. Check your connection and try again.";

  function pause() {
    halt();
    setSharing(false);
    setWaiting(false);
  }

  function begin() {
    if (!navigator.geolocation || !window.isSecureContext) {
      setError(unavailable);
      return;
    }
    halt();
    active.current = true;
    setSharing(true);
    setError("");
    setWaiting(true);

    watch.current = navigator.geolocation.watchPosition(
      async (position) => {
        if (!active.current || posting.current || Date.now() - last.current < 12000) return;
        const { latitude: lat, longitude: lng, accuracy } = position.coords;
        if (Date.now() - position.timestamp > 30000 || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
        const controller = new AbortController();
        posting.current = controller;
        const timeout = setTimeout(() => controller.abort(), 12000);
        last.current = Date.now();
        try {
          const result = await request<Trip>(
            token,
            {
              lat,
              lng,
              accuracy: Number.isFinite(accuracy) ? Math.round(accuracy) : null,
              ...(pendingEta.current !== undefined ? { eta_minutes: pendingEta.current } : {}),
            },
            controller.signal,
          );
          if (!active.current || posting.current !== controller) return;
          pendingEta.current = undefined;
          setWaiting(false);
          setError("");
          update(result);
        } catch (e) {
          if (!active.current || posting.current !== controller) return;
          if (denied(e)) {
            pause();
            close();
            return;
          }
          pause();
          setError(disconnected);
        } finally {
          clearTimeout(timeout);
          if (posting.current === controller) posting.current = undefined;
        }
      },
      (e) => {
        if (!active.current) return;
        pause();
        setError(e.code === 1 ? permission : unavailable);
      },
      { enableHighAccuracy: true, timeout: 25000, maximumAge: 5000 },
    );
  }

  async function end() {
    if (
      !window.confirm(
        so
          ? "Jooji wadaagista oo xidh xidhiidhkan? Mar kale waxaad u baahan doontaa mid cusub."
          : "End location sharing and revoke this link? To restart, dispatch must send a new link.",
      )
    )
      return;
    pause();
    setEnding(true);
    try {
      await request(token, { stop: true });
      close();
    } catch (e) {
      if (denied(e)) close();
      else
        setError(
          so
            ? "GPS-ka waa la hakiyey. Isku day mar kale si aad u xidho xidhiidhka."
            : "GPS paused. Try again to revoke the link and stop access to the last location.",
        );
    } finally {
      setEnding(false);
    }
  }

  return (
    <div className={s.controls}>
      <h2 aria-live="polite">
        {sharing && !waiting
          ? so
            ? "GPS-ka waa la wadaagayaa"
            : "GPS sharing is on"
          : so
            ? "Goobtaada la wadaag"
            : "Share your location"}
      </h2>
      <p>
        {sharing && !waiting
          ? so
            ? "Bogga fur inta aad waddo dalabka. Jooji markaad dhamayso."
            : "Keep this page open during delivery. Stop sharing when the trip ends."
          : so
            ? "Markaad bilowdo, macmiilku wuxuu arki karaa goobtaada. Boggan fur inta aad waddo dalabka."
            : "Starting shares your GPS location with this customer. Keep the page open during delivery."}
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          pendingEta.current = minutes ? Number(minutes) : sharing ? null : undefined;
          begin();
        }}
      >
        <label>
          {so ? "Daqiiqadaha kuu hadhay (ikhtiyaari)" : "Minutes to arrival (optional)"}
          <input
            min="1"
            max="720"
            type="number"
            step="1"
            placeholder={so ? "Lama cayimin" : "No estimate"}
            inputMode="numeric"
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
          />
        </label>
        <button className={s.primary} disabled={ending || waiting}>
          <LocateFixed size={19} />
          {sharing
            ? so
              ? "Cusboonaysii waqtiga"
              : "Update estimate"
            : so
              ? "Bilow wadaagista GPS-ka"
              : "Start GPS sharing"}
        </button>
      </form>
      {waiting && <p role="status">{so ? "Raadinaya GPS-ka…" : "Finding your location…"}</p>}
      {error && (
        <p className={s.warning} role="alert">
          {error}
        </p>
      )}
      {(trip.driver || sharing || error) && (
        <button disabled={ending} className={s.stop} onClick={end}>
          <OctagonX size={18} />
          {so ? "Jooji oo xidh xidhiidhka" : "Stop sharing and revoke link"}
        </button>
      )}
      <small>
        {so
          ? "Xidhista boggu waxay joojinaysaa cusboonaysiinta. Jooji wadaagista si looga saaro goobtii u dambaysay."
          : "Closing the page pauses updates. Stop sharing to revoke the link for the last location."}
      </small>
      {trip.destination && (
        <a
          className={s.directions}
          target="_blank"
          rel="noopener noreferrer"
          href={`https://www.google.com/maps/dir/?api=1&destination=${trip.destination.lat},${trip.destination.lng}`}
        >
          <Navigation2 size={16} />
          {so ? "Ka eeg Google Maps" : "Open destination in Google Maps"}
        </a>
      )}
    </div>
  );
}
