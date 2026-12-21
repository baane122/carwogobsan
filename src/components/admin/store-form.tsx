"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import {
  ArrowUpRight,
  Check,
  Clock,
  CreditCard,
  MapPin,
  MessageCircle,
  Phone,
  Store,
  Wallet,
} from "lucide-react";
import { LegacyExport } from "./legacy-export";
import { Header, LoadState, Settings, message, request, useResource } from "./console";
import s from "@/app/admin/content/studio.module.css";

function extract(values: Settings["settings"]) {
  return {
    whatsapp: values.whatsapp || "",
    phone: values.phone || "",
    address: values.address || "",
    hours: values.hours || "",
    zaad: values.zaad || "",
    edahab: values.edahab || "",
    stripe_enabled: values.stripe_enabled === true,
  };
}

function Details({ record }: { record: Settings }) {
  const [base, setBase] = useState(() => extract(record.settings));
  const [draft, setDraft] = useState(base);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const changed = Object.entries(draft).filter(([key, value]) => base[key as keyof typeof base] !== value);
  const update = (patch: Partial<typeof draft>) => {
    setSaved(false);
    setError("");
    setDraft((previous) => ({ ...previous, ...patch }));
  };
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !changed.length) return;
    if (draft.whatsapp.trim() && !/^\d{7,15}$/.test(draft.whatsapp.replace(/\D/g, ""))) {
      setError("Enter the WhatsApp number with its country code.");
      return;
    }
    if ([draft.zaad, draft.edahab, draft.phone].some((value) => value.trim() && !/\d/.test(value))) {
      setError("A phone or merchant number needs digits.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await request<Settings>("settings", "PATCH", Object.fromEntries(changed));
      const next = extract(result.settings);
      setBase(next);
      setDraft(next);
      setSaved(true);
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }
  const field = (
    key: Exclude<keyof typeof draft, "stripe_enabled">,
    label: string,
    placeholder: string,
    phone = false,
  ) => (
    <label>
      {label}
      <input
        type={phone ? "tel" : "text"}
        name={key}
        maxLength={phone ? 40 : 500}
        value={draft[key]}
        placeholder={placeholder}
        onChange={(e) => update({ [key]: e.target.value })}
      />
    </label>
  );
  return (
    <form onSubmit={submit}>
      <fieldset disabled={busy} className={s.columns}>
        <div className="a-panel a-body">
          <h2 className="a-flex">
            <Store size={20} />
            Store contact
          </h2>
          <div className={s.business}>
            <strong>Carwo Gobsan</strong>
            <span>
              <MapPin size={15} />
              {draft.address || "Suuqa Hadhwanaag Mall, Hargeisa"}
            </span>
            {draft.hours && (
              <span>
                <Clock size={15} />
                {draft.hours}
              </span>
            )}
            <span>
              <Phone size={15} />
              {draft.phone || "+252 63 3800999"}
            </span>
            <span>
              <MessageCircle size={15} />
              {draft.whatsapp || "252633800999"}
            </span>
          </div>
          {field("whatsapp", "WhatsApp with country code", "252633800999", true)}
          {field("phone", "Phone", "+252 63 3800999", true)}
          {field("address", "Pickup address", "Suuqa Hadhwanaag Mall, Hargeisa")}
          {field("hours", "Opening hours", "Shop hours")}
          <Link href="/admin/whatsapp" className="a-btn">
            Edit WhatsApp templates <ArrowUpRight size={16} />
          </Link>
        </div>
        <div className="a-panel a-body">
          <h2 className="a-flex">
            <Wallet size={20} />
            Checkout
          </h2>
          <div className={s.methods}>
            <div className={s.split}>
              <strong>Cash</strong>
              <span>At handoff</span>
            </div>
            <div className={s.split}>
              <strong>ZAAD</strong>
              <span>{draft.zaad.trim() ? "Receipt reference" : "At handoff"}</span>
            </div>
            <div className={s.split}>
              <strong>eDahab</strong>
              <span>{draft.edahab.trim() ? "Receipt reference" : "At handoff"}</span>
            </div>
          </div>
          <p>
            Only add public merchant numbers. Leave a number blank to arrange payment at handoff. Verify
            receipts in the merchant account before marking an order paid.
          </p>
          {field("zaad", "ZAAD merchant number", "Collect at handoff", true)}
          {field("edahab", "eDahab merchant number", "Collect at handoff", true)}
          <div className={s.imageBox}>
            <h2 className="a-flex">
              <CreditCard size={20} />
              Cards
            </h2>
            <label className="a-check">
              <input
                type="checkbox"
                name="stripe_enabled"
                checked={record.stripe_ready && draft.stripe_enabled}
                disabled={!record.stripe_ready}
                onChange={(e) => update({ stripe_enabled: e.target.checked })}
              />
              Accept cards via Stripe
            </label>
            {!record.stripe_ready && (
              <small>Connect the Stripe keys and webhook on the server to enable cards.</small>
            )}
          </div>
        </div>
      </fieldset>
      <div className={s.footer} data-floating={!!changed.length || !!error || saved}>
        {error && (
          <div role="alert" className="a-alert">
            {error}
          </div>
        )}
        <div className={s.split}>
          <span role="status">
            {changed.length ? "Unsaved edits" : saved ? "Changes saved" : "Up to date"}
          </span>
          <div className="a-flex">
            {!!changed.length && (
              <button type="button" className={s.reset} disabled={busy} onClick={() => update(base)}>
                Discard
              </button>
            )}
            <button className="a-btn primary" disabled={busy || !changed.length}>
              <Check size={16} />
              {busy ? "Saving…" : "Save changes"}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}

export function StoreForm() {
  const resource = useResource<Settings>("settings?admin=1");
  return (
    <>
      <Header title="Store settings" sub="Contact details, pickup location and payment options.">
        <Link className="a-btn" href="/admin/content">
          Homepage studio <ArrowUpRight size={16} />
        </Link>
      </Header>
      <LoadState resource={resource} />
      {resource.data && (
        <>
          <Details record={resource.data} />
          <LegacyExport />
        </>
      )}
    </>
  );
}
