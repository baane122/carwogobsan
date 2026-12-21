"use client";

import { useState } from "react";
import {
  ChevronDown,
  Copy,
  ExternalLink,
  MapPinned,
  MessageCircle,
  RefreshCw,
} from "lucide-react";
import { Order, fmtDate, message, request } from "./console";

type Tracking = {
  customer_url: string;
  driver_url: string | null;
  expires_at: string | null;
  active: boolean;
  eta_minutes: number | null;
  driver: {
    lat: number;
    lng: number;
    accuracy: number | null;
    updated_at: string;
  } | null;
  destination: { lat: number; lng: number } | null;
};
type Action = "read" | "issue" | "revoke" | "eta";

function CopyLink({ path, title }: { path: string; title: string }) {
  const [state, setState] = useState<"ready" | "copied" | "manual">("ready");
  const url = window.location.origin + path;
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setState("copied");
    } catch {
      setState("manual");
    }
  }
  return (
    <>
      <button className="a-btn" type="button" onClick={copy}>
        <Copy size={15} />
        {state === "copied" ? "Copied" : title}
      </button>
      {state === "manual" && (
        <input
          readOnly
          value={url}
          aria-label={title}
          onFocus={(e) => e.target.select()}
        />
      )}
    </>
  );
}

export function Dispatch({ order }: { order: Order }) {
  const [open, setOpen] = useState(false);
  const [tracking, setTracking] = useState<Tracking>();
  const [eta, setEta] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [confirm, setConfirm] = useState<"issue" | "revoke">();
  const phone = order.customer_phone.replace(/\D/g, "").replace(/^00/, "");
  const recipient =
    phone.length === 9
      ? "252" + phone
      : phone.length === 10 && phone.startsWith("0")
        ? "252" + phone.slice(1)
        : phone;
  async function update(action: Action, minutes?: number | null) {
    if (busy) return;
    setError("");
    setNotice("");
    setConfirm(undefined);
    if (
      action === "eta" &&
      minutes !== null &&
      (!minutes || minutes < 1 || minutes > 1440 || !Number.isInteger(minutes))
    ) {
      setError("Enter a whole number of minutes between 1 and 1,440.");
      return;
    }
    setBusy(true);
    try {
      const data = await request<Tracking>("tracking/admin", "POST", {
        order_id: order.id,
        action,
        eta_minutes: minutes,
      });
      setTracking(data);
      if (action !== "read") {
        setEta("");
        setNotice(
          action === "issue"
            ? "Rider link created."
            : action === "revoke"
              ? "Rider access revoked."
              : minutes === null
                ? "Arrival estimate removed."
                : "Arrival estimate updated.",
        );
      }
    } catch (err) {
      setTracking(undefined);
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }
  function toggle() {
    if (!open) update("read");
    setOpen(!open);
    setConfirm(undefined);
    setTracking(undefined);
  }
  const draft = tracking
    ? "Carwo Gobsan · #" +
      order.id.slice(0, 8) +
      "\nLa soco dalabkaaga · Track your delivery\n" +
      window.location.origin +
      tracking.customer_url
    : "";
  return (
    <section className="a-dispatch">
      <button
        type="button"
        className="a-flex"
        aria-expanded={open}
        onClick={toggle}
        disabled={busy}
      >
        <MapPinned size={18} />
        Rider tracking
        <ChevronDown className="a-right" size={17} />
      </button>
      {open && (
        <div className="a-dispatch-body">
          {error && (
            <div className="a-alert" role="alert">
              {error}
              <button
                type="button"
                className="a-btn"
                onClick={() => update("read")}
              >
                Retry
              </button>
            </div>
          )}
          {notice && (
            <div className="a-notice" role="status">
              {notice}
            </div>
          )}
          {busy && <small role="status">Updating tracking…</small>}
          {tracking && !busy && (
            <>
              <div className="a-flex">
                <strong>
                  {tracking.active
                    ? "Rider link active"
                    : "No active rider link"}
                </strong>
                <button
                  type="button"
                  className="a-icon a-right"
                  aria-label="Refresh tracking"
                  onClick={() => update("read")}
                >
                  <RefreshCw size={16} />
                </button>
              </div>
              {tracking.active && tracking.expires_at && (
                <small>
                  Expires {fmtDate(tracking.expires_at)} EAT ·{" "}
                  {tracking.driver
                    ? "Last location " +
                      fmtDate(tracking.driver.updated_at) +
                      " EAT"
                    : "Waiting for rider location"}
                </small>
              )}
              {tracking.active && tracking.driver && tracking.driver.accuracy !== null && (
                <small>Location accuracy ±{Math.ceil(tracking.driver.accuracy)} m</small>
              )}
              <p>
                Only share the rider link with the assigned driver. The driver
                must enable location sharing.
              </p>
              {confirm ? (
                <>
                  <strong>
                    {confirm === "issue"
                      ? "Replace the link and disconnect the previous rider?"
                      : "Stop rider access and remove location and ETA?"}
                  </strong>
                  <div className="a-wrap">
                    <button
                      type="button"
                      className="a-btn"
                      onClick={() => setConfirm(undefined)}
                    >
                      Keep link
                    </button>
                    <button
                      type="button"
                      className="a-btn primary"
                      onClick={() => update(confirm)}
                    >
                      Confirm{" "}
                      {confirm === "issue" ? "replacement" : "revocation"}
                    </button>
                  </div>
                </>
              ) : (
                <div className="a-wrap">
                  {tracking.active && tracking.driver_url && (
                    <CopyLink
                      path={tracking.driver_url}
                      title="Copy rider link"
                    />
                  )}
                  <button
                    type="button"
                    className="a-btn"
                    onClick={() =>
                      tracking.active ? setConfirm("issue") : update("issue")
                    }
                  >
                    {tracking.active
                      ? "Replace link"
                      : "Create 8-hour rider link"}
                  </button>
                  {tracking.active && (
                    <button
                      type="button"
                      className="a-delete"
                      onClick={() => setConfirm("revoke")}
                    >
                      Revoke
                    </button>
                  )}
                </div>
              )}
              <div className="a-line">
                <strong>Arrival estimate</strong>
                <span>
                  {tracking.eta_minutes === null
                    ? "Not set"
                    : tracking.eta_minutes === 0
                      ? "Due now"
                      : tracking.eta_minutes + " min"}
                </span>
              </div>
              <div className="a-wrap" role="group" aria-label="Suggested arrival times">
                {[15,30,45].map(minutes=>(
                  <button key={minutes} type="button" className="a-btn"
                    aria-pressed={String(minutes)===eta} onClick={()=>setEta(String(minutes))}>
                    {minutes} min
                  </button>
                ))}
              </div>
              <div className="a-wrap">
                <input
                  aria-label="Minutes until delivery"
                  inputMode="numeric"
                  placeholder="Minutes from now"
                  maxLength={4}
                  value={eta}
                  onChange={(e) => setEta(e.target.value.replace(/\D/g, ""))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      update("eta", Number(eta));
                    }
                  }}
                />
                <button
                  type="button"
                  disabled={!eta}
                  className="a-btn"
                  onClick={() => update("eta", Number(eta))}
                >
                  Set ETA
                </button>
                {tracking.eta_minutes !== null && (
                  <button
                    type="button"
                    className="a-delete"
                    onClick={() => update("eta", null)}
                  >
                    Clear
                  </button>
                )}
              </div>
              <div className="a-line">
                <strong>Customer tracking</strong>
                <a
                  href={tracking.customer_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="a-btn"
                >
                  View
                  <ExternalLink size={14} />
                </a>
              </div>
              {!tracking.destination && (
                <small>No drop-off pin provided.</small>
              )}
              <div className="a-wrap">
                <CopyLink
                  path={tracking.customer_url}
                  title="Copy customer link"
                />
                <a
                  href={
                    "https://wa.me/" +
                    recipient +
                    "?text=" +
                    encodeURIComponent(draft)
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="a-btn"
                >
                  <MessageCircle size={15} />
                  WhatsApp
                </a>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
