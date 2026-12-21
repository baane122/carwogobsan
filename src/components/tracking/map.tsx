"use client";

import { memo, useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { LocateFixed } from "lucide-react";
import type { Point, Trip } from "./api";
import s from "./tracking.module.css";

type Props = { driver: Trip["driver"]; destination: Point | null; stale: boolean; so: boolean };

function fit(map: L.Map, driver: Point | null, destination: Point | null) {
  const points = [driver, destination].filter((p): p is Point => !!p);
  if (points.length)
    map.fitBounds(L.latLngBounds(points), { padding: [42, 42], maxZoom: 16, animate: false });
}

function TrackingMap({ driver, destination, stale, so }: Props) {
  const area = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map>();
  const pins = useRef<L.LayerGroup>();
  const [offline, setOffline] = useState(false);
  const label = so ? "Khariidadda gaadhsiinta" : "Delivery map";

  useEffect(() => {
    if (!area.current) return;
    const instance = L.map(area.current, {
      scrollWheelZoom: false,
      zoomControl: false,
      zoomAnimation: false,
      fadeAnimation: false,
    });
    map.current = instance;
    pins.current = L.layerGroup().addTo(instance);
    L.control.zoom({ position: "topleft" }).addTo(instance);
    instance.attributionControl.setPrefix(false);
    L.tileLayer(process.env.NEXT_PUBLIC_MAP_TILE_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      updateWhenIdle: true,
      keepBuffer: 1,
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
    })
      .on("tileerror", () => setOffline(true))
      .on("tileload", () => setOffline(false))
      .addTo(instance);
    const observer = new ResizeObserver(() => instance.invalidateSize());
    observer.observe(area.current);
    return () => {
      observer.disconnect();
      instance.remove();
      map.current = undefined;
      pins.current = undefined;
    };
  }, []);

  const hasDriver = !!driver;
  const hasDestination = !!destination;
  const lastLayout = useRef("");
  useEffect(() => {
    const instance = map.current;
    const layer = pins.current;
    if (!instance || !layer) return;
    layer.clearLayers();
    const layout = String(hasDriver) + String(hasDestination);
    if (lastLayout.current !== layout || instance.getZoom() === undefined) {
      fit(instance, driver, destination);
      lastLayout.current = layout;
    }
    if (destination) {
      const title = so ? "Goobta keenista" : "Delivery point";
      L.marker(destination, {
        title,
        alt: title,
        icon: L.divIcon({
          className: s.destinationPin,
          html: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="2"><path d="M3 10 12 3 21 10V21H15V14H9V21H3Z"/></svg>',
          iconSize: [34, 34],
        }),
      })
        .bindTooltip(title)
        .addTo(layer);
    }
    if (driver) {
      const title = stale
        ? so
          ? "Goobtii ugu dambeysay"
          : "Last known location"
        : so
          ? "Darawalka"
          : "Rider";
      if (driver.accuracy && driver.accuracy < 2000)
        L.circle(driver, {
          radius: driver.accuracy,
          color: "#c70000",
          fillOpacity: 0.07,
          weight: 1,
          opacity: 0.35,
        }).addTo(layer);
      L.marker(driver, {
        title,
        alt: title,
        icon: L.divIcon({
          className: stale ? s.oldPin : s.riderPin,
          html: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><path d="M4 12h6l3 4H7M17 16l-4-11h-3M13 8h5M3 9h6"/><circle cx="5" cy="17" r="3"/><circle cx="18" cy="17" r="3"/></svg>',
          iconSize: [38, 38],
        }),
      })
        .bindTooltip(title)
        .addTo(layer);
    }
  }, [driver, destination, stale, so, hasDriver, hasDestination]);

  return (
    <div className={s.map}>
      <div ref={area} role="region" aria-label={label} className={s.mapArea} />
      <button
        className={s.recenter}
        aria-label={so ? "Dib u dhex dhig" : "Recenter map"}
        onClick={() => {
          if (map.current) fit(map.current, driver, destination);
        }}
      >
        <LocateFixed size={20} />
      </button>
      {offline && (
        <span className={s.mapError}>{so ? "Khariidadda waa la waayey" : "Map tiles unavailable"}</span>
      )}
    </div>
  );
}

// A new GPS timestamp alone should not rebuild the markers or close tooltips.
export default memo(
  TrackingMap,
  (a, b) =>
    a.driver?.lat === b.driver?.lat &&
    a.driver?.lng === b.driver?.lng &&
    a.driver?.accuracy === b.driver?.accuracy &&
    a.destination?.lat === b.destination?.lat &&
    a.destination?.lng === b.destination?.lng &&
    a.stale === b.stale &&
    a.so === b.so,
);
