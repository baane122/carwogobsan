"use client";

import { useState } from "react";
import { ExternalLink, Eye, EyeOff, Minus, Plus, Star } from "lucide-react";
import {
  Editor,
  Photo,
  request,
  slugify,
  usd,
  type Product,
  type Category,
  type Catalog,
} from "@/components/admin/console";
import { ProductPhotos } from "./photos";
import s from "./merch.module.css";

export type Edit =
  | { mode: "category"; category?: Category }
  | { mode: "product"; product?: Product }
  | { mode: "quick" | "duplicate"; product: Product };

function PriceStock({ product, copy }: { product?: Product; copy: boolean }) {
  const [price, setPrice] = useState(String(product?.price ?? ""));
  const [stock, setStock] = useState(String(copy ? 0 : (product?.stock ?? 0)));
  const total = Number(stock) * Number(price);
  return (
    <>
      <div className="a-pair">
        <label>
          Price (USD)
          <input
            name="price"
            required
            type="number"
            min="0.01"
            max="999999.99"
            step="0.01"
            inputMode="decimal"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
        </label>
        <label>
          Original price (USD)
          <input
            name="originalPrice"
            type="number"
            min="0.01"
            max="9999999"
            step="0.01"
            inputMode="decimal"
            placeholder="Optional"
            defaultValue={product?.originalPrice || ""}
          />
        </label>
      </div>
      <div className={s.inventory}>
        <div>
          <label htmlFor="stock">In stock</label>
          <div className={s.step}>
            <button
              aria-label="Remove one unit"
              type="button"
              disabled={Number(stock) <= 0}
              onClick={() => setStock(String(Math.max(0, Number(stock) - 1)))}
            >
              <Minus size={16} />
            </button>
            <input
              name="stock"
              id="stock"
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              type="number"
              min={0}
              max={1000000}
              step={1}
              inputMode="numeric"
              required
            />
            <button
              aria-label="Add one unit"
              type="button"
              disabled={Number(stock) >= 1000000}
              onClick={() => setStock(String(Math.min(1000000, Number(stock) + 1)))}
            >
              <Plus size={16} />
            </button>
          </div>
        </div>
        <div>
          <small>Retail value</small>
          <strong>{total >= 0 && Number.isFinite(total) ? usd(total) : "—"}</strong>
        </div>
      </div>
    </>
  );
}

