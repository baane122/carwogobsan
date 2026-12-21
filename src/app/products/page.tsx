import { Suspense } from "react";
import Catalog from "@/components/catalog/catalog";
import ProductsLoading from "./loading";

export const metadata = { title: "Shop | Carwo Gobsan" };

export default function ProductsPage() {
  return (
    <Suspense fallback={<ProductsLoading />}>
      <Catalog />
    </Suspense>
  );
}
