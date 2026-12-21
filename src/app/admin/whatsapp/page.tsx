"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import {
  Bold,
  Check,
  Copy,
  Eye,
  ImageIcon,
  Italic,
  MessageCircle,
  PencilLine,
  Plus,
  RotateCcw,
  Settings2,
  ShoppingBag,
} from "lucide-react";
import { LoadState, message, request, type Settings, useResource } from "@/components/admin/console";
import { defaultDrafts, draftFields, draftIssue, draftKey, type DraftKey, renderDraft } from "@/lib/whatsapp";
import { selectionCode } from "@/lib/selection-code";
import s from "./templates.module.css";

const keys = Object.keys(defaultDrafts) as DraftKey[];
const scenarios = {
  cart: { label: "Four items", quote: false },
  delivery: { label: "Free delivery", quote: false },
  pickup: { label: "Store pickup", quote: false },
  product: { label: "One product", quote: false },
  rate: { label: "Delivery quote", quote: true },
  empty: { label: "General inquiry", quote: true },
};
type Scenario = keyof typeof scenarios;

// Keep the editor example deterministic, even when the store has no active products.
const sampleItems = [
  {
    id: "gobsan-51-fluted-tumblers",
    name: "6 Fluted Juice Glasses",
    nameSo: "6 koob oo casiir ah",
    image: "/images/shop/51.webp",
    price: 6,
    quantity: 1,
  },
  {
    id: "cookware-enameled-dutch-oven",
    name: "Enameled Dutch Oven",
    nameSo: "Digsi cas oo dabool leh",
    image: "/images/shop/4.webp",
    price: 14,
    quantity: 1,
  },
  {
    id: "teal-flask",
    name: "Teal Thermal Flask",
    nameSo: "Tarmuus buluug ah",
    image: "/images/shop/2.webp",
    price: 6,
    quantity: 1,
  },
  {
    id: "shabag-khudrad-fruit-bag",
    name: "Fruit Bag",
    nameSo: "Shabag miro",
    image: "/images/shop/26.webp",
    price: 39,
    quantity: 1,
  },
];

function example(scenario: Scenario, so: boolean) {
  const items = scenario === "empty" ? [] : scenario === "product" ? [sampleItems[1]] : sampleItems;
  return {
    items,
    so,
    quote: scenarios[scenario].quote,
    pickup: scenario === "pickup",
    fee: scenario === "rate" ? null : scenario === "delivery" ? 0 : undefined,
    destination:
      scenario === "rate"
        ? "Berbera"
        : scenario === "delivery"
          ? so
            ? "Hargeysa, 26 June"
            : "Hargeisa, 26 June"
          : undefined,
    name: scenario === "pickup" || scenario === "delivery" ? "Ayaan" : undefined,
  };
}

function ProductPreview({ draft }: { draft: ReturnType<typeof example> }) {
  const code = selectionCode(draft);
  const [loaded, setLoaded] = useState("");
  const { items, so } = draft;
  if (!items.length) return null;
  return (
    <div className={s.poster}>
      {(!code || loaded !== code) && (
        <div className={s.photos}>
          <Image src="/images/shop/wordmark.webp" width={195} height={49} unoptimized alt="Carwo Gobsan" />
          <div>
            {items.map((item) => (
              <Image
                key={item.id}
                width={100}
                height={100}
                src={item.image}
                alt={so ? item.nameSo : item.name}
                unoptimized
              />
            ))}
          </div>
        </div>
      )}
      {code && (
        <Image
          key={code}
          width={1200}
          height={630}
          src={"/s/" + code + "/photo.jpg"}
          unoptimized
          alt={items.map((i) => (so ? i.nameSo : i.name)).join(", ")}
          className={s.cardImage}
          data-ready={loaded === code}
          onLoad={() => setLoaded(code)}
          onError={() => setLoaded("")}
        />
      )}
    </div>
  );
}

function FormattedText({ text }: { text: string }) {
  // Render WhatsApp emphasis as text nodes. Templates never supply HTML.
  return (
    <>
      {text.split(/(https?:\/\/\S+|\*[^*\n]+\*|_[^_\n]+_)/g).map((token, i) => {
        if (!(i % 2)) return token;
        if (token.startsWith("http"))
          return (
            <span className={s.url} key={i}>
              {token}
            </span>
          );
        if (token.startsWith("*")) return <strong key={i}>{token.slice(1, -1)}</strong>;
        return <em key={i}>{token.slice(1, -1)}</em>;
      })}
    </>
  );
}

