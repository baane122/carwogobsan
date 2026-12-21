import { readFileSync } from "node:fs";
import { join } from "node:path";
import { create, type Font } from "fontkit";
import sharp from "sharp";
import type { SharedSelection } from "./selection";

const shop = join(process.cwd(), "public/images/shop");
const bucket = "https://doxqagslabdcakbpppre.supabase.co/storage/v1/object/public/cg-images/";
const cream = "#fff8ed";
const burgundy = "#650d19";

// Convert the storefront's own typefaces to outlines. The image stays identical
// on hosts without system fonts, fontconfig or network access to a font CDN.
function font(file: string, weight: number) {
  const source = create(readFileSync(join(process.cwd(), "node_modules/@fontsource-variable", file)));
  if (!("getVariation" in source)) throw new Error("Expected a single font");
  return source.getVariation({ wght: weight });
}
function typefaces() {
  return {
    roman: font("fraunces/files/fraunces-latin-wght-normal.woff2", 580),
    italic: font("fraunces/files/fraunces-latin-wght-italic.woff2", 510),
    sans: font("dm-sans/files/dm-sans-latin-wght-normal.woff2", 710),
  };
}
let faces: ReturnType<typeof typefaces> | undefined;

function label(
  face: Font,
  text: string,
  size: number,
  x: number,
  y: number,
  width: number,
  color = burgundy,
) {
  const run = face.layout(text);
  const scale = Math.min(size / face.unitsPerEm, width / run.advanceWidth);
  let cursor = 0;
  const paths = run.glyphs.map((glyph, i) => {
    const { xOffset, yOffset, xAdvance } = run.positions[i];
    const offset = cursor + xOffset;
    cursor += xAdvance;
    return `<path transform="translate(${offset} ${yOffset})" d="${glyph.path.toSVG()}"/>`;
  });
  return `<g fill="${color}" transform="translate(${x} ${y}) scale(${scale} -${scale})">${paths.join("")}</g>`;
}

function svg(width: number, height: number, content: string) {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${content}</svg>`,
  );
}

async function sourceFor(image: string) {
  const local = /^\/images\/shop\/([a-z0-9_-]+\.webp)$/i.exec(image);
  if (local) return join(shop, local[1]);
  if (
    !image.startsWith(bucket) ||
    !/^[a-z0-9_-]+\.(?:jpe?g|png|webp|avif)$/i.test(image.slice(bucket.length))
  )
    return;
  const response = await fetch(image, {
    redirect: "error",
    signal: AbortSignal.timeout(1900),
    cache: "no-store",
  });
  const length = Number(response.headers.get("content-length"));
  if (!response.ok || !length || length > 5 * 1024 * 1024) return;
  return Buffer.from(await response.arrayBuffer());
}

async function tile(image: string, [left, top, size]: number[]) {
  const mask = svg(size, size, `<rect width="${size}" height="${size}" rx="28" fill="white"/>`);
  const render = async (source: string | Buffer) => {
    const input = await sharp(source, { limitInputPixels: 25000000 })
      .rotate()
      .resize(size, size, { fit: "contain", background: "#f6f4f2" })
      .flatten({ background: "#ffffff" })
      .composite([{ input: mask, blend: "dest-in" }])
      .png()
      .toBuffer();
    return { input, left, top };
  };
  const fallback = join(shop, "logo.webp");
  try {
    return await render((await sourceFor(image)) || fallback);
  } catch {
    return render(fallback);
  }
}

// One photograph gets a full frame. Two or three use offset frames, while
// larger selections show four distinct products and a badge for the rest.
const layouts = [
  [[611, 47, 536]],
  [
    [553, 83, 295],
    [863, 252, 295],
  ],
  [
    [554, 161, 308],
    [876, 40, 268],
    [876, 322, 268],
  ],
  [
    [575, 40, 268],
    [857, 40, 268],
    [575, 322, 268],
    [857, 322, 268],
  ],
];

export async function selectionImage({ so, quote, items, missing }: SharedSelection) {
  const photos = items.slice(0, 4);
  const positions = layouts[photos.length - 1];
  const pictures = await Promise.all(photos.map(({ image }, i) => tile(image, positions[i])));
  const logo = await sharp(join(shop, "wordmark.webp")).resize(287).png().toBuffer();
  const { roman, italic, sans } = (faces ??= typefaces());
  const count = items.reduce((n, item) => n + item.quantity, 0);
  const cents = items.reduce((n, item) => n + Math.round(item.price * 100) * item.quantity, 0);
  const number = so ? `${count} alaab` : `${count} item${count === 1 ? "" : "s"}`;
  const subtotal = so ? "Qiimaha alaabta" : "Subtotal";
  const title = so ? "Codsi" : quote ? "Quote" : "Order";
  const subtitle = so ? (quote ? "qiime" : "dalab") : "request";
  const canvas = svg(
    1200,
    630,
    `
    <defs>
      <linearGradient id="silk" x1="0" y1="0" x2="0.95" y2="1">
        <stop stop-color="#d92325"/><stop offset=".5" stop-color="#a70718"/><stop offset="1" stop-color="#590016"/>
      </linearGradient>
    </defs>
    <rect width="1200" height="630" fill="${cream}"/>
    <ellipse cx="1100" cy="315" rx="610" ry="792" fill="url(#silk)"/>
    <ellipse cx="1100" cy="315" rx="595" ry="777" fill="none" stroke="#ffd18e" stroke-opacity=".45" stroke-width="2"/>
    ${label(roman, title, 116, 55, 265, 410)}
    ${label(italic, subtitle, 113, 55, 370, 420, "#c51c21")}
    <path d="M62 440 H448" stroke="#ddbd9e" stroke-width="2"/>
    ${label(sans, number + (missing ? "" : "  ·  " + subtotal), 32, 60, 495, 404)}
    ${label(sans, missing ? (so ? "Ka hubi dukaanka" : "Check availability") : "$" + (cents / 100).toFixed(2), missing ? 43 : 73, 57, 576, 420)}
  `,
  );
  const layers: sharp.OverlayOptions[] = [{ input: logo, left: 60, top: 51, blend: "multiply" }, ...pictures];
  if (items.length > 4) {
    const more = svg(
      1200,
      630,
      `
      <circle cx="850" cy="315" r="62" fill="${burgundy}" stroke="${cream}" stroke-width="5"/>
      ${label(sans, "+" + (items.length - 4), 47, items.length > 13 ? 808 : 822, 331, 84, cream)}
    `,
    );
    layers.push({ input: more });
  }
  const photo = sharp(canvas).composite(layers);
  const bytes = await photo.jpeg({ quality: 85 }).toBuffer();
  return bytes.length < 300_000 ? bytes : sharp(bytes).jpeg({ quality: 65 }).toBuffer();
}
