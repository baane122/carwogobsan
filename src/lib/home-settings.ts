// Public homepage configuration. Store only overrides so changing a price never
// leaves a hard-coded amount in a default campaign.
const ids = ["serve", "cookware", "tea", "rider"] as const;
type Scene = (typeof ids)[number];
const fields = {
  label_en: 42,
  label_so: 42,
  headline_en: 70,
  headline_so: 70,
  btn_en: 25,
  btn_so: 25,
  path: 300,
  image: 2048,
};
export type HomeSlide = { id: Scene; hidden?: boolean } & Partial<Record<keyof typeof fields, string>>;
const sections = { categories: true, featured: true, delivery: true, facebook: true, quote: true };
export type HomeConfig = {
  version: 1;
  slides: HomeSlide[];
  sections: typeof sections;
  featuredIds: string[];
};
const internal =
  /^\/(?:products(?:\/[a-zA-Z0-9_-]{1,150}|\?(?:category=[a-zA-Z0-9_-]{1,150}|featured=1|collection=facebook))?|cart(?:#delivery)?|track|about|contact|saved)$/;
export function validBannerImage(value: string) {
  if (!value || value.length > 2048 || /[\\\s]/.test(value)) return false;
  if (value.startsWith("/images/"))
    return /^\/images\/(?:[\w-]+\/)*[\w-]+\.(?:webp|jpe?g|png|avif)$/i.test(value);
  if (!value.startsWith("https://")) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}
function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
function parse(value: string): HomeConfig | null {
  if (!value || value.length > 18000) return null;
  let config: unknown;
  try {
    config = JSON.parse(value);
  } catch {
    return null;
  }
  if (!isObject(config) || config.version !== 1 || Object.keys(config).length !== 4) return null;
  const { slides, featuredIds, sections: visibility } = config;
  if (
    !isObject(visibility) ||
    Object.keys(visibility).length !== Object.keys(sections).length ||
    !Object.keys(sections).every((k) => typeof visibility[k] === "boolean")
  )
    return null;
  if (
    !Array.isArray(featuredIds) ||
    featuredIds.length > 10 ||
    new Set(featuredIds).size !== featuredIds.length ||
    !featuredIds.every((id: unknown) => typeof id === "string" && /^[a-zA-Z0-9_-]{1,150}$/.test(id))
  )
    return null;
  if (!Array.isArray(slides) || slides.length !== ids.length) return null;
  for (const slide of slides) {
    if (!isObject(slide) || !ids.some((id) => slide.id === id)) return null;
    for (const [key, text] of Object.entries(slide)) {
      if (key === "id" || (key === "hidden" && typeof text === "boolean")) continue;
      if (
        !Object.hasOwn(fields, key) ||
        typeof text !== "string" ||
        text.length > fields[key as keyof typeof fields]
      )
        return null;
      if (key === "path" && !internal.test(text)) return null;
      if (key === "image" && !validBannerImage(text)) return null;
    }
  }
  if (!slides.some((slide) => !slide.hidden) || new Set(slides.map((slide) => slide.id)).size !== ids.length)
    return null;
  return config as HomeConfig;
}

export function validHomeConfig(raw: string) {
  return parse(raw) !== null;
}

export function homeSettings(settings: Record<string, string>): HomeConfig {
  const saved = parse(settings.home_config);
  if (saved) return saved;
  const slides: HomeSlide[] = ids.map((id) => ({ id }));
  if (settings.hero_en) slides[0].headline_en = settings.hero_en.slice(0, 70);
  if (settings.hero_so) slides[0].headline_so = settings.hero_so.slice(0, 70);
  if (validBannerImage(settings.hero_image)) slides[0].image = settings.hero_image;
  return { version: 1, slides, sections: { ...sections }, featuredIds: [] };
}

export function homeSlides(config: HomeConfig, so: boolean, jug?: { stock: number; price: number }) {
  return config.slides
    .filter((s) => !s.hidden)
    .map((s) => {
      const headline = (so ? s.headline_so : s.headline_en) || "";
      const custom = !!(s.image || headline || s.path);
      const available = jug && jug.stock > 0 && !custom;
      const price = available ? "$" + jug.price.toFixed(2).replace(/\.00$/, "") : "";
      const defaults = {
        serve: {
          label: available
            ? so
              ? "Jig iyo 6 koob"
              : "Jug + 6 glasses"
            : so
              ? "Carwo Gobsan"
              : "The Gobsan collection",
          first: so ? "Qurxi" : "Serve in",
          last: so ? "miiska." : "style.",
          btn: available ? (so ? "Iibso · " : "Shop set · ") + price : so ? "Hadda iibso" : "Shop now",
          path: available ? "/products/juice-service" : "/products",
          image: "/images/shop/serve.webp",
        },
        cookware: {
          label: so ? "Qalabka jikada" : "The cookware collection",
          first: so ? "Jikada" : "Kitchen",
          last: so ? "gurigaaga" : "essentials",
          btn: so ? "Hadda iibso" : "Shop cookware",
          path: "/products?category=cookware",
          image: "/images/shop/collection.webp",
        },
        tea: {
          label: so ? "Koobab iyo tarmuusyo" : "Tea sets & flasks",
          first: so ? "Waqtiga" : "Time for",
          last: so ? "shaaha" : "tea",
          btn: so ? "Eeg alaabta" : "Shop tea sets",
          path: "/products?category=koobab-shaah",
          image: "/images/shop/tea.webp",
        },
        rider: {
          label: so ? "Gaadhsiinta" : "Delivery & pickup",
          first: so ? "Ilaa" : "To your",
          last: so ? "gurigaaga" : "doorstep",
          btn: so ? "Eeg qiimaha" : "Check delivery",
          path: "/cart#delivery",
          image: "/images/shop/rider.webp",
        },
      }[s.id];
      return {
        ...defaults,
        id: s.id,
        scene: s.image ? "custom" : s.id,
        headline,
        label: (so ? s.label_so : s.label_en) || defaults.label,
        btn: (so ? s.btn_so : s.btn_en) || defaults.btn,
        path: s.path || defaults.path,
        image: s.image || defaults.image,
      };
    });
}
