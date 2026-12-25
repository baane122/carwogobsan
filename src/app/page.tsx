import { unstable_cache } from "next/cache";
import Home from "@/components/landing";
import { getCatalog } from "@/lib/api";
import { highlights, orderedCategories } from "@/lib/highlights";

// Start the correct photos from the initial HTML, before the live inventory
// check. Only the anonymous home preview is cached. The client still refreshes
// prices and stock, and checkout always verifies both on the server.
export const revalidate = 60;
const homePreview = unstable_cache(
  async () => {
    const { products, categories } = await getCatalog();
    const { featured, less } = highlights(products.filter((p) => p.active));
    return {
      categories: orderedCategories(categories),
      products: [...featured, ...less].map((p) => ({
        ...p,
        gallery: [],
        description_en: "",
        description_so: "",
      })),
    };
  },
  ["public-home-preview-v1"],
  { revalidate: 60 },
);

export default async function LandingPage() {
  return <Home preview={await homePreview()} />;
}
