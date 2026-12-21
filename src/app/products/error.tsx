"use client";

import Link from "next/link";
import { useLanguage } from "@/components/language-context";
import s from "@/components/catalog/catalog.module.css";

export default function ProductsError({ reset }: { reset: () => void }) {
  const so = useLanguage().language === "so";
  return (
    <div className={s.page}>
      <div className={s.empty} role="alert">
        <h2>{so ? "Alaabta lama soo bandhigi karo" : "We couldn’t load these items"}</h2>
        <p>
          <Link href="/">{so ? "Bogga hore" : "Go home"}</Link>
        </p>
        <button className={s.primary} onClick={reset}>
          {so ? "Mar kale isku day" : "Try again"}
        </button>
      </div>
    </div>
  );
}
