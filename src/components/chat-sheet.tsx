"use client";
import Image from "next/image";
import { CatalogImage } from "@/components/catalog-image";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Download, Images, Share, X } from "lucide-react";
import { draftKey, draftUrl, renderDraft, selectionUrl, type Draft } from "@/lib/whatsapp";
import { selectionCode } from "@/lib/selection-code";
import { WhatsAppIcon } from "./whatsapp-icon";
import s from "./chat-sheet.module.css";

export function ChatSheet({
  draft,
  settings,
  dismiss,
}: {
  draft: Draft;
  settings: Record<string, string>;
  dismiss: () => void;
}) {
  const box = useRef<HTMLDialogElement>(null);
  const { so, quote, items = [] } = draft;
  const code = selectionCode(draft);
  const photo = code ? "/s/" + code + "/photo.jpg" : "";
  const [poster, setPoster] = useState<{ url: string; file: File; shareable: boolean }>();
  const [note, setNote] = useState("");
  const text = renderDraft(draft, settings[draftKey(quote, so)]);
  const link = selectionUrl(draft);
  const title = quote ? (so ? "Codsi qiime" : "Quote request") : so ? "Dalabkaaga" : "Your order";
  const name = quote ? "Carwo-Gobsan-Quote.jpg" : "Carwo-Gobsan-Order.jpg";
  useEffect(() => {
    const d = box.current!;
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    d.showModal();
    return () => {
      d.close();
      document.body.style.overflow = old;
    };
  }, []);
  useEffect(() => {
    if (!photo) return;
    let url = "";
    const abort = new AbortController();
    fetch(photo, { signal: abort.signal })
      .then(async (r) => {
        if (!r.ok || !r.headers.get("content-type")?.startsWith("image/jpeg")) throw Error();
        const blob = await r.blob();
        if (abort.signal.aborted) return;
        const file = new File([blob], name, { type: "image/jpeg" });
        url = URL.createObjectURL(blob);
        let shareable = false;
        try {
          shareable = Boolean(navigator.canShare?.({ files: [file] }));
        } catch {}
        setPoster({ url, file, shareable });
      })
      .catch(() => {
        if (!abort.signal.aborted)
          setNote(
            so
              ? "Sawirka lama soo dejin. Farriinta weli waad diri kartaa."
              : "Photo unavailable. You can still send your message.",
          );
      });
    return () => {
      abort.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [photo, so, name]);
  const saveLabel = so ? "Soo dejiso sawirka" : "Save image";
  const shareLabel = so ? "La wadaag sawirka" : "Share image";
  async function share() {
    if (!poster) return;
    try {
      await navigator.share({ files: [poster.file] });
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") return;
      setPoster({ ...poster, shareable: false });
      setNote(so ? "Soo dejiso sawirka si aad u wadaagto." : "Save the image to attach it manually.");
    }
  }
  const body = link ? text.replace(link, "").trim() : text;
  const url = draftUrl(settings, draft);
  const phone = new URL(url).pathname.slice(1);
  return (
    <dialog
      className={s.box}
      ref={box}
      aria-labelledby="cg-preview-title"
      onCancel={dismiss}
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
    >
      <div className={s.paper}>
        <header>
          <Image src="/images/shop/logo.webp" alt="" width={48} height={48} unoptimized />
          <div>
            <h2 id="cg-preview-title">{title}</h2>
            <p>Carwo Gobsan · {phone === "252633800999" ? "+252 63 3800999" : "+" + phone}</p>
          </div>
          <button aria-label={so ? "Xidh" : "Close"} type="button" onClick={dismiss}>
            <X size={20} />
          </button>
        </header>
        <section>
          <div className={s.message}>
            {link ? (
              <a
                href={"/s/" + code}
                target="_blank"
                rel="noreferrer"
                className={s.card}
                aria-label={so ? "Eeg sawirrada" : "View product photos"}
              >
                {poster ? (
                  <Image width={1200} height={630} src={poster.url} unoptimized alt={title} />
                ) : (
                  <div className={s.grid}>
                    {items.slice(0, 4).map((item, i) => (
                      <CatalogImage
                        key={i}
                        src={item.image || "/images/shop/logo.webp"}
                        alt={item.name}
                        height={155}
                        width={155}
                      />
                    ))}
                  </div>
                )}
              </a>
            ) : (
              !items.length && (
                <Image
                  className={s.cover}
                  src={draft.destination ? "/images/shop/rider.webp" : "/images/shop/serve-sm.webp"}
                  alt=""
                  width={900}
                  height={380}
                  unoptimized
                />
              )
            )}
            <div className={s.text}>
              {body.split("\n").map((line, i) => {
                const product = /^(\d+) × (.+) · (\$[\d.]+)$/.exec(line);
                if (product)
                  return (
                    <div key={i} className={s.row}>
                      <span>{product[1]}×</span>
                      <span>{product[2]}</span>
                      <strong>{product[3]}</strong>
                    </div>
                  );
                const total = /^\*([^*]+)  (\$[\d.]+)\*$/.exec(line);
                if (total)
                  return (
                    <div className={s.total} key={i}>
                      <strong>{total[1]}</strong>
                      <strong>{total[2]}</strong>
                    </div>
                  );
                return (
                  <div key={i} className={line ? undefined : s.space}>
                    {line
                      .split(/(\*[^*\n]+\*|_[^_\n]+_)/g)
                      .map((part, j) =>
                        j % 2 === 0 ? (
                          part
                        ) : part.startsWith("*") ? (
                          <b key={j}>{part.slice(1, -1)}</b>
                        ) : (
                          <em key={j}>{part.slice(1, -1)}</em>
                        ),
                      )}
                  </div>
                );
              })}
            </div>
          </div>
          {note && <p role="status">{note}</p>}
        </section>
        <footer>
          {link && (
            <a className={s.photos} href={"/s/" + code} target="_blank" rel="noreferrer">
              <Images size={16} />
              {so ? "Farriinta waxa ku jira xidhiidhka sawirrada." : "Product photos linked in your message"}
              <ArrowUpRight size={15} />
            </a>
          )}
          <div>
            <a className={s.send} target="_blank" rel="noreferrer" href={url}>
              <WhatsAppIcon size={22} />
              {so ? "Fur WhatsApp" : "Open WhatsApp"}
              <ArrowUpRight size={17} />
            </a>
            {poster &&
              (poster.shareable ? (
                <button
                  type="button"
                  className={s.file}
                  title={shareLabel}
                  aria-label={shareLabel}
                  onClick={share}
                >
                  <Share size={21} />
                </button>
              ) : (
                <a
                  className={s.file}
                  title={saveLabel}
                  aria-label={saveLabel}
                  href={poster.url}
                  download={name}
                >
                  <Download size={21} />
                </a>
              ))}
          </div>
        </footer>
      </div>
    </dialog>
  );
}
