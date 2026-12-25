"use client";

import Image from "next/image";
import { CatalogImage } from "@/components/catalog-image";
import Link from "next/link";
import { ArrowRight, MapPin } from "lucide-react";
import { useLanguage } from "@/components/language-context";
import { useShop } from "@/lib/shop";
import s from "../info.module.css";

export default function AboutPage() {
  const so = useLanguage().language === "so";
  const { settings, categories } = useShop();
  return (
    <div className={"cg-width " + s.page}>
      <section className={s.feature}>
        <div className={s.intro}>
          <p className={s.kicker}>{so ? "Carwo Gobsan · Hargeysa" : "Carwo Gobsan · Hargeisa"}</p>
          <h1>
            {so ? (
              <>
                Dukaankayaga ilaa <em>miiskaaga.</em>
              </>
            ) : (
              <>
                From our shop to <em>your table.</em>
              </>
            )}
          </h1>
          <p>
            {so
              ? "Carwo Gobsan waa dukaan ku yaal Hargeysa. Waxa aad naga helaysaa digsiyada aad maalin kasta wax ku karsato, tarmuusyada shaaha iyo weelka aad martida u dhigto."
              : "Carwo Gobsan is a kitchenware shop in Hargeisa. We stock the pots you cook with every day, the flasks that keep your tea hot and the serving dishes you bring out for guests."}
          </p>
          <Link href="/products" className={s.primary}>
            {so ? "Eeg alaabta" : "Browse the shop"}
            <ArrowRight size={18} />
          </Link>
        </div>
        <div className={s.art}>
          <Image
            unoptimized
            priority
            fill
            src="/images/shop/tea.webp"
            alt={so ? "Tarmuusyo iyo koobab shaah" : "Tea flasks, cups and dates on a serving tray"}
          />
        </div>
      </section>
      <section className={s.split}>
        <div className={s.deliveryPic}>
          <Image
            unoptimized
            fill
            src="/images/shop/rider.webp"
            alt={so ? "Sawir muujinaya qof dalab geynaya" : "Illustration of a Carwo Gobsan delivery rider"}
          />
        </div>
        <div>
          <h2>
            {so ? (
              <>
                Soo qaado ama <em>ha laguu keeno.</em>
              </>
            ) : (
              <>
                Pick it up or <em>have it delivered.</em>
              </>
            )}
          </h2>
          <p>
            {so
              ? "Hargeysa gudaheeda si bilaash ah ayaannu kuugu keenaynaa. Haddii aad joogto magaalo kale oo Somaliland ah, dooro magaalada si aad u aragto kharashka ama u codsato qiime."
              : "Delivery is free within Hargeisa. Elsewhere in Somaliland, select your town to check the fee or ask for a quote."}
          </p>
          <Link className={s.lineLink} href="/cart#delivery">
            {so ? "Hubi kharashka keenista" : "Check delivery prices"}
            <ArrowRight size={18} />
          </Link>
          <Link className={s.lineLink} href="/contact">
            <MapPin size={18} />
            {settings.address || (so ? "Suuqa Hadhwanaag Mall, Hargeysa" : "Suuqa Hadhwanaag Mall, Hargeisa")}
            <ArrowRight size={18} />
          </Link>
        </div>
      </section>
      {categories.length > 0 && (
        <section className={s.favorites}>
          <h2>{so ? "Eeg qaybaha" : "Browse the collections"}</h2>
          <div>
            {categories
              .filter((c) => c.image)
              .slice(0, 4)
              .map((c) => (
                <Link key={c.id} href={"/products?category=" + encodeURIComponent(c.slug)}>
                  <CatalogImage alt="" width={72} height={72} src={c.image} />
                  <span>{so ? c.name_so : c.name_en}</span>
                  <ArrowRight size={16} />
                </Link>
              ))}
          </div>
        </section>
      )}
    </div>
  );
}
