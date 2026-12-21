"use client";

import Image from "next/image";
import Link from "next/link";
import { Home, ArrowLeft, ArrowUpRight } from "lucide-react";
import { useLanguage } from "@/components/language-context";
import { useShop } from "@/lib/shop";
import s from "./info.module.css";

export default function NotFound() {
  const so = useLanguage().language === "so";
  const { categories } = useShop();

  return (
    <section className={"cg-width " + s.recovery}>
      <div>
        <div className={s.code} aria-label="404">
          4<Image priority unoptimized width={124} height={124} src="/images/shop/13.webp" alt="" />4
        </div>
        <h1>{so ? "Boggan lama helin." : "Page not found."}</h1>
        <p>
          {so
            ? "Ka raadi alaabta dukaanka ama ku noqo boggii hore."
            : "Browse the shop or return to the previous page."}
        </p>
        <nav>
          <Link href="/products">
            {so ? "Eeg alaabta" : "Shop all products"}
            <ArrowUpRight size={18} />
          </Link>
          <button
            onClick={() => (window.history.length > 1 ? window.history.back() : window.location.assign("/"))}
          >
            <ArrowLeft size={17} />
            {so ? "Dib u noqo" : "Go back"}
          </button>
        </nav>
        <div className={s.suggest}>
          <Link href="/">
            <Home size={16} />
            {so ? "Hoyga" : "Home"}
          </Link>
          {categories.slice(0, 3).map((c) => (
            <Link href={"/products?category=" + encodeURIComponent(c.slug)} key={c.id}>
              {so ? c.name_so : c.name_en}
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
