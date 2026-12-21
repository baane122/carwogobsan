"use client";

import { useState } from "react";
import Image from "next/image";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Check,
  ChevronLeft,
  ChevronRight,
  EyeOff,
  ImagePlus,
  LayoutGrid,
  Megaphone,
  RotateCcw,
  Truck,
  X,
} from "lucide-react";
import {
  Catalog,
  Header,
  LoadState,
  message,
  request,
  Settings,
  usd,
  useResource,
} from "@/components/admin/console";
import {
  HomeConfig,
  HomeSlide,
  homeSettings,
  homeSlides,
  validBannerImage,
  validHomeConfig,
} from "@/lib/home-settings";
import s from "./studio.module.css";
import { MediaPicker } from "@/components/admin/media-picker";

const sections = {
  categories: "Shop by category",
  featured: "Featured picks",
  delivery: "Delivery & pickup",
  facebook: "As seen on Facebook",
  quote: "WhatsApp quotes",
};
const actions = [
  ["/products", "All products"],
  ["/products?featured=1", "Featured products"],
  ["/products?collection=facebook", "Facebook collection"],
  ["/cart#delivery", "Delivery prices"],
  ["/cart", "Shopping cart"],
  ["/track", "Track order"],
  ["/contact", "Shop location"],
  ["/about", "About us"],
  ["/saved", "Saved items"],
];
const announcements = { en: "Free delivery in Hargeisa", so: "Gaadhsiin bilaash ah gudaha Hargeysa" };
function read(settings: Settings["settings"]) {
  return {
    config: homeSettings(settings),
    en: settings.announcement_en || "",
    so: settings.announcement_so || "",
  };
}
function moved<T>(items: T[], index: number, delta: number) {
  const list = [...items];
  list.splice(index + delta, 0, ...list.splice(index, 1));
  return list;
}
function Preview({ slide }: { slide: ReturnType<typeof homeSlides>[number] }) {
  const dark = slide.scene === "custom" || slide.scene === "serve";
  return (
    <div className={s.preview} data-dark={dark} data-rider={slide.id === "rider" && !dark}>
      <Image src={slide.image} fill unoptimized alt="" />
      <div>
        <span>{slide.label}</span>
        <div className={s.title} data-custom={!!slide.headline}>
          {slide.headline || (
            <>
              {slide.first}
              <br />
              <i>{slide.last}</i>
            </>
          )}
        </div>
        <b>
          {slide.btn} <ArrowRight size={14} />
        </b>
      </div>
    </div>
  );
}

