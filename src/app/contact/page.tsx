"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Clock3, Mail, MapPin, Phone, Store } from "lucide-react";
import { useLanguage } from "@/components/language-context";
import { WhatsAppIcon } from "@/components/storefront";
import { whatsappLink } from "@/lib/delivery";
import { useShop } from "@/lib/shop";
import s from "../info.module.css";

export default function ContactPage() {
  const so = useLanguage().language === "so";
  const { settings } = useShop();
  const phone = settings.phone || "+252633800999";
  const address = settings.address || "Suuqa Hadhwanaag Mall, Hargeisa";
  const hours = settings.hours || "Sat–Thu 8am–8pm, Fri closed";
  const whatsapp = whatsappLink(
    so
      ? "Salaan Carwo Gobsan, waxaan su’aal ka qabaa alaabta dukaanka."
      : "Hi Carwo Gobsan, I have a question about the shop.",
    settings.whatsapp,
  );
  return (
    <div className={"cg-width " + s.page}>
      <div className={s.contact}>
        <section>
          <p className={s.kicker}>{so ? "Carwo Gobsan · Hargeysa" : "Carwo Gobsan · Hargeisa"}</p>
          <h1>
            {so ? (
              <>
                Nala soo <em>xidhiidh.</em>
              </>
            ) : (
              <>
                Get in <em>touch.</em>
              </>
            )}
          </h1>
          <p>
            {so
              ? "Ma doonaysaa inaad ogaato cabbirka digsi, waxa ku jira xidhmo ama halka dalabkaagu marayo? Fariin noo soo dir."
              : "Checking a pot size, what’s in a set or where your delivery is? Send us a message."}
          </p>
          <a className={s.primary + " " + s.chat} href={whatsapp} target="_blank" rel="noreferrer">
            <WhatsAppIcon size={20} />
            {so ? "WhatsApp nagala hadal" : "Chat on WhatsApp"}
          </a>
          <div className={s.contacts}>
            <a className={s.lineLink} href={"tel:" + phone.replace(/[^+0-9]/g, "")}>
              <Phone size={18} />
              {phone === "+252633800999" ? "+252 63 3800999" : phone}
              <ArrowUpRight size={17} />
            </a>
            <a className={s.lineLink} href="mailto:info@carwogobsan.com">
              <Mail size={18} />
              info@carwogobsan.com
              <ArrowUpRight size={17} />
            </a>
            <a
              className={s.lineLink}
              href="https://www.facebook.com/gobsan01"
              target="_blank"
              rel="noreferrer"
            >
              <Store size={18} />
              Facebook · @gobsan01
              <ArrowUpRight size={17} />
            </a>
          </div>
        </section>
        <section className={s.visit}>
          <div className={s.contactPic}>
            <Image
              fill
              unoptimized
              src="/images/shop/collection.webp"
              alt={so ? "Digsiyo cascas" : "Red cookware on a kitchen counter"}
            />
          </div>
          <div>
            <h2>{so ? "Soo booqo dukaanka" : "Visit the shop"}</h2>
            <p>
              <MapPin size={18} />
              {so ? address.replace("Hargeisa", "Hargeysa") : address}
            </p>
            <p>
              <Clock3 size={18} />
              {so && hours === "Sat–Thu 8am–8pm, Fri closed"
                ? "Sabti ilaa Khamiis, 8 subaxnimo ilaa 8 fiidnimo. Jimcaha waa xidhan yahay."
                : hours}
            </p>
            <a
              className={s.lineLink}
              href={"https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(address)}
              target="_blank"
              rel="noreferrer"
            >
              {so ? "Ka eeg Google Maps" : "Find us on Google Maps"}
              <ArrowUpRight size={18} />
            </a>
          </div>
        </section>
      </div>
      <Link href="/track" className={s.track}>
        <Image unoptimized width={72} height={50} src="/images/shop/rider.webp" alt="" />
        {so ? "Dalab hore ma leedahay?" : "Already placed an order?"}
        <strong>
          {so ? "La soco dalabka" : "Track your delivery"} <ArrowRight size={17} />
        </strong>
      </Link>
    </div>
  );
}