function Templates({ settings }: { settings: Settings["settings"] }) {
  const [saved, setSaved] = useState(() =>
    Object.fromEntries(keys.map((key) => [key, settings[key] || defaultDrafts[key]])),
  );
  const [values, setValues] = useState(saved);
  const [so, setSo] = useState(false);
  const [scenario, setScenario] = useState<Scenario>("cart");
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");
  const editor = useRef<HTMLTextAreaElement>(null);
  const draft = example(scenario, so);
  const quote = draft.quote;
  const key = draftKey(quote, so);
  const value = values[key];
  const preview = renderDraft(draft, value);
  const pending = keys.filter((k) => values[k].trim() !== saved[k]);
  const issue = draftIssue(value);
  const invalid = pending.find((k) => draftIssue(values[k]));
  function edit(text: string) {
    setValues({ ...values, [key]: text });
    setCopied("");
    setError("");
    setStatus("");
  }
  function insert(token: string, emphasis = false) {
    const el = editor.current;
    if (!el) return;
    const start = el.selectionStart,
      end = el.selectionEnd;
    const add = emphasis ? token + value.slice(start, end) + token : token;
    const candidate = value.slice(0, start) + add + value.slice(end);
    if (candidate.length > 750) return;
    edit(candidate);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + token.length;
      el.setSelectionRange(pos, emphasis ? end + token.length : pos);
    });
  }
  async function save() {
    setSaving(true);
    setError("");
    setStatus("");
    const changes = Object.fromEntries(pending.map((k) => [k, values[k].trim()]));
    try {
      const result = await request<Settings>("settings", "PATCH", changes);
      if (pending.some((k) => result.settings[k] !== changes[k]))
        throw new Error("The store didn’t confirm all changes. Please retry.");
      setSaved({ ...saved, ...changes });
      setValues({ ...values, ...changes });
      setStatus(pending.length === 1 ? "Template saved." : "Templates saved.");
    } catch (err) {
      setError(message(err));
    } finally {
      setSaving(false);
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(preview);
      setCopied(preview);
    } catch {
      setError("Select the message in the preview and copy it manually.");
    }
  }
  const phone = settings.whatsapp || "252633800999";
  return (
    <div className={s.studio} data-editing={editing}>
      <div className={s.controls}>
        <div className={s.tabs} role="group" aria-label="Message type">
          <button
            aria-pressed={!quote}
            onClick={() => {
              if (quote) setScenario("cart");
            }}
          >
            <ShoppingBag size={16} /> Order
          </button>
          <button
            aria-pressed={quote}
            onClick={() => {
              if (!quote) setScenario("rate");
            }}
          >
            <MessageCircle size={16} /> Quote
          </button>
        </div>
        <div className={s.languages} role="group" aria-label="Language">
          <button aria-pressed={!so} onClick={() => setSo(false)}>
            English
          </button>
          <button aria-pressed={so} onClick={() => setSo(true)}>
            Somali
          </button>
        </div>
      </div>
      {(error || issue || invalid) && (
        <div role="alert" className="a-alert">
          {error ||
            issue ||
            (invalid &&
              "Check the " +
                (invalid.endsWith("so") ? "Somali" : "English") +
                (invalid.includes("quote") ? " quote" : " order") +
                " draft before saving.")}
        </div>
      )}
      {status && (
        <div role="status" className="a-notice">
          <Check size={16} />
          {status}
        </div>
      )}
      <div className={s.layout}>
        <section className={"a-panel " + s.write}>
          <div className={s.row}>
            <h2>Message editor</h2>
            <button className={s.switchMode} onClick={() => setEditing(false)}>
              <Eye size={16} />
              Preview
            </button>
            <span className={s.state}>
              {pending.includes(key)
                ? "Unsaved changes"
                : saved[key] === defaultDrafts[key]
                  ? "Default"
                  : "Custom"}
            </span>
          </div>
          <fieldset disabled={saving} className={s.editor}>
            <div className={s.composer}>
              <div className={s.symbols} role="group" aria-label="Insert a symbol">
                <button aria-label="Bold" onClick={() => insert("*", true)} disabled={value.length > 748}>
                  <Bold size={16} />
                </button>
                <button aria-label="Italic" onClick={() => insert("_", true)} disabled={value.length > 748}>
                  <Italic size={16} />
                </button>
                {["💬", "🛍️", "📍", "🛵", "📦", "✨", "🤝"].map((symbol) => (
                  <button
                    key={symbol}
                    type="button"
                    onClick={() => insert(symbol)}
                    disabled={value.length + symbol.length > 750}
                  >
                    {symbol}
                  </button>
                ))}
              </div>
              <textarea
                ref={editor}
                maxLength={750}
                rows={10}
                value={value}
                onChange={(e) => edit(e.target.value)}
                aria-label="Customer message"
                lang={so ? "so" : "en"}
                aria-invalid={!!issue}
              />
              <div className={s.row}>
                <small>
                  {so ? "Somali" : "English"} · {quote ? "Quote" : "Order"}
                </small>
                <small>{value.length} / 750</small>
              </div>
            </div>
            <div className={s.tokens}>
              <b>Insert details</b>
              <div className={s.fields} role="group" aria-label="Insert a field">
                {Object.entries(draftFields).map(([name, label]) => {
                  const added = value.includes("{" + name + "}");
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() => insert("{" + name + "}")}
                      disabled={added || value.length + name.length + 2 > 750}
                    >
                      {added ? <Check size={14} /> : <Plus size={14} />}
                      {label}
                    </button>
                  );
                })}
              </div>
              <small>Empty fields disappear. Any missing shopping details go at the end.</small>
            </div>
            <div className={s.actions}>
              <button
                className={s.reset}
                type="button"
                onClick={() => edit(defaultDrafts[key])}
                disabled={value === defaultDrafts[key]}
              >
                <RotateCcw size={15} />
                Restore default
              </button>
              <button
                className="a-btn primary"
                type="button"
                disabled={!pending.length || !!invalid}
                onClick={save}
              >
                {saving
                  ? "Saving…"
                  : pending.length > 1
                    ? "Save " + pending.length + " templates"
                    : "Save template"}
              </button>
            </div>
          </fieldset>
        </section>
        <section className={"a-panel " + s.preview}>
          <div className={s.row}>
            <h2>Live preview</h2>
            <button className={s.switchMode} onClick={() => setEditing(true)}>
              <PencilLine size={16} />
              Edit message
            </button>
            <button type="button" className={s.copy} disabled={!!issue} onClick={copy}>
              {copied === preview ? (
                <>
                  <Check size={16} />
                  Copied
                </>
              ) : (
                <>
                  <Copy size={16} />
                  Copy text
                </>
              )}
            </button>
          </div>
          <div className={s.phone}>
            <div className={s.recipient}>
              <Image alt="" width={40} height={40} src="/images/shop/logo.webp" unoptimized />
              <div>
                Carwo Gobsan
                <small>
                  {phone === "252633800999" ? "+252 63 3800999" : phone.startsWith("+") ? phone : "+" + phone}
                </small>
              </div>
              <Link aria-label="Edit shop number" href="/admin/settings">
                <Settings2 size={18} />
              </Link>
            </div>
            <div className={s.chat}>
              <div className={s.bubble} lang={so ? "so" : "en"}>
                {issue ? (
                  <div className={s.message}>Fix the draft to preview it.</div>
                ) : (
                  <>
                    <ProductPreview draft={draft} />
                    <div className={s.message}>
                      <FormattedText text={preview} />
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
          <div className={s.examples}>
            <select
              aria-label="Preview example"
              value={scenario}
              onChange={(e) => setScenario(e.target.value as Scenario)}
            >
              {Object.entries(scenarios).map(([key, option]) => (
                <option key={key} value={key}>
                  {option.label}
                </option>
              ))}
            </select>
            <button type="button" className={s.mobileCopy} disabled={!!issue} onClick={copy}>
              {copied === preview ? (
                <>
                  <Check size={16} />
                  Copied
                </>
              ) : (
                <>
                  <Copy size={16} />
                  Copy text
                </>
              )}
            </button>
          </div>
          <small className={s.hint}>
            <ImageIcon size={16} />
            WhatsApp may show a photo preview from the product link. Shoppers can edit the message before
            sending.
          </small>
        </section>
      </div>
    </div>
  );
}
export default function WhatsAppPage() {
  const resource = useResource<Settings>("settings?admin=1");
  return (
    <>
      <header className={s.heading}>
        <h1>WhatsApp templates</h1>
        <p>
          One WhatsApp button opens an order for priced items or a quote when a price or delivery fee needs
          confirmation.
        </p>
      </header>
      <LoadState resource={resource} />
      {resource.data && <Templates settings={resource.data.settings} />}
    </>
  );
}
