import Home from "@/components/landing";
import { categories, products } from "@/lib/data";
import { highlights, orderedCategories } from "@/lib/highlights";

export default function LandingPage() {
  // Render the visible collections immediately without embedding the entire
  // inventory or its long descriptions in the shared layout.
  const { featured, less } = highlights(products.filter((product) => product.active));
  const preview = {
    categories: orderedCategories(categories),
    products: [...featured, ...less].map((p) => ({ ...p, description_en: "", description_so: "" })),
  };
  return <Home preview={preview} />;
}
