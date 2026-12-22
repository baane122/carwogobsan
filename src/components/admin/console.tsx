"use client";

import { MediaPicker } from "./media-picker";
import { ReactNode, useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ImagePlus,
  LoaderCircle,
  Search,
  X,
} from "lucide-react";

export type Category = {
  id: string;
  name_en: string;
  name_so: string;
  slug: string;
  image: string;
};
export type Product = {
  id: string;
  name_en: string;
  name_so: string;
  description_en: string;
  description_so: string;
  category_id: string;
  stock: number;
  price: number;
  originalPrice: number | null;
  featured: boolean;
  active: boolean;
  image: string;
  gallery?: string[];
};
export type Catalog = { products: Product[]; categories: Category[] };
export type Order = {
  id: string;
  customer_name: string;
  customer_phone: string;
  created_at: string;
  status: string;
  subtotal: number;
  total: number | null;
  payment_status: string;
  payment_method: string;
  payment_reference: string;
  district: string;
  address: string;
  city: string;
  delivery_option: string;
  delivery_fee: number | null;
  notes: string;
  items: {
    product_id: string;
    product_name: string;
    price: number;
    quantity: number;
    image: string;
  }[];
};
export type Settings = {
  settings: Record<string, string> & { stripe_enabled: boolean };
  stripe_ready: boolean;
};
const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
const dateTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Mogadishu",
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});
export const usd = (value: number) => currency.format(value);
export const fmtDate = (value: string) => dateTime.format(new Date(value));
export const slugify = (name: string) =>
  name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
export const message = (error: unknown) =>
  error instanceof Error
    ? error.message
    : "Could not complete the request. Please try again.";

export class RequestError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function request<T>(
  endpoint: string,
  method = "GET",
  payload?: unknown,
): Promise<T> {
  const upload = payload instanceof FormData;
  const response = await fetch("/api/" + endpoint, {
    method,
    cache: "no-store",
    headers:
      !upload && payload ? { "Content-Type": "application/json" } : undefined,
    body: upload ? payload : JSON.stringify(payload),
    signal: AbortSignal.timeout(30000),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    if ([401, 403].includes(response.status) && endpoint !== "admin/session") {
      window.dispatchEvent(new Event("cg:signout"));
    }
    throw new RequestError(
      response.status,
      data?.error || "The server is unavailable. Please try again.",
    );
  }
  return data;
}

export function useResource<T>(endpoint: string) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const seq = useRef(0);
  const reload = useCallback(async () => {
    const current = ++seq.current;
    setBusy(true);
    setError("");
    try {
      const result = await request<T>(endpoint);
      if (seq.current === current) setData(result);
    } catch (err) {
      if (seq.current === current) setError(message(err));
    } finally {
      if (seq.current === current) setBusy(false);
    }
  }, [endpoint]);
  useEffect(() => {
    reload();
  }, [reload]);
  return { data, busy, reload, error };
}

export function LoadState({
  resource,
}: {
  resource: { busy: boolean; error: string; reload: () => void };
}) {
  return resource.error ? (
    <div className="a-alert" role="alert">
      <AlertCircle size={18} />
      {resource.error}
      <button type="button" onClick={resource.reload} className="a-btn">
        Retry
      </button>
    </div>
  ) : resource.busy ? (
    <div className="a-empty" role="status">
      <LoaderCircle className="a-spin" size={22} />
      Loading…
    </div>
  ) : null;
}

export function Header({
  title,
  sub,
  children,
}: {
  title: string;
  sub?: string;
  children?: ReactNode;
}) {
  return (
    <div className="a-head">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {children}
    </div>
  );
}

export function Badge({ status }: { status: string }) {
  return (
    <span className="a-badge" data-status={status}>
      {status}
    </span>
  );
}

