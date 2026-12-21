"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { Check, Copy, MessageCircle, Plus, RotateCcw, Settings2, ShoppingBag } from "lucide-react";
import { Header, LoadState, message, request, type Settings, useResource } from "@/components/admin/console";
import { defaultDrafts, draftFields, draftIssue, draftKey, type DraftKey, renderDraft } from "@/lib/whatsapp";
import s from "./templates.module.css";

type Scenario = "cart" | "product" | "pickup" | "empty" | "rate";
const keys = Object.keys(defaultDrafts) as DraftKey[];
const scenarios = {
  cart: "Cart · delivery",
  rate: "Cart · delivery fee to confirm",
  pickup: "Cart · store pickup",
  product: "Product page",
  empty: "General inquiry",
};
const sample = { name: "Glass Jug & 6 Tumblers", nameSo: "Jig casiir iyo 6 koob", quantity: 2, price: 10 };
const sampleItems = [
  sample,
  { name: "Tea Flask & 6 Cups", nameSo: "Tarmuus iyo 6 koob", quantity: 1, price: 12 },
];

function demo(scenario: Scenario, quote: boolean, so: boolean, template: string) {
  const data =
    scenario === "empty"
      ? {}
      : scenario === "product"
        ? { items: [sample], link: "https://carwogobsan.com/products/juice-service" }
        : {
            items: sampleItems,
            pickup: scenario === "pickup",
            fee: scenario === "rate" ? null : 0,
            name: "Ayaan",
            destination: scenario === "rate" ? "Berbera" : so ? "Hargeysa, 26 June" : "Hargeisa, 26 June",
          };
  return renderDraft({ so, quote, ...data }, template);
}

function Templates({ settings }: { settings: Settings["settings"] }) {
  const [saved, setSaved] = useState(() =>
    Object.fromEntries(keys.map((key) => [key, settings[key] || defaultDrafts[key]])),
  );
  const [values, setValues] = useState(saved);
  const [quote, setQuote] = useState(true);
  const [so, setSo] = useState(false);
  const [scenario, setScenario] = useState<Scenario>("cart");
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");
  const editor = useRef<HTMLTextAreaElement>(null);
  const key = draftKey(quote, so);
  const value = values[key];
  const preview = demo(scenario, quote, so, value);
  const pending = keys.filter((k) => values[k].trim() !== saved[k]);
  const issue = draftIssue(value);
  const invalid = pending.find((k) => draftIssue(values[k]));
  function edit(text: string) {
    setValues({ ...values, [key]: text });
    setCopied("");
    setError("");
    setStatus("");
  }
  function insert(token: string) {
    const el = editor.current;
    if (!el) return;
    const start = el.selectionStart,
      end = el.selectionEnd;
    const candidate = value.slice(0, start) + token + value.slice(end);
    if (candidate.length > 750) return;
    edit(candidate);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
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
    <div className={s.layout}>
      <section className={"a-panel " + s.panel}>
        <div className={s.tabs} role="group" aria-label="Message type">
          <button aria-pressed={quote} onClick={() => setQuote(true)}>
            <MessageCircle size={17} />
            Quote request
          </button>
          <button aria-pressed={!quote} onClick={() => setQuote(false)}>
            <ShoppingBag size={17} />
            Order
          </button>
        </div>
        <div className={s.row}>
          <h2>{quote ? "Request a quote" : "Place an order"}</h2>
          <div className={s.languages} role="group" aria-label="Language">
            <button aria-pressed={!so} onClick={() => setSo(false)}>
              English
            </button>
            <button aria-pressed={so} onClick={() => setSo(true)}>
              Somali
            </button>
          </div>
        </div>
        <fieldset disabled={saving} className={s.editor}>
          <label>
            <span className={s.row}>
              Customer message <small>{value.length} / 750</small>
            </span>
            <textarea
              ref={editor}
              maxLength={750}
              rows={13}
              value={value}
              onChange={(e) => edit(e.target.value)}
              aria-label="Customer message"
              lang={so ? "so" : "en"}
              aria-invalid={!!issue}
            />
          </label>
          <div className={s.fields} role="group" aria-label="Insert a field">
            {Object.entries(draftFields).map(([name, label]) => (
              <button
                key={name}
                type="button"
                onClick={() => insert("{" + name + "}")}
                disabled={value.includes("{" + name + "}") || value.length + name.length + 2 > 750}
              >
                {value.includes("{" + name + "}") ? <Check size={14} /> : <Plus size={14} />}
                {label}
              </button>
            ))}
          </div>
          <div className={s.symbols} role="group" aria-label="Insert a symbol">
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
          <small>
            Place fields anywhere. Unused details go at the end. Empty fields disappear. Wrap words in * for
            bold text.
          </small>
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
      </section>
      <section className={"a-panel " + s.panel}>
        <div className={s.row}>
          <h2>Live preview</h2>
          <button type="button" className="a-btn" disabled={!!issue} onClick={copy}>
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
        <select
          aria-label="Preview example"
          value={scenario}
          onChange={(e) => setScenario(e.target.value as Scenario)}
        >
          {Object.entries(scenarios).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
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
              {issue
                ? "Fix the draft to preview it."
                : preview
                    .split(/(\*[^*\n]+\*)/g)
                    .map((part, i) => (i % 2 ? <strong key={i}>{part.slice(1, -1)}</strong> : part))}
            </div>
          </div>
        </div>
        <small>
          Sample conversation. Customers can edit the draft before sending it from their own WhatsApp.
        </small>
      </section>
    </div>
  );
}

export default function WhatsAppPage() {
  const resource = useResource<Settings>("settings?admin=1");
  return (
    <>
      <Header
        title="WhatsApp templates"
        sub="Edit the messages shoppers open from a product, the cart or the storefront."
      />
      <LoadState resource={resource} />
      {resource.data && <Templates settings={resource.data.settings} />}
    </>
  );
}
