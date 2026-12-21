"use client";

import { useState } from "react";
import { ChevronRight, Plus } from "lucide-react";
import {
  Badge,
  Catalog,
  Editor,
  Finder,
  Header,
  LoadState,
  Pager,
  Photo,
  request,
  slugify,
  usd,
  useResource,
} from "@/components/admin/console";

export default function ProductsPage() {
  const resource = useResource<Catalog>("products?admin=1");
  const [groups, setGroups] = useState(false);
  const params = new URLSearchParams(
    typeof window === "undefined" ? "" : window.location.search,
  );
  const [q, setQ] = useState(params.get("id") || "");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState(params.get("status") || "");
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<string>();
  const [notice, setNotice] = useState("");
  const { products = [], categories = [] } = resource.data || {};
  const items = products.filter(
    (p) =>
      (!category || category === p.category_id) &&
      (!status ||
        (status === "hidden"
          ? !p.active
          : status === "low"
            ? p.active && p.stock <= 5
            : status === "featured"
              ? p.featured
              : p.active)),
  );
  const rows = (groups ? categories : items).filter((p) =>
    [p.name_en, p.name_so, p.id]
      .join(" ")
      .toLowerCase()
      .includes(q.trim().toLowerCase()),
  );
  const limit = 20,
    current = Math.max(0, Math.min(page, Math.ceil(rows.length / limit) - 1));
  const product = products.find((p) => p.id === selected);
  const group = categories.find((c) => c.id === selected);
  const row = groups ? group : product;
  const label = groups ? "category" : "product";
  const route = groups ? "categories" : "products";
  const save = async (data: FormData) => {
    const name = String(data.get("name_en")).trim(),
      slug = slugify(name).slice(0, 116);
    if (!row && !slug)
      throw new Error("Enter an English name containing letters or numbers.");
    const values = {
      ...Object.fromEntries(data),
      id: row?.id || (groups ? "cat-" : "") + slug,
    };
    const fields = groups
      ? { slug: group?.slug || slug }
      : {
          featured: data.has("featured"),
          active: data.has("active"),
          price: Number(data.get("price")),
          originalPrice: data.get("originalPrice")
            ? Number(data.get("originalPrice"))
            : null,
          stock: Number(data.get("stock")),
          category: categories.find((c) => c.id === data.get("category_id"))
            ?.name_en,
        };
    // Leave untouched stock alone when another checkout ran during an edit.
    const changes = Object.entries({ ...values, ...fields }).filter(
      ([key, value]) =>
        key !== "id" && (!row || Reflect.get(row, key) !== value),
    );
    if (!changes.length) return;
    await request(route, row ? "PATCH" : "POST", {
      id: values.id,
      ...Object.fromEntries(changes),
    });
    setNotice(name + " saved.");
    await resource.reload();
  };
  function changeTab(value: boolean) {
    setGroups(value);
    setPage(0);
    setQ("");
    setNotice("");
  }
  return (
    <>
      <Header
        title="Catalog"
        sub={
          resource.data
            ? products.length +
              (products.length === 1 ? " product" : " products") +
              " · " +
              categories.length +
              (categories.length === 1 ? " category" : " categories")
            : undefined
        }
      >
        <button
          disabled={!resource.data}
          className="a-btn primary"
          onClick={() => setSelected("")}
        >
          <Plus size={17} />
          Add {label}
        </button>
      </Header>
      <div className="a-tabs">
        <button aria-pressed={!groups} onClick={() => changeTab(false)}>
          Products
        </button>
        <button aria-pressed={groups} onClick={() => changeTab(true)}>
          Categories
        </button>
      </div>
      {notice && (
        <p role="status" className="a-notice">
          {notice}
        </p>
      )}
      <LoadState resource={resource} />
      {resource.data && (
        <div className="a-panel">
          <div className="a-tools">
            <Finder
              hint={groups ? "Search categories" : "Search products or ID"}
              value={q}
              onChange={(v) => {
                setQ(v);
                setPage(0);
              }}
            />
            {!groups && (
              <>
                <select
                  aria-label="Category"
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value);
                    setPage(0);
                  }}
                >
                  <option value="">All categories</option>
                  {categories.map((c) => (
                    <option value={c.id} key={c.id}>
                      {c.name_en}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Visibility or stock"
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value);
                    setPage(0);
                  }}
                >
                  <option value="">All products</option>
                  <option value="active">Active</option>
                  <option value="hidden">Hidden</option>
                  <option value="featured">Featured</option>
                  <option value="low">5 or fewer units</option>
                </select>
              </>
            )}
          </div>
          {rows.slice(current * limit, (current + 1) * limit).map((p) => (
            <button
              key={p.id}
              onClick={() => setSelected(p.id)}
              className="a-row"
            >
              <span
                className="a-thumb"
                style={{
                  backgroundImage: "url(" + JSON.stringify(p.image) + ")",
                }}
              />
              <span className="a-grow">
                <strong>{p.name_en}</strong>
                <small>
                  {"stock" in p
                    ? categories.find((c) => c.id === p.category_id)?.name_en
                    : p.name_so}
                </small>
              </span>
              {"stock" in p ? (
                <>
                  <span className="a-wide">
                    <Badge status={p.active ? "active" : "hidden"} />
                  </span>
                  <span className="a-cost">
                    <strong>{usd(p.price)}</strong>
                    <small className={p.stock <= 5 ? "a-warn" : ""}>
                      {p.stock} left
                      {!p.active && (
                        <span className="a-small-only"> · Hidden</span>
                      )}
                    </small>
                  </span>
                </>
              ) : (
                <small>
                  {products.filter((x) => x.category_id === p.id).length} items
                </small>
              )}
              <ChevronRight size={16} />
            </button>
          ))}
          <Pager
            count={rows.length}
            page={current}
            setPage={setPage}
            limit={limit}
          />
        </div>
      )}
      {selected !== undefined && (
        <Editor
          title={(row ? "Edit " : "Add ") + label}
          close={() => setSelected(undefined)}
          onSave={save}
          onDelete={
            row
              ? async () => {
                  await request(
                    route + "?id=" + encodeURIComponent(row.id),
                    "DELETE",
                  );
                  setNotice(row.name_en + " deleted.");
                  await resource.reload();
                }
              : undefined
          }
        >
          <Photo initial={row?.image} />
          <label>
            English name
            <input
              name="name_en"
              required
              defaultValue={row?.name_en}
              maxLength={120}
            />
          </label>
          <label>
            Somali name
            <input
              name="name_so"
              required
              defaultValue={row?.name_so}
              maxLength={120}
            />
          </label>
          {!groups && (
            <>
              <label>
                Category
                <select
                  name="category_id"
                  required
                  defaultValue={product?.category_id || category}
                >
                  <option value="">Select category</option>
                  {categories.map((c) => (
                    <option value={c.id} key={c.id}>
                      {c.name_en}
                    </option>
                  ))}
                </select>
              </label>
              <div className="a-pair">
                <label>
                  Price (USD)
                  <input
                    type="number"
                    name="price"
                    required
                    min="0.01"
                    step="0.01"
                    defaultValue={product?.price}
                  />
                </label>
                <label>
                  Original price (USD)
                  <input
                    type="number"
                    name="originalPrice"
                    min="0.01"
                    step="0.01"
                    defaultValue={product?.originalPrice || ""}
                  />
                </label>
              </div>
              <label>
                In stock
                <input
                  type="number"
                  name="stock"
                  required
                  min="0"
                  defaultValue={product?.stock ?? 0}
                />
              </label>
              <label className="a-check">
                <input
                  type="checkbox"
                  name="active"
                  defaultChecked={product?.active ?? true}
                />
                Visible to shoppers
              </label>
              <label className="a-check">
                <input
                  type="checkbox"
                  name="featured"
                  defaultChecked={product?.featured}
                />
                Featured product
              </label>
              <label>
                English description
                <textarea
                  name="description_en"
                  rows={3}
                  defaultValue={product?.description_en}
                />
              </label>
              <label>
                Somali description
                <textarea
                  name="description_so"
                  rows={3}
                  defaultValue={product?.description_so}
                />
              </label>
            </>
          )}
        </Editor>
      )}
    </>
  );
}
