export const maxItems = 100;
export const placeholder = "/images/shop/logo.webp";
export const normalize = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");
export const absolutePhoto = (value: string) => {
  if (/^\/images\/shop\/[\w-]+\.(webp|png|jpe?g|avif)$/i.test(value)) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
};