function Studio({ settings }: { settings: Settings["settings"] }) {
  const catalog = useResource<Catalog>("products?admin=1");
  const [published, setPublished] = useState(() => read(settings));
  const [draft, setDraft] = useState(published);
  const [selected, select] = useState(draft.config.slides[0].id);
  const [tab, choose] = useState(0);
  const [lang, setLang] = useState<"en" | "so">("en");
  const [busy, setBusy] = useState<"publish" | "upload" | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [query, setQuery] = useState("");
  const { config } = draft;
  const { slides, featuredIds } = config;
  const products = catalog.data?.products || [];
  const active = products.filter((p) => p.active);
  const jug = active.find((p) => p.id === "juice-service");
  const available = active
    .filter(
      (p) =>
        !featuredIds.includes(p.id) &&
        [p.name_en, p.name_so, p.id].join(" ").toLowerCase().includes(query.trim().toLowerCase()),
    )
    .slice(0, 8);
  const index = slides.findIndex((item) => item.id === selected);
  const item = slides[index];
  const count = slides.filter((item) => !item.hidden).length;
  const configChanged = JSON.stringify(config) !== JSON.stringify(published.config);
  const dirty = configChanged || draft.en !== published.en || draft.so !== published.so;
  const so = lang === "so";
  const views = homeSlides(
    {
      ...config,
      slides: slides.map((slide) => ({
        ...slide,
        hidden: false,
        image: slide.image && validBannerImage(slide.image) ? slide.image : undefined,
      })),
    },
    so,
    jug,
  );
  const current = views[index];
  const original = homeSlides(homeSettings({}), so, jug).find((slide) => slide.id === selected)!;
  const update = (value: Partial<typeof draft>) => {
    setError("");
    setSuccess(false);
    setDraft((previous) => ({ ...previous, ...value }));
  };
  const change = (value: Partial<HomeConfig>) => update({ config: { ...config, ...value } });
  const setSlide = (changes: Partial<HomeSlide>) =>
    change({ slides: slides.map((slide) => (slide.id === selected ? { ...slide, ...changes } : slide)) });
  async function upload(file: File) {
    if (file.size > 5242880) {
      setError("Choose an image up to 5 MB.");
      return;
    }
    setError("");
    setBusy("upload");
    try {
      const form = new FormData();
      form.set("file", file);
      const { url } = await request<{ url: string }>("admin/upload", "POST", form);
      if (!validBannerImage(url)) throw Error("The upload returned an invalid image.");
      setSlide({ image: url });
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(null);
    }
  }
  async function publish() {
    if (!dirty || busy) return;
    const changes: Record<string, string> = {};
    if (configChanged) {
      const normalized = {
        ...config,
        slides: slides.map((slide) =>
          Object.fromEntries(
            Object.entries(slide)
              .map(([key, value]) => [key, typeof value === "string" ? value.trim() : value])
              .filter(([, value]) => !!value),
          ),
        ),
      };
      const raw = JSON.stringify(normalized);
      if (!validHomeConfig(raw)) {
        const bad = slides.findIndex((slide) => slide.image?.trim() && !validBannerImage(slide.image.trim()));
        if (bad >= 0) {
          select(slides[bad].id);
          choose(0);
        }
        setError(
          bad >= 0
            ? "Check the image URL on banner " + (bad + 1) + "."
            : "Check your banner lengths, images and links. Keep at least one banner visible.",
        );
        return;
      }
      changes.home_config = raw;
    }
    if (draft.en !== published.en) changes.announcement_en = draft.en.trim();
    if (draft.so !== published.so) changes.announcement_so = draft.so.trim();
    setBusy("publish");
    setError("");
    try {
      const result = await request<Settings>("settings", "PATCH", changes);
      const next = read(result.settings);
      setPublished(next);
      setDraft(next);
      setSuccess(true);
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(null);
    }
  }
  const editor = (key: "label" | "headline" | "btn", name: string, placeholder: string, max: number) => {
    const id = `${key}_${lang}` as const;
    return (
      <label>
        {name}
        <input
          maxLength={max}
          value={item[id] || ""}
          placeholder={placeholder}
          onChange={(event) => setSlide({ [id]: event.target.value || undefined })}
        />
      </label>
    );
  };
  const languages = (
    <div className={s.languages} aria-label="Banner language">
      {(["en", "so"] as const).map((l) => (
        <button key={l} aria-pressed={lang === l} onClick={() => setLang(l)}>
          {l === "so" ? "Somali" : "English"}
        </button>
      ))}
    </div>
  );
  const options = [
    ...actions,
    ...(catalog.data?.categories || []).map((c) => ["/products?category=" + c.slug, c.name_en]),
    ...active.map((p) => ["/products/" + p.id, p.name_en]),
  ];
  return (
    <>
      <Header title="Homepage studio" sub="Arrange campaigns and choose what customers see." />
      <fieldset className={s.editor} disabled={!!busy}>
        <div className={s.tabs}>
          {(
            [
              [ImagePlus, "Banners"],
              [LayoutGrid, "Sections"],
              [Megaphone, "Notice"],
            ] as const
          ).map(([Icon, label], i) => (
            <button key={i} aria-pressed={tab === i} onClick={() => choose(i)}>
              <Icon size={16} />
              {label}
            </button>
          ))}
        </div>
        {tab === 0 && (
          <div className={s.columns}>
            <div className={s.left}>
              <div className={s.split}>
                <h2>Live preview</h2>
                {languages}
              </div>
              <Preview slide={current} />
              <div className={s.thumbs}>
                {views.map((view, i) => (
                  <button
                    key={view.id}
                    aria-pressed={selected === view.id}
                    aria-label={"Banner " + (i + 1)}
                    onClick={() => select(view.id)}
                  >
                    <Image src={view.image} alt="" unoptimized fill />
                    <span>{slides[i].hidden ? <EyeOff size={13} /> : i + 1}</span>
                  </button>
                ))}
              </div>
              <div className={s.split}>
                <p>{count} of 4 visible</p>
                <div className="a-flex">
                  <button
                    className="a-btn"
                    disabled={!index}
                    aria-label="Move banner earlier"
                    onClick={() => change({ slides: moved(slides, index, -1) })}
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    className="a-btn"
                    disabled={index === slides.length - 1}
                    aria-label="Move banner later"
                    onClick={() => change({ slides: moved(slides, index, 1) })}
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            </div>
            <div className="a-panel a-body">
              <div className={s.split}>
                <h2>Banner {index + 1}</h2>
                <label className="a-check">
                  <input
                    type="checkbox"
                    checked={!item.hidden}
                    disabled={count === 1 && !item.hidden}
                    onChange={(e) => setSlide({ hidden: !e.target.checked })}
                  />
                  Visible
                </label>
              </div>
              <div className={s.fields}>
                {editor("label", "Short label · " + lang.toUpperCase(), original.label, 42)}
                {editor(
                  "headline",
                  "Headline · " + lang.toUpperCase(),
                  original.first + " " + original.last,
                  70,
                )}
                {editor("btn", "Button text · " + lang.toUpperCase(), original.btn, 25)}
                <label>
                  Button destination
                  <select
                    value={item.path || ""}
                    onChange={(e) => setSlide({ path: e.target.value || undefined })}
                  >
                    <option value="">
                      Default ·{" "}
                      {
                        homeSlides(
                          { ...config, slides: [{ ...item, hidden: false, path: undefined }] },
                          so,
                          jug,
                        )[0].path
                      }
                    </option>
                    {item.path && !options.some(([path]) => path === item.path) && (
                      <option value={item.path}>{item.path}</option>
                    )}
                    <optgroup label="Store pages">
                      {actions.map(([path, name]) => (
                        <option key={path} value={path}>
                          {name}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Collections">
                      {catalog.data?.categories.map((c) => (
                        <option key={c.id} value={"/products?category=" + c.slug}>
                          {c.name_en}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Products">
                      {active.map((p) => (
                        <option key={p.id} value={"/products/" + p.id}>
                          {p.name_en} · {usd(p.price)}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </label>
              </div>
              <LoadState resource={catalog} />
              <div className={s.imageBox}>
                <label>
                  Banner image
                  <input
                    value={item.image || ""}
                    maxLength={2048}
                    placeholder={original.image}
                    onChange={(e) => setSlide({ image: e.target.value || undefined })}
                  />
                </label>
                <div className={s.split}>
                  <label className={"a-btn " + s.upload}>
                    <ImagePlus size={16} />
                    {busy === "upload" ? "Uploading…" : "Upload image"}
                    <input
                      className="sr-only"
                      type="file"
                      accept="image/png,image/jpeg,image/avif,image/webp"
                      onChange={(e) => {
                        const file = e.currentTarget.files?.[0];
                        e.currentTarget.value = "";
                        if (file) void upload(file);
                      }}
                    />
                  </label>
                  <MediaPicker choose={(url) => setSlide({ image: url })} />
                  <small>JPG, WebP, PNG or AVIF · 5 MB</small>
                </div>
                <small>
                  Use a wide image with the subject on the right. Links and artwork apply to both languages.
                </small>
              </div>
              <button
                className={s.reset}
                onClick={() =>
                  change({
                    slides: slides.map((slide) =>
                      slide.id === selected ? { id: selected, hidden: item.hidden } : slide,
                    ),
                  })
                }
              >
                <RotateCcw size={14} />
                Restore original banner
              </button>
            </div>
          </div>
        )}
        {tab === 1 && (
          <div className={s.columns}>
            <div className="a-panel a-body">
              <h2>Homepage sections</h2>
              <p>Choose which sections appear below the banners.</p>
              <div>
                {(Object.keys(sections) as (keyof typeof sections)[]).map((key) => (
                  <label className={"a-check " + s.switch} key={key}>
                    {sections[key]}
                    <input
                      type="checkbox"
                      checked={config.sections[key]}
                      onChange={(event) =>
                        change({ sections: { ...config.sections, [key]: event.target.checked } })
                      }
                    />
                  </label>
                ))}
              </div>
            </div>
            <div className="a-panel a-body">
              <div className={s.split}>
                <h2>Featured picks</h2>
                <small>{featuredIds.length} / 10</small>
              </div>
              <p>
                {featuredIds.length
                  ? "Adjust the display order with the arrows."
                  : "The store uses the catalog’s featured products until you choose a selection."}
              </p>
              <LoadState resource={catalog} />
              {featuredIds.length > 0 && (
                <>
                  <div>
                    {featuredIds.map((id, i) => {
                      const product = products.find((p) => p.id === id);
                      return (
                        <div className={s.pick} key={id}>
                          {product?.image && (
                            <Image src={product.image} width={42} height={42} alt="" unoptimized />
                          )}
                          <div>
                            <strong>{product?.name_en || id}</strong>
                            <small>{product?.active ? usd(product.price) : "Unavailable"}</small>
                          </div>
                          <button
                            aria-label={"Move pick " + (i + 1) + " up"}
                            disabled={!i}
                            onClick={() => change({ featuredIds: moved(featuredIds, i, -1) })}
                          >
                            <ArrowUp size={16} />
                          </button>
                          <button
                            aria-label={"Move pick " + (i + 1) + " down"}
                            disabled={i === featuredIds.length - 1}
                            onClick={() => change({ featuredIds: moved(featuredIds, i, 1) })}
                          >
                            <ArrowDown size={16} />
                          </button>
                          <button
                            aria-label={"Remove pick " + (i + 1)}
                            onClick={() => change({ featuredIds: featuredIds.filter((v) => v !== id) })}
                          >
                            <X size={16} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                  <button className={s.reset} onClick={() => change({ featuredIds: [] })}>
                    <RotateCcw size={15} />
                    Use catalog selection
                  </button>
                </>
              )}
              {featuredIds.length < 10 && catalog.data && (
                <>
                  <label>
                    Find products
                    <input
                      type="search"
                      placeholder="Search by name or ID"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </label>
                  {!available.length && <p>No matching active products.</p>}
                  <div>
                    {available.map((p) => (
                      <button
                        key={p.id}
                        className={s.pick}
                        onClick={() => {
                          change({ featuredIds: [...featuredIds, p.id] });
                          setQuery("");
                        }}
                      >
                        <Image src={p.image} width={42} height={42} alt="" unoptimized />
                        <span>
                          {p.name_en}
                          <small>
                            {usd(p.price)} · {p.stock} in stock
                          </small>
                        </span>
                        <b>Add</b>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
        {tab === 2 && (
          <div className={s.columns}>
            <div className={s.left}>
              <div className={s.split}>
                <h2>Top strip</h2>
                {languages}
              </div>
              <div className={s.strip}>
                <Truck size={17} />
                {draft[lang].trim() || announcements[lang]}
                <ArrowRight size={14} />
              </div>
              <small>Customers can tap the notice to open delivery options in the cart.</small>
            </div>
            <div className="a-panel a-body">
              <h2>Announcement</h2>
              {(["en", "so"] as const).map((code) => (
                <label key={code}>
                  {code === "en" ? "English" : "Somali"}
                  <input
                    value={draft[code]}
                    onFocus={() => setLang(code)}
                    placeholder={announcements[code]}
                    maxLength={100}
                    onChange={(e) => update({ [code]: e.target.value })}
                  />
                </label>
              ))}
              <p>Leave a field blank to restore the default notice.</p>
            </div>
          </div>
        )}
      </fieldset>
      <div className={s.footer} data-floating={dirty || !!error || success}>
        {error && (
          <div role="alert" className="a-alert">
            {error}
          </div>
        )}
        <div className={s.split}>
          <span role="status">{dirty ? "Unpublished edits" : success ? "Published" : "Up to date"}</span>
          <div className="a-flex">
            {dirty && (
              <button
                disabled={!!busy}
                className={s.reset}
                onClick={() => {
                  setDraft(published);
                  setError("");
                }}
              >
                Discard
              </button>
            )}
            <button disabled={!dirty || !!busy} className="a-btn primary" onClick={publish}>
              <Check size={16} />
              {busy === "publish" ? "Publishing…" : "Publish"}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

export default function Storefront() {
  const resource = useResource<Settings>("settings?admin=1");
  return resource.data ? <Studio settings={resource.data.settings} /> : <LoadState resource={resource} />;
}
