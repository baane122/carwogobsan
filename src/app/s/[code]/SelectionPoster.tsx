"use client";

import Image from "next/image";
import { useState } from "react";
import { useWhatsAppSource } from "@/components/chat-context";
import type { SharedSelection } from "@/lib/server/selection";
import s from "./selection.module.css";

export default function SelectionPoster({ selection, photo }: { selection: SharedSelection; photo: string }) {
  const { so, quote, items } = selection;
  const [failed, setFailed] = useState(false);
  useWhatsAppSource(() => ({ so, quote, items }));
  if (failed) return null;
  const intent = quote ? (so ? "Codsi qiime" : "Quote request") : so ? "Codsi dalab" : "Order request";
  return (
    <div className={s.poster}>
      <Image
        src={photo}
        priority
        unoptimized
        width={1200}
        height={630}
        alt={intent + " · Carwo Gobsan"}
        onError={() => setFailed(true)}
      />
    </div>
  );
}
