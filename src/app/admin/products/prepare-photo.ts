// Smaller catalog photos pass through unchanged. Resize phone originals before
// sending them to the upload route, keeping room for multipart form headers.
const safeBytes = 4 * 1024 * 1024;

function encode(canvas: HTMLCanvasElement, mime: string) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, mime, 0.89));
}

export async function preparePhoto(file: File) {
  const phone = /^image\/hei[cf]$/.test(file.type) || /\.hei[cf]$/i.test(file.name);
  if (!phone && !/^image\/(jpeg|png|avif|webp)$/.test(file.type))
    throw Error("Choose a JPEG, PNG, WebP or AVIF image.");
  if (!file.size) throw Error("The file is empty.");
  if (file.size <= safeBytes && !phone) return file;

  const url = URL.createObjectURL(file);
  const image = new Image();
  const canvas = document.createElement("canvas");
  try {
    image.src = url;
    await image.decode().catch(() => {
      throw Error(
        phone
          ? "This browser can’t open HEIC. Export as JPEG first."
          : "Choose a smaller image or export as JPEG.",
      );
    });
    const ratio = Math.min(1, 2000 / Math.max(image.naturalWidth, image.naturalHeight));
    canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error("Try a smaller photo.");
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    let result = await encode(canvas, "image/webp");
    if (!result || result.size > safeBytes) {
      // Safari can fall back to PNG. Composite transparent pixels onto white
      // when a large image still needs JPEG compression.
      ctx.globalCompositeOperation = "destination-over";
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      result = await encode(canvas, "image/jpeg");
    }
    if (!result || result.size > safeBytes) throw Error("Choose a smaller photo.");
    return new File([result], file.name.replace(/\.[^.]+$/, "") + "." + result.type.slice(6), {
      type: result.type,
    });
  } finally {
    canvas.width = canvas.height = 0;
    URL.revokeObjectURL(url);
  }
}