export function CatalogEditor({
  edit,
  catalog,
  categoryId,
  close,
  saved,
}: {
  edit: Edit;
  catalog: Catalog;
  categoryId: string;
  close: () => void;
  saved: (text: string) => Promise<void>;
}) {
  const group = edit.mode === "category";
  const copy = edit.mode === "duplicate";
  const quick = edit.mode === "quick";
  const product = !group ? edit.product : undefined;
  const category = group ? edit.category : undefined;
  const current = copy ? undefined : product || category;
  const route = group ? "categories" : "products";
  const related = category ? catalog.products.filter((p) => p.category_id === category.id).length : 0;
  const [active, setActive] = useState(!copy && !!product?.active);
  const [english, setEnglish] = useState(
    copy ? product!.name_en.slice(0, 192) + " (copy)" : current?.name_en || "",
  );
  const [somali, setSomali] = useState(
    copy ? product!.name_so.slice(0, 192) + " (nuqul)" : current?.name_so || "",
  );
  const [uploading, setUploading] = useState(false);
  const [sku, setSku] = useState("");
  const slug = slugify(english).slice(0, 116);
  const generated = (group ? "cat-" : "") + slug;
  const id = current?.id || sku.trim() || generated;
  const label = group ? "category" : "product";

  async function save(data: FormData) {
    if (!current) {
      if (!slug && (group || !sku.trim())) throw Error("Enter a name containing letters or numbers.");
      if (catalog[route].some((p) => p.id === id))
        throw Error(
          group
            ? "This category already exists. Choose a different name."
            : "This product ID is in use. Enter a unique ID under Product details.",
        );
      if (group && catalog.categories.some((c) => c.slug === slug))
        throw Error("This category link is in use. Please change the name.");
    }
    const fields: Record<string, unknown> = {};
    if (!quick) {
      fields.name_en = english.trim();
      fields.name_so = somali.trim();
      if (uploading) throw Error("Wait for all photos to finish uploading.");
      if (data.has("photoUrl")) throw Error("Finish editing the photo link or cancel it before saving.");
      fields.image = String(data.get("image") || "").trim();
      if (!fields.image) throw Error("Add a cover photo before saving.");
      if (!group) {
        const gallery = data.getAll("gallery").map(String);
        if (!current || JSON.stringify(product?.gallery ?? []) !== JSON.stringify(gallery))
          fields.gallery = gallery;
      }
      if (!fields.name_en || !fields.name_so) throw Error("Add both English and Somali names.");
      if (group && !current) fields.slug = slug;
    }
    if (!group) {
      const selected = catalog.categories.find((c) => c.id === data.get("category_id"));
      if (!quick) {
        if (!selected) throw Error("Select a category.");
        if (!current || product?.category_id !== selected.id) {
          fields.category_id = selected.id;
          fields.category = selected.name_en;
        }
        fields.description_en = String(data.get("description_en"));
        fields.description_so = String(data.get("description_so"));
        fields.active = active;
        fields.featured = data.has("featured");
      }
      fields.price = Number(data.get("price"));
      fields.stock = Number(data.get("stock"));
      fields.originalPrice = data.get("originalPrice")
        ? Number(data.get("originalPrice"))
        : current && product?.originalPrice === 0
          ? 0
          : null;
    }
    const changes = Object.fromEntries(
      Object.entries(fields).filter(([k, v]) => !current || Reflect.get(current, k) !== v),
    );
    if (!Object.keys(changes).length) return;
    const editingPhotos = "gallery" in changes || "image" in changes;
    if (current && product && ("stock" in changes || "price" in changes || editingPhotos)) {
      const latest = await request<{ product: Product }>("products?admin=1&id=" + encodeURIComponent(id));
      if (
        editingPhotos &&
        (latest.product.image !== product.image ||
          JSON.stringify(latest.product.gallery ?? []) !== JSON.stringify(product.gallery ?? []))
      ) {
        throw Error(
          "Another editor changed the photos. Refresh the catalog before editing this product again.",
        );
      }
      if (
        ("stock" in changes && latest.product.stock !== product.stock) ||
        ("price" in changes && latest.product.price !== product.price)
      ) {
        throw Error(
          "Stock or price changed while you were editing. Close the editor, refresh the catalog and check the latest values.",
        );
      }
    }
    await request(route, current ? "PATCH" : "POST", { id, ...changes });
    await saved(english + " saved.");
  }
  return (
    <Editor
      title={copy ? "Duplicate as draft" : quick ? "Price & stock" : (current ? "Edit " : "Add ") + label}
      close={close}
      pending={uploading}
      submit={current ? "Save changes" : group ? "Add category" : active ? "Publish product" : "Save draft"}
      onSave={save}
      onDelete={
        current && !quick && !related
          ? async () => {
              await request(route + "?id=" + encodeURIComponent(current.id), "DELETE");
              await saved(current.name_en + " deleted.");
            }
          : undefined
      }
    >
      {quick ? (
        <>
          <div className={s.preview}>
            <span
              className="a-thumb"
              style={{ backgroundImage: "url(" + JSON.stringify(product?.image) + ")" }}
            />
            <div>
              <strong>{english}</strong>
              <small>{id}</small>
            </div>
          </div>
          <PriceStock product={product} copy={false} />
        </>
      ) : (
        <>
          {copy && (
            <p className={s.note}>
              This copy starts hidden with no stock. Change its name or product ID before saving.
            </p>
          )}
          <div className={s.section}>
            <h3>{group ? "Category" : "Product"} details</h3>
            {product?.active && !copy && (
              <a href={"/products/" + encodeURIComponent(id)} target="_blank" rel="noreferrer">
                View item <ExternalLink size={14} />
              </a>
            )}
          </div>
          <label>
            English name
            <input
              name="name_en"
              required
              value={english}
              onChange={(e) => setEnglish(e.target.value)}
              maxLength={group ? 150 : 200}
            />
          </label>
          <label>
            Somali name
            <input
              name="name_so"
              required
              value={somali}
              onChange={(e) => setSomali(e.target.value)}
              maxLength={200}
            />
          </label>
          {!group && (
            <>
              <label>
                Category
                <select name="category_id" required defaultValue={product?.category_id || categoryId}>
                  <option value="">Select category</option>
                  {catalog.categories.map((c) => (
                    <option value={c.id} key={c.id}>
                      {c.name_en}
                    </option>
                  ))}
                </select>
              </label>
              {!current ? (
                <label>
                  Product ID{" "}
                  <input
                    maxLength={150}
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    pattern="[a-zA-Z0-9_\-]+"
                    title="Use letters, digits, hyphens or underscores."
                    placeholder={generated || "Generated from English name"}
                  />
                </label>
              ) : (
                <small>Product ID · {id}</small>
              )}
            </>
          )}
          {group && !!related && (
            <p className={s.note}>
              Move the {related} linked {related === 1 ? "product" : "products"} to another category before
              deleting this one.
            </p>
          )}
          {group ? (
            <>
              <div className={s.section}>
                <h3>Category image</h3>
              </div>
              <Photo initial={category?.image} />
            </>
          ) : (
            <ProductPhotos product={product} setPending={setUploading} />
          )}
          {!group && (
            <>
              <div className={s.section}>
                <h3>Price & stock</h3>
              </div>
              <PriceStock product={product} copy={copy} />
              <div className={s.section}>
                <h3>Storefront</h3>
              </div>
              <div className={s.visibility}>
                <label className="a-check">
                  {active ? <Eye size={17} /> : <EyeOff size={17} />}Visible to shoppers
                  <input
                    name="active"
                    type="checkbox"
                    checked={active}
                    onChange={(e) => setActive(e.target.checked)}
                  />
                </label>
                <label className="a-check">
                  <Star size={17} />
                  Featured product
                  <input name="featured" type="checkbox" defaultChecked={!copy && product?.featured} />
                </label>
              </div>
              <label>
                English description
                <textarea
                  rows={3}
                  name="description_en"
                  defaultValue={product?.description_en}
                  maxLength={4000}
                />
              </label>
              <label>
                Somali description
                <textarea
                  rows={3}
                  name="description_so"
                  defaultValue={product?.description_so}
                  maxLength={4000}
                />
              </label>
            </>
          )}
        </>
      )}
    </Editor>
  );
}
