// The existing image field is always the cover. A gallery contains only
// additional angles, in their display order.
export const maxGalleryPhotos = 9;

export function validGalleryPhoto(value: string): boolean {
  if (!value || value.length > 2048 || /[\\\s\u0000-\u001f\u007f]/.test(value)) return false;
  if (/^\/images\/shop\/[\w-]+\.(webp|png|jpe?g|avif)$/i.test(value)) return true;
  if (!/^https:\/\/[^/?#@]+(?:[/?#]|$)/i.test(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}
