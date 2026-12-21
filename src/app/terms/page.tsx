"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useLanguage } from "@/components/language-context";
import { whatsappLink } from "@/lib/delivery";
import { useShop } from "@/lib/shop";
import s from "../info.module.css";

export default function TermsPage() {
  const so = useLanguage().language === "so";
  const { settings } = useShop();
  const rules = so
    ? [
        [
          "Isticmaalka dukaanka",
          "Marka aad isticmaasho Carwo Gobsan, waxaad oggolaanaysaa shuruudahan. Mararka qaarkood waan cusboonaysiin karnaa.",
        ],
        [
          "Dalabka iyo qiimaha",
          "Dalabku wuxuu ku xidhan yahay in alaabtu diyaar tahay. Qiimuhu waa doolarka Maraykanka (USD). Hubi tirada, cinwaanka iyo kharashka keenista ka hor inta aanad dalban.",
        ],
        [
          "Lacag bixinta",
          "Waxaad lacag caddaan ah, ZAAD ama eDahab ku bixin kartaa marka aad alaabta la wareegto. Haddii bogga dalabku ku tuso lambarka ganacsadaha, raac tilmaamaha oo geli tixraaca lacag dirista. Shaqaalaha ayaa xaqiijiya lacagta la diray.",
        ],
        [
          "Keenista iyo soo qaadashada",
          "Keenistu waa bilaash gudaha magaalada Hargeysa. Magaalooyinka kale kharashku wuu kala duwan yahay. Haddii loo baahdo qiime gaar ah, dukaanka ayaa kula soo xidhiidhaya si loo xaqiijiyo kharashka. Waqtiga lagu tusaa waa qiyaas. Kama masuul nihin dib u dhac ka baxsan awooddayada.",
        ],
        [
          "Soo celinta alaabta iyo lacagta",
          "Haddii alaabtu cilad leedahay ama aanay waafaqsanayn sida loo sharaxay, waxaad ku soo celin kartaa 7 maalmood gudahood laga bilaabo maalinta lagu soo gaadhsiiyey. Lacag celinta waxa la fuliyaa 5 maalmood oo shaqo gudahood marka alaabta la baadho ka dib.",
        ],
      ]
    : [
        [
          "Using the shop",
          "By using Carwo Gobsan, you agree to these terms. We may update them from time to time.",
        ],
        [
          "Orders and prices",
          "Orders depend on stock availability. Prices are in US dollars (USD). Check the quantity, delivery address and delivery fee before placing your order.",
        ],
        [
          "Payment",
          "You can pay with cash, ZAAD or eDahab at handoff. If checkout displays a merchant number, follow the transfer instructions and enter your payment reference. Our staff verify mobile money transfers.",
        ],
        [
          "Delivery and pickup",
          "Delivery is free within Hargeisa city limits. Other destinations have their own fees. If your town requires a quote, we’ll contact you to confirm the delivery charge. Arrival times are estimates. We’re not responsible for delays outside our control.",
        ],
        [
          "Returns and refunds",
          "You may return an item within 7 days of delivery if it is defective or does not match its description. We process refunds within 5 business days after inspecting the item.",
        ],
      ];
  return (
    <div className={"cg-width " + s.page}>
      <article className={s.document}>
        <header id="contents">
          <p className={s.kicker}>Carwo Gobsan</p>
          <h1>
            {so ? (
              <>
                Shuruudaha <em>dukaanka.</em>
              </>
            ) : (
              <>
                Shopping <em>terms.</em>
              </>
            )}
          </h1>
          <nav aria-label={so ? "Qaybaha" : "On this page"} className={s.jump}>
            {rules.map(([title], i) => (
              <a key={i} href={"#section-" + (i + 1)}>
                <span>{String(i + 1).padStart(2, "0")}</span>
                {title}
              </a>
            ))}
          </nav>
          <Link href="/cart#delivery" className={s.lineLink}>
            {so ? "Qiimaha keenista" : "Delivery prices"}
            <ArrowRight size={17} />
          </Link>
          <Link href="/privacy" className={s.lineLink}>
            {so ? "Asturnaanta" : "Privacy policy"}
            <ArrowRight size={17} />
          </Link>
        </header>
        <div>
          {rules.map(([title, copy], i) => (
            <section id={"section-" + (i + 1)} key={i}>
              <h2>
                <span>{String(i + 1).padStart(2, "0")}</span>
                {title}
              </h2>
              <p>{copy}</p>
            </section>
          ))}
          <a
            href={whatsappLink(
              so
                ? "Salaan Carwo Gobsan, waxaan su’aal ka qabaa shuruudaha dukaanka."
                : "Hi Carwo Gobsan, I have a question about your shopping terms.",
              settings.whatsapp,
            )}
            className={s.primary}
            target="_blank"
            rel="noreferrer"
          >
            {so ? "WhatsApp nagu weydii" : "Ask us on WhatsApp"}
            <ArrowRight size={18} />
          </a>
          <a className={s.backTop} href="#contents">
            {so ? "Ku laabo qaybaha" : "Back to contents"} ↑
          </a>
        </div>
      </article>
    </div>
  );
}
