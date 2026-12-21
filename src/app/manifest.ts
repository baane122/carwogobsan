import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Carwo Gobsan",
    short_name: "Carwo Gobsan",
    description: "Kitchenware and tableware from Hargeisa",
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
      { name: "Delivery", url: "/delivery" },
      { name: "Cart", url: "/cart" },
    ],
  };
}
