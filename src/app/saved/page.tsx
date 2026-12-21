import { Suspense } from "react";
import Catalog from "@/components/catalog/catalog";
import ProductsLoading from "../products/loading";

export const metadata = { title: "Saved items | Carwo Gobsan", robots: { index: false } };

export default function SavedPage() {
  return (
    <Suspense fallback={<ProductsLoading />}>
      <Catalog savedOnly />
    </Suspense>
  );
}
