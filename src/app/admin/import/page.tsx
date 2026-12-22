"use client";
import Link from "next/link";
import { MediaPicker } from "@/components/admin/media-picker";
import { useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Download,
  FileSpreadsheet,
  FileText,
  FileUp,
  Layers3,
  LoaderCircle,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import {
  type Catalog,
  Header,
  LoadState,
  message,
  Pager,
  request,
  useResource,
} from "@/components/admin/console";
import { type Draft, itemId, prepare, review, textRows, template } from "./parse";
import { readFile } from "./files";
import { maxItems } from "./common";
import { maxGalleryPhotos } from "@/lib/gallery";
import s from "./import.module.css";

const perPage = 8;
export default function ProductImport() {
  const resource = useResource<Catalog>("products?admin=1");
  const fileInput = useRef<HTMLInputElement>(null);
  const [paste, setPaste] = useState(false);
  const [text, setText] = useState("");
  const [group, setGroup] = useState("");
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState<Draft[]>([]);
  const [source, setSource] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const [drag, setDrag] = useState(false);
  const categories = resource.data?.categories || [];
  const checked = resource.data ? review(rows, resource.data) : [];
  const errors = checked.filter((item) => item.issue).length;
  const ready = checked.length - errors;
  const start = Math.min(page, Math.max(0, Math.ceil(rows.length / perPage) - 1));
  const options = categories.map((c) => (
    <option key={c.id} value={c.id}>
      {c.name_en}
    </option>
  ));
  function reset() {
    setError("");
    setSaved(0);
    setRows([]);
    setConfirm(false);
    setPage(0);
  }
  async function extract(file?: File) {
    if (busy || !resource.data) return;
    setBusy(true);
    reset();
    try {
      const data = file ? await readFile(file) : textRows(text);
      setRows(prepare(data, categories, group));
      setSource(file?.name || "Pasted list");
    } catch (ex) {
      setError(
        file?.name.toLowerCase().endsWith(".xlsx") && ex instanceof Error && "code" in ex
          ? "Unable to read this workbook. Try saving as XLSX or CSV."
          : message(ex),
      );
    } finally {
      setBusy(false);
    }
  }
  function edit(i: number, key: keyof Draft, value: string) {
    setRows((prev) => prev.map((row, n) => (n === i ? { ...row, [key]: value } : row)));
    setError("");
  }
  async function save() {
    if (!ready || errors || busy || !confirm) return;
    setBusy(true);
    setError("");
    try {
      const payload = { drafts: checked.map((item) => item.draft) };
      if (new Blob([JSON.stringify(payload)]).size > 65536)
        throw Error("This batch is too large. Use shorter descriptions or fewer products.");
      const data = await request<{ created: number }>("admin/import", "POST", payload);
      reset();
      setSaved(data.created);
      setText("");
      await resource.reload();
    } catch (ex) {
      setError(message(ex));
      setConfirm(false);
      void resource.reload();
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Header title="Import products" sub="Bring a supplier list into your catalog.">
        <Link href="/admin/products" className="a-btn">
          Catalog <ArrowRight size={16} />
        </Link>
      </Header>
      <LoadState resource={resource} />
      {saved > 0 && (
        <div className="a-notice" role="status">
          <CheckCircle2 size={20} />
          {saved} hidden {saved === 1 ? "draft" : "drafts"} created.
          <Link href="/admin/products?status=hidden">
            <u>Open drafts</u>
          </Link>
        </div>
      )}
      {error && (
        <div className="a-alert" role="alert">
          <AlertCircle size={18} />
          {error}
        </div>
      )}
      {!rows.length ? (
        <div className={s.start}>
          <section className={"a-panel " + s.source}>
            <div className={s.tabs}>
              <button
                aria-pressed={!paste}
                onClick={() => {
                  setPaste(false);
                  setError("");
                }}
              >
                <FileUp size={17} />
                Upload file
              </button>
              <button
                aria-pressed={paste}
                onClick={() => {
                  setPaste(true);
                  setError("");
                }}
              >
                <ClipboardList size={17} />
                Paste list
              </button>
            </div>
            <label>
              Default category
              <select value={group} disabled={busy} onChange={(e) => setGroup(e.target.value)}>
                <option value="">Choose per product</option>
                {options}
              </select>
              <small>Applies only where the category is blank.</small>
            </label>
            {paste ? (
              <>
                <label>
                  Product list
                  <textarea
                    rows={7}
                    value={text}
                    maxLength={300000}
                    onChange={(e) => setText(e.target.value)}
                    placeholder={"Glass jug — $12 x 4\nServing tray — $8\nTea set — $15 x 2"}
                  />
                  <small>
                    Paste spreadsheet cells or one item per line with a price in USD. Add x followed by the
                    stock count if known.
                  </small>
                </label>
                <button
                  disabled={busy || !resource.data || !text.trim()}
                  className="a-btn primary"
                  onClick={() => extract()}
                >
                  Extract products <ArrowRight size={16} />
                </button>
              </>
            ) : (
              <>
                <input
                  hidden
                  type="file"
                  aria-label="Choose product file"
                  ref={fileInput}
                  accept=".xlsx,.csv,.tsv,.txt,.pdf"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (file) void extract(file);
                  }}
                />
                <button
                  disabled={busy || !resource.data}
                  className={s.drop}
                  data-drag={drag}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDrag(true);
                  }}
                  onDragLeave={() => setDrag(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDrag(false);
                    if (e.dataTransfer.files[0]) void extract(e.dataTransfer.files[0]);
                  }}
                  onClick={() => fileInput.current?.click()}
                >
                  <span className={s.art} aria-hidden>
                    <FileText />
                    <FileSpreadsheet />
                    <FileUp />
                  </span>
                  <strong>{busy ? "Reading products…" : "Choose a file or drop it here"}</strong>
                  <span>Excel (.xlsx), CSV, TSV, TXT or text PDF</span>
                  <small>Up to 5 MB · {maxItems} rows · 12 PDF pages</small>
                </button>
              </>
            )}
            <div className={s.hint}>
              <ShieldCheck size={17} />
              Files stay on this device. Only reviewed rows go to the store.
            </div>
          </section>
          <aside className={"a-panel " + s.guide}>
            <div className={s.ribbon}>
              <FileSpreadsheet size={24} />
              Product template
            </div>
            <div className={s.sheet} aria-hidden>
              <span>Product</span>
              <span>Price</span>
              <span>Stock</span>
              <b>Glass jug</b>
              <b>$12</b>
              <b>4</b>
              <b>Serving tray</b>
              <b>$8</b>
              <b>0</b>
            </div>
            <div className={s.downloads}>
              <button
                className="a-btn"
                onClick={async () => {
                  try {
                    (await import("./spreadsheet")).downloadTemplate();
                  } catch {
                    setError("Cannot download Excel. Try CSV instead.");
                  }
                }}
              >
                <Download size={15} />
                Excel
              </button>
              <a
                className="a-btn"
                download="Carwo-Gobsan-Products.csv"
                href={"data:text/csv;charset=utf-8," + encodeURIComponent(template)}
              >
                <Download size={15} />
                CSV
              </a>
            </div>
            <h2>Before you import</h2>
            <p>
              Use name and price headings on the first visible sheet. Replace formulas with values. For a PDF,
              use selectable text with one price per line.
            </p>
            <p>
              Products start hidden with zero stock unless you supply a quantity. Put the cover URL in{" "}
              <b>image</b>. In <b>gallery</b>, enter up to {maxGalleryPhotos} extra photo URLs, one per line
              in the same cell. You can also add photos in the catalog later.
            </p>
          </aside>
        </div>
      ) : (
        <section className={"a-panel " + s.review}>
          <div className={s.summary}>
            <div>
              <h2>{confirm ? "Confirm import" : "Review products"}</h2>
              <p>{source}</p>
            </div>
            <span className={s.count}>
              <CheckCircle2 size={17} />
              {ready} ready
            </span>
            {errors > 0 && (
              <button
                className={s.errors}
                onClick={() => setPage(Math.floor(checked.findIndex((i) => i.issue) / perPage))}
              >
                <AlertCircle size={17} />
                {errors} to fix
              </button>
            )}
          </div>
          {confirm ? (
            <div className={s.confirm}>
              <Layers3 size={36} />
              <h2>
                Create {ready} hidden {ready === 1 ? "product" : "products"}?
              </h2>
              <p>
                {rows.filter((r) => !r.image.trim()).length} without a supplied image ·{" "}
                {rows.filter((r) => Number(r.stock) === 0).length} with zero stock
              </p>
              <p>
                Existing products stay unchanged. Review photos, translations and stock in Catalog before
                publishing.
              </p>
              <div className={s.actions}>
                <button disabled={busy} className="a-btn" onClick={() => setConfirm(false)}>
                  Back to review
                </button>
                <button disabled={busy} className="a-btn primary" onClick={save}>
                  {busy ? <LoaderCircle size={16} className="a-spin" /> : <CheckCircle2 size={16} />}Create
                  drafts
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className={s.info}>
                <p>
                  Check prices and quantities. Blank photos use the store logo and missing Somali names use
                  the English name. Imported products are always hidden.
                </p>
                {rows.some((r) => !r.category_id) && (
                  <select
                    aria-label="Set missing categories"
                    value=""
                    onChange={(e) => {
                      const chosen = e.target.value;
                      setRows((prev) => prev.map((r) => (r.category_id ? r : { ...r, category_id: chosen })));
                    }}
                  >
                    <option value="">Fill blank categories</option>
                    {options}
                  </select>
                )}
              </div>
              {rows.slice(start * perPage, (start + 1) * perPage).map((row, j) => {
                const i = start * perPage + j;
                const field = (key: keyof Draft, label: string, numeric = false, placeholder = "") => (
                  <label>
                    {label}
                    <input
                      value={row[key]}
                      onChange={(e) => edit(i, key, e.target.value)}
                      placeholder={placeholder}
                      inputMode={numeric ? (key === "stock" ? "numeric" : "decimal") : "text"}
                    />
                  </label>
                );
                return (
                  <div className={s.row} key={i}>
                    <div className={s.fields}>
                      <strong>#{i + 1}</strong>
                      {field("name_en", "Product name")}
                      {field("price", "Price (USD)", true)}
                      {field("stock", "Stock", true)}
                      <label>
                        Category
                        <select
                          value={row.category_id}
                          onChange={(e) => edit(i, "category_id", e.target.value)}
                        >
                          <option value="">Choose category</option>
                          {row.category_id && !categories.some((c) => c.id === row.category_id) && (
                            <option value={row.category_id}>Unknown · {row.category_id}</option>
                          )}
                          {options}
                        </select>
                      </label>
                      <button
                        className="a-delete"
                        aria-label={"Remove row " + (i + 1)}
                        onClick={() => {
                          setRows((prev) => prev.filter((_, n) => n !== i));
                          setError("");
                        }}
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                    {checked[i]?.issue && (
                      <div className={s.problem}>
                        <AlertCircle size={14} />
                        {checked[i].issue}
                      </div>
                    )}
                    <details>
                      <summary>
                        Product ID, photos and translations
                        {!!checked[i]?.draft.gallery.length && (
                          <> · {checked[i].draft.gallery.length} extra</>
                        )}
                      </summary>
                      <div className={s.more}>
                        {field("id", "Product ID", false, itemId(row))}
                        {field("name_so", "Somali name", false, row.name_en)}
                        <div className={s.image}>
                          {field("image", "Cover photo URL", false, "https://…")}
                          <MediaPicker choose={(url) => edit(i, "image", url)} />
                        </div>
                        {field("originalPrice", "Original price (USD)", true)}
                        {field("description_en", "Description")}
                        {field("description_so", "Somali description")}
                        <div className={s.gallery}>
                          <label>
                            Extra photos
                            <textarea
                              rows={3}
                              value={row.gallery}
                              onChange={(e) => edit(i, "gallery", e.target.value)}
                              placeholder="One image URL per line"
                              spellCheck={false}
                            />
                            <small>
                              Up to {maxGalleryPhotos} angles, in display order. Leave the cover out.
                            </small>
                          </label>
                          {(checked[i]?.draft.gallery.length ?? 0) < maxGalleryPhotos && (
                            <MediaPicker
                              choose={(url) =>
                                edit(i, "gallery", [row.gallery.trim(), url].filter(Boolean).join("\n"))
                              }
                            />
                          )}
                        </div>
                      </div>
                    </details>
                  </div>
                );
              })}
              {rows.length > perPage && (
                <Pager count={rows.length} page={start} limit={perPage} setPage={setPage} />
              )}
              <div className={s.actions}>
                <button className="a-btn" onClick={reset}>
                  Start over
                </button>
                <button
                  disabled={!!errors || !ready || !!resource.error}
                  className="a-btn primary"
                  onClick={() => setConfirm(true)}
                >
                  Continue <ArrowRight size={16} />
                </button>
              </div>
            </>
          )}
        </section>
      )}
    </>
  );
}
