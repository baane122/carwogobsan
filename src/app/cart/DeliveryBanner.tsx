import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, MapPin, Store } from "lucide-react";
import s from "./cart.module.css";

function Motorcycle() {
  return (
    <svg viewBox="0 0 68 46" aria-hidden="true" className={s.bike}>
      <ellipse cx="33" cy="43" rx="32" ry="2" fill="#a98161" opacity=".2" />
      {[15, 52].map((x) => (
        <g key={x} transform={"translate(" + x + " 35)"}>
          <circle r="8" fill="#252322" />
          <circle r="5.5" fill="#fff8ea" />
          <path className={s.spokes} d="M0 -5V5M-5 0H5" stroke="#9a918d" strokeWidth={1.7} />
          <circle r="2" fill="#322e2a" />
        </g>
      ))}
      <path
        stroke="#262220"
        fill="none"
        strokeWidth="3"
        strokeLinecap="round"
        d="M15 35L28 31H41L48 26M52 35L43 16H38"
      />
      <g className={s.chassis}>
        <path
          fill="#c30c0a"
          d="M3 30Q7 21 17 22H29L35 30H42L39 19L46 18L51 25Q46 26 43 34H30L25 29Q13 24 3 30Z"
        />
        <path fill="#211e1e" d="M11 23Q14 19 28 21L32 25H14Z" />
        <path fill="#e0010c" d="M43 31Q48 21 60 29L60 31Q53 26 43 31" />
        <path fill="#1d1c22" d="M25 18L37 23L35 30L39 31L39 33H31L31 26L22 24Q18 23 21 18Z" />
        <rect x="2" y="8" width="17" height="14" rx="2" fill="#df0809" />
        <rect x="5" y="11" width="11" height="8" rx="2" fill="#fff" />
        <path d="M7 14H14L13 17H8ZM8 13H13M10 12H11" stroke="#d50704" strokeWidth=".9" fill="#e50706" />
        <path fill="#75432d" d="M29 4H36V10H32L31 14H25L27 8Z" />
        <path fill="#e3090d" d="M23 6A7 7 0 0 1 37 6L33 7V10H25Z" />
        <path d="M31 6H38" strokeWidth="2.5" stroke="#181717" strokeLinecap="round" />
        <path d="M20 21Q21 9 27 9L32 11L37 15L34 18L31 16L29 22Z" fill="#df0809" />
        <path d="M36 16L42 17" strokeWidth="3" strokeLinecap="round" stroke="#75432d" />
        <path d="M44 17L49 15V21L45 20" fill="#ffbf43" />
      </g>
    </svg>
  );
}

export function DeliveryBanner({ pickup, so }: { pickup: boolean; so: boolean }) {
  return (
    <div key={pickup ? "pickup" : "delivery"} className={s.banner}>
      <Image
        fill
        priority
        unoptimized
        src={pickup ? "/images/shop/tea.webp" : "/images/shop/rider.webp"}
        alt={pickup ? "" : so ? "Darawalka Carwo Gobsan" : "Carwo Gobsan motorcycle courier"}
      />
      <div className={s.copy}>
        {pickup ? (
          <Store size={24} color="#c80908" />
        ) : (
          <div className={s.route} aria-hidden="true">
            <Motorcycle />
            <MapPin className={s.pinEnd} size={18} />
          </div>
        )}
        <h2>
          {pickup
            ? so
              ? "Ka qaado dukaanka"
              : "Free store pickup"
            : so
              ? "Guriga ayaan kuu keenaynaa"
              : "To your doorstep"}
        </h2>
        <Link href={pickup ? "/contact" : "/track"}>
          {pickup ? (so ? "Eeg dukaanka" : "Store details") : so ? "La soco dalabka" : "Track a delivery"}{" "}
          <ArrowUpRight size={15} />
        </Link>
      </div>
    </div>
  );
}
