import { cache } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, Download, Info } from "lucide-react";
import { getSelection } from "@/lib/server/selection";
import SelectionPoster from "./SelectionPoster";
import s from "./selection.module.css";

type Props = { params: { code: string } };
const read = cache(async (code: string) => getSelection(code).catch(() => undefined));
const robots = { index: false, follow: false };
const photoPath = (code: string) => "/s/" + encodeURIComponent(code) + "/photo.jpg";
const usd = (cents: number) => "$" + (cents / 100).toFixed(2);
const amount = (row: { price: number; quantity: number }) => Math.round(row.price * 100) * row.quantity;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const selection = await read(params.code);
  if (!selection) return { robots, title: "Carwo Gobsan", openGraph: null };
  const { so, quote, items } = selection;
  const title =
    (quote ? (so ? "Codsi qiime" : "Quote request") : so ? "Codsi dalab" : "Order request") +
    " · Carwo Gobsan";
  const description = items.length
    ? items
        .slice(0, 4)
        .map((item) => item.quantity + " × " + item.name)
        .join(" · ")
        .slice(0, 180)
    : so
      ? "Alaabtan lama heli karo."
      : "These products are no longer available.";
  const url = "https://carwogobsan.com/s/" + encodeURIComponent(params.code);
  return {
    title,
    description,
    robots,
    openGraph: {
      siteName: "Carwo Gobsan",
      type: "website",
      title,
      description,
      url,
      images: items.length
        ? [{ url: url + "/photo.jpg", alt: title, width: 1200, height: 630, type: "image/jpeg" }]
        : [],
    },
  };
}

export default async function SelectionPage({ params }: Props) {
  const selection = await read(params.code);
  if (selection === null) notFound();
  if (!selection) {
    const so = params.code.startsWith("s");
    return (
      <article className={s.page} lang={so ? "so" : "en"}>
        <section className={s.list}>
          <h1>{so ? "Alaabta lama soo bandhigi karo hadda." : "We couldn’t load these products."}</h1>
          <a href={"/s/" + encodeURIComponent(params.code)} className={s.back}>
            {so ? "Mar kale isku day" : "Try again"} <ArrowUpRight size={16} />
          </a>
        </section>
      </article>
    );
  }
  const { so, quote, items, missing } = selection;
  const subtotal = items.reduce((sum, row) => sum + amount(row), 0);
  const photo = photoPath(params.code);
  return (
    <article className={s.page} lang={so ? "so" : "en"}>
      <SelectionPoster key={params.code} selection={selection} photo={photo} />
      <section className={s.list}>
        <header>
          <h1>{so ? "Alaabta la xushay" : "Shared selection"}</h1>
          {items.length > 0 && (
            <a href={photo} download={quote ? "Carwo-Gobsan-Quote.jpg" : "Carwo-Gobsan-Order.jpg"}>
              <Download size={16} aria-hidden />
              {so ? "Soo dejiso" : "Save image"}
            </a>
          )}
        </header>
        {(missing > 0 || items.length === 0) && (
          <p className={s.warning} role="status">
            {so
              ? "Qaar ka mid ah alaabta lama heli karo. Dukaanka ka hubi qiimaha."
              : items.length
                ? "Some products are no longer available. The subtotal includes only the items shown."
                : "The products in this selection are no longer available."}
          </p>
        )}
        {items.length > 0 ? (
          <>
            <ul>
              {items.map((row) => (
                <li key={row.id}>
                  <Link href={"/products/" + encodeURIComponent(row.id)} prefetch={false}>
                    <Image
                      src={row.image || "/images/shop/logo.webp"}
                      width={96}
                      height={96}
                      alt=""
                      unoptimized
                    />
                    <span>
                      <b>{row.name}</b>
                      <small>
                        {row.quantity} × {usd(Math.round(row.price * 100))}
                      </small>
                    </span>
                    <strong>{usd(amount(row))}</strong>
                    <ArrowUpRight size={16} aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
            <div className={s.total}>
              <span>{so ? "Wadarta alaabta" : "Subtotal"}</span>
              <strong>{usd(subtotal)}</strong>
            </div>
            <p className={s.note}>
              <Info size={16} aria-hidden />
              {so
                ? "Kuwani waa qiimayaasha hadda. Dukaanka ayaa xaqiijinaya helitaanka alaabta iyo kharashka keenista."
                : "Current prices exclude delivery. The shop will confirm availability and delivery fees."}
            </p>
          </>
        ) : (
          <Link className={s.back} href="/products">
            {so ? "Eeg dukaanka" : "Browse the shop"} <ArrowUpRight size={16} />
          </Link>
        )}
      </section>
    </article>
  );
}
