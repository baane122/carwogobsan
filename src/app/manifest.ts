import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Carwo Gobsan",
    short_name: "Carwo Gobsan",
    description: "Shop kitchenware and tableware for store pickup in Hargeisa or delivery across Somaliland.",
    categories: ["shopping", "lifestyle"],
    lang: "en",
    id: "/",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#e60000",
    scope: "/",
    icons: [
      { src: "/icons/192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Shop", url: "/products" },
      { name: "Cart", url: "/cart", description: "Review items and choose delivery or pickup" },
      { name: "Track order", url: "/track", description: "View orders saved on this device" },
    ],
  };
}