export function Finder({
  value,
  onChange,
  hint,
}: {
  value: string;
  onChange: (value: string) => void;
  hint: string;
}) {
  return (
    <div className="a-search">
      <Search size={17} />
      <input
        type="search"
        value={value}
        aria-label={hint}
        placeholder={hint}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

export function Pager({
  page,
  setPage,
  count,
  limit,
}: {
  page: number;
  setPage: (n: number) => void;
  count: number;
  limit: number;
}) {
  if (count === 0) return <div className="a-empty">No results to show.</div>;
  return (
    <div className="a-pager">
      <span>
        {page * limit + 1}–{Math.min(count, (page + 1) * limit)} of {count}
      </span>
      <button
        className="a-btn"
        disabled={page === 0}
        onClick={() => setPage(page - 1)}
        aria-label="Previous page"
      >
        <ArrowLeft size={17} />
      </button>
      <button
        className="a-btn"
        disabled={(page + 1) * limit >= count}
        onClick={() => setPage(page + 1)}
        aria-label="Next page"
      >
        <ArrowRight size={17} />
      </button>
    </div>
  );
}

export function Editor({
  title,
  close,
  children,
  onSave,
  onDelete,
  submit = "Save changes",
  pending = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  onSave: (form: FormData) => Promise<void>;
  onDelete?: () => Promise<void>;
  submit?: string;
  pending?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const locked = busy || pending;
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      node.close();
      document.body.style.overflow = before;
    };
  }, []);
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await action();
      close();
    } catch (err) {
      setError(message(err));
      setBusy(false);
      setConfirm(false);
    }
  };
  return (
    <dialog
      className="a-drawer"
      ref={dialog}
      aria-labelledby="a-editor-title"
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        if (!locked) close();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!locked && !confirm) {
            const values = new FormData(e.currentTarget);
            run(() => onSave(values));
          }
        }}
      >
        <div className="a-drawer-top">
          <h2 id="a-editor-title">{title}</h2>
          <button
            type="button"
            className="a-icon"
            onClick={close}
            disabled={locked}
            aria-label="Close editor"
          >
            <X size={20} />
          </button>
        </div>
        <fieldset disabled={busy} className="a-body">
          {children}
        </fieldset>
        <div className="a-drawer-foot">
          {error && (
            <div role="alert" className="a-alert">
              {error}
            </div>
          )}
          {confirm && onDelete ? (
            <>
              <p>Delete this record permanently?</p>
              <div className="a-flex">
                <button
                  type="button"
                  disabled={locked}
                  className="a-btn"
                  onClick={() => setConfirm(false)}
                >
                  Keep record
                </button>
                <button
                  type="button"
                  disabled={locked}
                  className="a-btn primary"
                  onClick={() => run(onDelete)}
                >
                  Confirm delete
                </button>
              </div>
            </>
          ) : (
            <div className="a-flex">
              {onDelete && (
                <button
                  type="button"
                  disabled={locked}
                  className="a-delete"
                  onClick={() => setConfirm(true)}
                >
                  Delete
                </button>
              )}
              <button className="a-btn primary a-right" disabled={locked}>
                {busy ? "Saving…" : pending ? "Uploading…" : submit}
              </button>
            </div>
          )}
        </div>
      </form>
    </dialog>
  );
}

export function Photo({
  initial = "",
  name = "image",
  required = true,
}: {
  initial?: string;
  name?: string;
  required?: boolean;
}) {
  const [value, setValue] = useState(initial);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const upload = async (file: File) => {
    setError("");
    if (file.size > 5 * 1024 * 1024) {
      setError("Choose a file under 5 MB.");
      return;
    }
    setProgress("Uploading…");
    input.current?.setCustomValidity("Please wait for your upload to finish.");
    try {
      const body = new FormData();
      body.set("file", file);
      setValue(
        (await request<{ url: string }>("admin/upload", "POST", body)).url,
      );
    } catch (err) {
      setError(message(err));
    } finally {
      setProgress("");
      input.current?.setCustomValidity("");
    }
  };
  return (
    <div className="a-photo">
      {value && /^\/images\/|^https:\/\//.test(value) && (
        <div
          className="a-photo-preview"
          style={{ backgroundImage: "url(" + JSON.stringify(value) + ")" }}
        />
      )}
      <div>
        <label className="a-btn">
          <ImagePlus size={16} />
          {progress || "Upload image"}
          <input
            type="file"
            className="sr-only"
            disabled={!!progress}
            accept="image/jpeg,image/png,image/webp,image/avif"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) upload(file);
              e.target.value = "";
            }}
          />
        </label>
        {!progress && (
          <MediaPicker
            choose={(url) => {
              setValue(url);
              setError("");
            }}
          />
        )}
        <small className="block mt-2">JPG, PNG, AVIF or WebP · 5 MB</small>
      </div>
      <input
        aria-label="Image URL"
        ref={input}
        name={name}
        required={required}
        value={value}
        onChange={(e) => {
          if (!progress) setValue(e.target.value);
        }}
        aria-busy={!!progress}
        placeholder="https://… or /images/…"
      />
      {error && (
        <div className="a-alert" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}
