"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowDownUp,
  ChevronRight,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  PackageOpen,
  Pencil,
  Plus,
  RefreshCw,
  Star,
  TriangleAlert,
  X,
} from "lucide-react";
import {
  type Catalog,
  type Product,
  Editor,
  Finder,
  Header,
  LoadState,
  Pager,
  request,
  message,
  usd,
  useResource,
} from "@/components/admin/console";
import { CatalogEditor, type Edit } from "./editor";
import s from "./merch.module.css";

const filters = [
  { id: "active", label: "Live", icon: Eye, match: (p: Product) => p.active },
  { id: "hidden", label: "Hidden", icon: EyeOff, match: (p: Product) => !p.active },
  { id: "low", label: "Low stock", icon: TriangleAlert, match: (p: Product) => p.active && p.stock <= 5 },
  { id: "empty", label: "Sold out", icon: PackageOpen, match: (p: Product) => p.active && p.stock === 0 },
  { id: "featured", label: "Featured", icon: Star, match: (p: Product) => p.active && p.featured },
];

const actions = [
  { name: "Publish", key: "active", value: true },
  { name: "Hide", key: "active", value: false },
  { name: "Feature", key: "featured", value: true },
  { name: "Unfeature", key: "featured", value: false },
] as const;

function download(items: Product[], catalog: Catalog) {
  const lines: (string | number | boolean | null)[][] = [
    [
      "id",
      "name_en",
      "name_so",
      "category",
      "price",
      "stock",
      "image",
      "description_en",
      "description_so",
      "originalPrice",
      "active",
      "featured",
    ],
  ];
  for (const p of items) {
    const name = catalog.categories.find((c) => c.id === p.category_id)?.name_en || p.category_id;
    lines.push([
      p.id,
      p.name_en,
      p.name_so,
      name,
      p.price,
      p.stock,
      p.image,
      p.description_en,
      p.description_so,
      p.originalPrice || null,
      p.active,
      p.featured,
    ]);
  }
  const csv = lines
    .map((row) =>
      row
        .map((cell) => {
          const value = String(cell ?? "");
          // Ensure text from supplier files cannot be evaluated as a spreadsheet formula.
          const safe = /^\s*[=+@-]/.test(value) ? "'" + value : value;
          return '"' + safe.replaceAll('"', '""') + '"';
        })
        .join(","),
    )
    .join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  a.download = "Gobsan-products-" + new Date().toISOString().slice(0, 10) + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

function Bulk({
  items,
  action,
  close,
  finish,
}: {
  items: Product[];
  action: (typeof actions)[number];
  close: () => void;
  finish: (failures: string[], text: string) => Promise<void>;
}) {
  const [progress, setProgress] = useState(0);
  const changed = items.filter((item) => item[action.key] !== action.value);
  return (
    <Editor
      title={action.name + " products"}
      close={close}
      submit={"Confirm " + action.name.toLowerCase()}
      onSave={async () => {
        const failed: string[] = [];
        let reason = "";
        for (const item of changed) {
          try {
            await request("products", "PATCH", { id: item.id, [action.key]: action.value });
          } catch (error) {
            failed.push(item.id);
            reason = message(error);
          }
          setProgress((n) => n + 1);
        }
        await finish(
          failed,
          changed.length -
            failed.length +
            " updated." +
            (failed.length ? " " + failed.length + " failed and remain selected. " + reason : ""),
        );
      }}
    >
      <p>
        {action.name} {changed.length} {changed.length === 1 ? "item" : "items"} in the store?{" "}
        {action.key === "featured" && "Hidden products stay hidden."}
      </p>
      {progress > 0 && (
        <div className={s.progress} role="status">
          <progress value={progress} max={changed.length} />
          {progress} of {changed.length}
        </div>
      )}
      {changed.map((item) => (
        <div key={item.id} className={s.preview}>
          <span
            className="a-thumb"
            style={{ backgroundImage: "url(" + JSON.stringify(item.image) + ")" }}
          />
          <div>
            <strong>{item.name_en}</strong>
            <small>
              {usd(item.price)} · {item.stock} left
            </small>
          </div>
        </div>
      ))}
    </Editor>
  );
}

export default function ProductsPage() {
  const resource = useResource<Catalog>("products?admin=1");
  const [groups, setGroups] = useState(false);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("");
  const [page, setPage] = useState(0);
  const [edit, setEdit] = useState<Edit>();
  const [selected, setSelected] = useState<string[]>([]);
  const [bulk, setBulk] = useState<(typeof actions)[number]>();
  const [notice, setNotice] = useState("");
  const [warning, setWarning] = useState(false);
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    setQ(params.get("id") || "");
    setStatus(params.get("status") || "");
    const create = () => setEdit({ mode: "product" });
    if (params.get("new") === "1") create();
    window.addEventListener("cg:new-product", create);
    return () => window.removeEventListener("cg:new-product", create);
  }, []);
  const catalog = resource.data;
  const { products = [], categories = [] } = catalog || {};
  const match = filters.find((f) => f.id === status)?.match;
  const items = products.filter((p) => (!category || category === p.category_id) && (!match || match(p)));
  const query = q.trim().toLowerCase();
  const rows = (groups ? categories : items).filter((p) =>
    [p.name_en, p.name_so, p.id].join(" ").toLowerCase().includes(query),
  );
  if (sort)
    rows.sort((a, b) => {
      if ("stock" in a && "stock" in b) {
        if (sort === "low") return a.stock - b.stock;
        if (sort === "high") return b.stock - a.stock;
        if (sort === "cheap") return a.price - b.price;
        if (sort === "costly") return b.price - a.price;
      }
      return a.name_en.localeCompare(b.name_en);
    });
  const limit = 20,
    current = Math.max(0, Math.min(page, Math.ceil(rows.length / limit) - 1));
  const visible = rows.slice(current * limit, (current + 1) * limit);
  const picked = products.filter((p) => selected.includes(p.id));
  const all = visible.length > 0 && visible.every((p) => selected.includes(p.id));
  const some = visible.some((p) => selected.includes(p.id));
  function reset() {
    setPage(0);
    setSelected([]);
    setNotice("");
  }
  function tab(value: boolean) {
    setGroups(value);
    setQ("");
    setCategory("");
    setStatus("");
    setSort("");
    reset();
  }
  async function finish(failed: string[], text: string) {
    setNotice(text);
    setWarning(!!failed.length);
    setSelected(failed);
    await resource.reload();
  }
  return (
    <>
      <Header
        title="Catalog"
        sub={
          catalog
            ? products.length +
              (products.length === 1 ? " product · " : " products · ") +
              categories.length +
              (categories.length === 1 ? " category" : " categories")
            : undefined
        }
      >
        <div className={s.buttons}>
          <Link className="a-btn" href="/admin/import">
            <FileSpreadsheet size={17} />
            Import
          </Link>
          <button
            disabled={!catalog}
            className="a-btn primary"
            onClick={() => setEdit(groups ? { mode: "category" } : { mode: "product" })}
          >
            <Plus size={17} />
            Add {groups ? "category" : "product"}
          </button>
        </div>
      </Header>
      <div className="a-tabs">
        <button aria-pressed={!groups} onClick={() => tab(false)}>
          Products
        </button>
        <button aria-pressed={groups} onClick={() => tab(true)}>
          Categories
        </button>
        <button
          className="a-right"
          title="Refresh catalog"
          aria-label="Refresh catalog"
          disabled={resource.busy}
          onClick={() => {
            reset();
            void resource.reload();
          }}
        >
          <RefreshCw size={16} />
        </button>
      </div>
      <LoadState resource={resource} />
      {catalog && (
        <>
          {!groups && (
            <div className={s.metrics} role="group" aria-label="Filter by status">
              {filters.map(({ id, label, icon: Icon, match }) => (
                <button
                  key={id}
                  aria-pressed={status === id}
                  data-id={id}
                  title={id === "low" ? "Live products with 5 units or fewer" : label}
                  onClick={() => {
                    setStatus(status === id ? "" : id);
                    reset();
                  }}
                >
                  <span>
                    <Icon size={16} />
                    {label}
                  </span>
                  <strong>{products.filter(match).length}</strong>
                </button>
              ))}
            </div>
          )}
          {notice && (
            <div role={warning ? "alert" : "status"} className={warning ? "a-alert" : "a-notice"}>
              {notice}
              <button className="a-right" aria-label="Dismiss" onClick={() => setNotice("")}>
                <X size={16} />
              </button>
            </div>
          )}
          <div className="a-panel">
            <div className={s.tools} data-categories={groups}>
              <Finder
                hint={groups ? "Search categories" : "Search products or ID"}
                value={q}
                onChange={(v) => {
                  setQ(v);
                  reset();
                }}
              />
              {!groups && (
                <select
                  aria-label="Category"
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value);
                    reset();
                  }}
                >
                  <option value="">All categories</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name_en}
                    </option>
                  ))}
                </select>
              )}
              <div className={s.sort}>
                <ArrowDownUp size={14} />
                <select
                  aria-label="Sort by"
                  value={sort}
                  onChange={(e) => {
                    setSort(e.target.value);
                    reset();
                  }}
                >
                  <option value="">{groups ? "Original order" : "Newest first"}</option>
                  <option value="name">Name A–Z</option>
                  {!groups && (
                    <>
                      <option value="low">Stock ↑</option>
                      <option value="high">Stock ↓</option>
                      <option value="cheap">Price ↑</option>
                      <option value="costly">Price ↓</option>
                    </>
                  )}
                </select>
              </div>
              {(category || q || status) && (
                <button className={s.clear} onClick={() => tab(groups)}>
                  Clear filters <X size={14} />
                </button>
              )}
            </div>
            {!groups && (
              <div className={s.toolbar}>
                <label className="a-check">
                  <input
                    type="checkbox"
                    aria-label="Select page"
                    checked={all}
                    disabled={!visible.length}
                    ref={(el) => {
                      if (el) el.indeterminate = !all && some;
                    }}
                    onChange={() => setSelected(all ? [] : visible.map((p) => p.id))}
                  />
                  {picked.length ? picked.length + " selected" : "Select page"}
                </label>
                <button
                  disabled={!rows.length}
                  onClick={() =>
                    download(
                      picked.length ? picked : rows.filter((r): r is Product => "stock" in r),
                      catalog,
                    )
                  }
                >
                  <Download size={16} />
                  Export CSV
                </button>
              </div>
            )}
            {!!picked.length && (
              <div className={s.actions}>
                {actions.map((a) => (
                  <button
                    key={a.name}
                    className="a-btn"
                    onClick={() => setBulk(a)}
                    disabled={!picked.some((p) => p[a.key] !== a.value)}
                  >
                    {a.name}
                  </button>
                ))}
                <button aria-label="Clear selection" className="a-icon" onClick={() => setSelected([])}>
                  <X size={16} />
                </button>
              </div>
            )}
            {visible.map((row) => {
              const p = "stock" in row ? row : null;
              const open = () =>
                setEdit(
                  "stock" in row
                    ? { mode: "product", product: row }
                    : { mode: "category", category: row },
                );
              return (
                <div key={row.id} className={s.row} data-picked={selected.includes(row.id)}>
                  {p && (
                    <input
                      type="checkbox"
                      aria-label={"Select " + row.name_en}
                      checked={selected.includes(row.id)}
                      onChange={(e) =>
                        setSelected(
                          e.target.checked
                            ? [...selected, row.id]
                            : selected.filter((id) => id !== row.id),
                        )
                      }
                    />
                  )}
                  <button className={s.item} onClick={open}>
                    <span
                      className="a-thumb"
                      style={{ backgroundImage: "url(" + JSON.stringify(row.image) + ")" }}
                    />
                    <span className="a-grow">
                      <strong>
                        {row.name_en} {p?.featured && <Star size={13} fill="currentColor" />}
                      </strong>
                      <small>
                        {p ? categories.find((c) => c.id === p.category_id)?.name_en : row.name_so}
                        {p && <span className="a-small-only">{p.active ? " · Live" : " · Hidden"}</span>}
                      </small>
                    </span>
                  </button>
                  {p ? (
                    <>
                      <span className={s.status} data-live={p.active}>
                        {p.active ? "Live" : "Hidden"}
                      </span>
                      <button
                        className={s.amount}
                        aria-label={"Edit price and stock for " + p.name_en}
                        title="Edit price and stock"
                        onClick={() => setEdit({ mode: "quick", product: p })}
                      >
                        <span>
                          <strong>{usd(p.price)}</strong>
                          <small className={p.stock <= 5 && p.active ? "a-warn" : ""}>
                            {p.stock} left
                          </small>
                        </span>
                        <ChevronRight size={14} />
                      </button>
                      <button
                        className={"a-icon " + s.duplicate}
                        aria-label={"Duplicate " + p.name_en}
                        title="Duplicate as draft"
                        onClick={() => setEdit({ mode: "duplicate", product: p })}
                      >
                        <Copy size={16} />
                      </button>
                    </>
                  ) : (
                    <small>
                      {products.filter((p) => p.category_id === row.id).length}{" "}
                      {products.filter((p) => p.category_id === row.id).length === 1 ? "item" : "items"}
                    </small>
                  )}
                  <button
                    className={"a-icon " + s.edit}
                    aria-label={"Edit " + row.name_en}
                    title="Edit details or delete"
                    onClick={open}
                  >
                    <Pencil size={16} />
                  </button>
                </div>
              );
            })}
            <Pager
              count={rows.length}
              page={current}
              limit={limit}
              setPage={(n) => {
                setSelected([]);
                setPage(n);
                document.querySelector(".a-tabs")?.scrollIntoView({ block: "center" });
              }}
            />
          </div>
          {edit && (
            <CatalogEditor
              edit={edit}
              categoryId={category}
              catalog={catalog}
              close={() => setEdit(undefined)}
              saved={(text) => finish([], text)}
            />
          )}
          {bulk && <Bulk items={picked} action={bulk} close={() => setBulk(undefined)} finish={finish} />}
        </>
      )}
    </>
  );
}
