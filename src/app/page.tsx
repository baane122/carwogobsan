import Home from "@/components/landing";
import { getCatalog } from "@/lib/api";
import { highlights, orderedCategories } from "@/lib/highlights";

// Start the current photos from the initial HTML. The shop still refreshes
// live prices and inventory in the browser and verifies both at checkout.
export const revalidate = 60;

export default async function LandingPage() {
  const { products, categories } = await getCatalog(undefined, true);
  const { featured, less } = highlights(products.filter((p) => p.active));
  const preview = {
    categories: orderedCategories(categories),
    products: [...featured, ...less].map((p) => ({
      ...p,
      gallery: [],
      description_en: "",
      description_so: "",
    })),
  };
  return <Home preview={preview} />;
}
