"use client";

import { useState } from "react";
import { LocateFixed, MapPin } from "lucide-react";
import { useLanguage } from "@/components/language-context";
import s from "./cart.module.css";

export type Pin = {
  lat: number;
  lng: number;
  accuracy: number;
};

export function DeliveryPin({ pin, onChange }: { pin?: Pin; onChange: (pin?: Pin) => void }) {
  const so = useLanguage().language === "so";
  const [preview, setPreview] = useState<Pin>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const point = pin || preview;

  function locate() {
    setFailed(false);
    if (!navigator.geolocation || !window.isSecureContext) {
      setFailed(true);
      return;
    }
    setBusy(true);
    setPreview(undefined);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setPreview({
          lat: Number(coords.latitude.toFixed(5)),
          lng: Number(coords.longitude.toFixed(5)),
          accuracy: Math.ceil(coords.accuracy),
        });
        setBusy(false);
      },
      () => {
        setFailed(true);
        setBusy(false);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    );
  }

  return (
    <div className={s.pin} aria-live="polite">
      {!point && (
        <button type="button" onClick={locate} disabled={busy}>
          <LocateFixed size={18} />
          {busy
            ? so
              ? "Goobta waa la raadinayaa…"
              : "Locating…"
            : so
              ? "Hel goobtayda hadda"
              : "Use current location"}
        </button>
      )}
      {failed ? (
        <p>
          {so
            ? "Goobta lama helin. Cinwaankaaga oo keliya ayaad ku dalban kartaa."
            : "Location unavailable. You can still order using just your address."}
        </p>
      ) : !point ? (
        <p>
          {so
            ? "Waa ikhtiyaari. Haddii aad oggolaato, goobtan waxa arki doona dukaanka iyo darawalka dalabkan."
            : "Optional. Confirm a pin to share it with the store and this order’s rider."}
        </p>
      ) : (
        <>
          <strong>
            <MapPin size={17} />
            {pin
              ? so
                ? "Goobta waa lagu daray"
                : "Pin attached"
              : so
                ? "Halkan ma laguu keenayaa?"
                : "Deliver here?"}
          </strong>
          <p>
            {point.lat}, {point.lng} · ±{point.accuracy} m
          </p>
          {point.accuracy > 100 && (
            <p>
              {so
                ? "Goobtani waa qiyaas. Hubi cinwaanka."
                : "Low accuracy. Double-check your written address."}
            </p>
          )}
          <div>
            {!pin && (
              <button type="button" onClick={() => onChange(point)}>
                {so ? "Ku dar goobta" : "Attach pin"}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setPreview(undefined);
                onChange(undefined);
              }}
            >
              {pin ? (so ? "Ka saar" : "Remove pin") : so ? "Ka noqo" : "Cancel"}
            </button>
          </div>
          {pin && (
            <p>
              {so
                ? "Goobta waxa heli doona dukaanka iyo darawalka markaad dalabka dirto."
                : "Shared with the shop and rider only when you place this order here."}
            </p>
          )}
        </>
      )}
    </div>
  );
}
