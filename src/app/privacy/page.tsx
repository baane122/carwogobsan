"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useLanguage } from "@/components/language-context";
import { whatsappLink } from "@/lib/delivery";
import { useShop } from "@/lib/shop";
import s from "../info.module.css";

export default function PrivacyPage() {
  const so = useLanguage().language === "so";
  const { settings } = useShop();
  const sections = so
    ? [
        [
          "Macluumaadka dalabka",
          "Waxaan kaydinnaa magacaaga, telefoonkaaga, alaabta aad dalbatay, cinwaanka keenista iyo farriimaha aad ku darto dalabka. Waxaan u isticmaalnaa diyaarinta dalabka, keenista iyo caawintaada. Xogtaada ma iibinno.",
        ],
        [
          "Lacag bixinta",
          "Waxaan kaydinnaa habka lacag bixinta, xaaladdeeda iyo tixraaca aad bixiso si aan u hubinno in lacagtu na soo gaadhay. Ha noo soo dirin lambarkaaga sirta ah ee PIN ama koodhka xaqiijinta.",
        ],
        [
          "Goobta iyo la socodka dalabka",
          "Haddii aad rabto, khariidadda ku calaamadee goobta alaabta laguugu keenayo. Qofka alaabta kuu wada wuu arki karaa goobtaas. Marka uu oggolaado in lala socdo halka uu marayo, qofka haysta xidhiidhka raadraacu waxa uu arki karaa goobtii u dambaysay. Xidhiidhkaas cid kale ha la wadaagin. Marka dalabka la gaadhsiiyo ama la joojiyo, calaamadda iyo goobta qofka keenaya ayaa laga saaraa diiwaanka raadraaca.",
        ],
        [
          "Xogta ku jirta qalabkaaga",
          "Biraawsarkaagu waxa uu kaydin karaa dambiisha, alaabta aad kaydsatay, luqadda, aagga keenista iyo xidhiidhada raadraaca. Xidhiidhada waxaad ka saari kartaa bogga raadraaca. Haddii aad nadiifiso xogta boggan ee biraawsarka, xogtaas qalabkaaga waa laga tirtirayaa, balse dalabkii aad dirtay wuu jirayaa.",
        ],
        [
          "Adeegyada kale",
          "Supabase ayaa kaydiya dalabyada. Khariidadaha OpenStreetMap waxay adeeg bixiyaha tusin karaan cinwaankaaga IP iyo aagga aad eegayso. Haddii aad furto WhatsApp, Facebook ama Google Maps, waxa khuseeya siyaasadda asturnaanta ee adeeggaas.",
        ],
        [
          "Codsiyadaada",
          "Waxaad nagala soo xidhiidhi kartaa WhatsApp si aad u codsato sixidda ama tirtiridda xogtaada iyo akoonkaaga haddii aad leedahay.",
        ],
      ]
    : [
        [
          "Your order",
          "We store your name, phone number, items, delivery address and any notes you add. We use these details to prepare your order, coordinate delivery and help you with questions. We do not sell your information.",
        ],
        [
          "Payment records",
          "We record the payment method, status and any transfer reference you provide so staff can check your payment. Never send us your wallet PIN or a one-time code.",
        ],
        [
          "Delivery location and tracking",
          "Adding a drop-off pin is optional. The assigned rider can see it. When the rider chooses to share their location, anyone with the tracking link can see the latest position and the drop-off pin. Keep that link private. The tracking record, including both locations, is removed when the order is delivered or cancelled.",
        ],
        [
          "On your device",
          "Your browser can remember your cart, saved items, language, delivery area and tracking links. You can remove saved links from the tracking page. Clearing site data in your browser removes local records without cancelling orders already sent to the shop.",
        ],
        [
          "Other services",
          "We store orders with Supabase. Loading map tiles from OpenStreetMap can reveal your IP address and the map area you view to its provider. If you open WhatsApp, Facebook or Google Maps, that service’s privacy policy applies.",
        ],
        [
          "Your requests",
          "Contact us on WhatsApp at any time to request a correction or deletion of your information and any associated account.",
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
                Siyaasadda <em>asturnaanta.</em>
              </>
            ) : (
              <>
                Your <em>privacy.</em>
              </>
            )}
          </h1>
          <nav aria-label={so ? "Qaybaha" : "On this page"} className={s.jump}>
            {sections.map(([title], i) => (
              <a key={i} href={"#section-" + (i + 1)}>
                <span>{String(i + 1).padStart(2, "0")}</span>
                {title}
              </a>
            ))}
          </nav>
          <Link href="/track" className={s.lineLink}>
            {so ? "La soco dalabka" : "Manage tracking links"}
            <ArrowRight size={17} />
          </Link>
          <Link href="/terms" className={s.lineLink}>
            {so ? "Shuruudaha dukaanka" : "Shopping terms"}
            <ArrowRight size={17} />
          </Link>
        </header>
        <div>
          {sections.map(([title, copy], i) => (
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
                ? "Salaan Carwo Gobsan, waxaan su’aal ka qabaa xogtayda."
                : "Hi Carwo Gobsan, I have a question about my personal information.",
              settings.whatsapp,
            )}
            className={s.primary}
            target="_blank"
            rel="noreferrer"
          >
            {so ? "Nagala hadal xogtaada" : "Contact us about your data"}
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
