"use client";

import { LegacyExport } from "./legacy-export";
import { FormEvent, useState } from "react";
import {
  Header,
  LoadState,
  Photo,
  Settings,
  message,
  request,
  useResource,
} from "./console";

export function StoreForm({ content = false }: { content?: boolean }) {
  const resource = useResource<Settings>("settings?admin=1");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const s = resource.data?.settings;
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setSaved(false);
    setError("");
    const values = new FormData(e.currentTarget);
    try {
      await request("settings", "PATCH", {
        ...Object.fromEntries(values),
        ...(!content && resource.data?.stripe_ready
          ? { stripe_enabled: values.has("stripe_enabled") }
          : {}),
      });
      setSaved(true);
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }
  const field = (label: string, name: string, limit = 150) => (
    <label>
      {label}
      <input name={name} maxLength={limit} defaultValue={s?.[name] || ""} />
    </label>
  );
  return (
    <>
      <Header
        title={content ? "Storefront" : "Settings"}
        sub={
          content
            ? "Edit the homepage in both languages. Leave fields blank to use the default content."
            : "Manage the information customers see at checkout."
        }
      />
      <LoadState resource={resource} />
      {s && (
        <form onChange={() => setSaved(false)} onSubmit={submit}>
          <fieldset disabled={busy} className="a-settings">
            {content ? (
              <>
                <section className="a-panel a-body">
                  <h2>Homepage banner</h2>
                  <Photo
                    initial={s.hero_image}
                    required={false}
                    name="hero_image"
                  />
                  {field("Headline · English", "hero_en", 70)}
                  {field("Headline · Somali", "hero_so", 70)}
                </section>
                <section className="a-panel a-body">
                  <h2>Announcement</h2>
                  {field("English", "announcement_en", 100)}
                  {field("Somali", "announcement_so", 100)}
                </section>
              </>
            ) : (
              <>
                <section className="a-panel a-body">
                  <h2>Store details</h2>
                  {field("WhatsApp with country code", "whatsapp", 40)}
                  {field("Phone", "phone", 40)}
                  {field("Pickup address", "address")}
                  {field("Opening hours", "hours")}
                </section>
                <section className="a-panel a-body">
                  <h2>Payments</h2>
                  <p>
                    Use public merchant numbers only. Leave blank for staff to
                    arrange payment at handoff. Verify transfers before marking
                    orders paid.
                  </p>
                  {field("ZAAD merchant number", "zaad", 40)}
                  {field("eDahab merchant number", "edahab", 40)}
                  <label className="a-check">
                    <input
                      type="checkbox"
                      name="stripe_enabled"
                      disabled={!resource.data?.stripe_ready}
                      defaultChecked={
                        !!resource.data?.stripe_ready && s.stripe_enabled
                      }
                    />
                    Accept card payments via Stripe
                  </label>
                  {!resource.data?.stripe_ready && (
                    <small>
                      Server keys and webhook configuration are required for
                      cards.
                    </small>
                  )}
                </section>
              </>
            )}
          </fieldset>
          <div className="a-flex">
            {saved && (
              <span className="a-notice" role="status">
                Changes saved
              </span>
            )}
            {error && (
              <div className="a-alert" role="alert">
                {error}
              </div>
            )}
            <button className="a-btn primary a-right" disabled={busy}>
              {busy ? "Saving…" : "Save changes"}
            </button>
          </div>
        </form>
      )}
      {s && !content && <LegacyExport />}
    </>
  );
}
