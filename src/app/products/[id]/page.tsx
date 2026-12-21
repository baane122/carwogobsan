import { cache } from "react";
import { getProductById } from "@/lib/api";
import ProductClient from "./ProductClient";

const loadProduct = cache(getProductById);

type Props = { params: { id: string } };

export async function generateMetadata({ params }: Props) {
  const product = await loadProduct(params.id);
  if (!product) return { title: "Carwo Gobsan", robots: { index: false } };
  return {
    title: `${product.name_en} | Carwo Gobsan`,
    description: product.description_en,
    openGraph: {
      title: product.name_en,
      description: product.description_en,
      images: product.image ? [new URL(product.image, "https://carwogobsan.com").toString()] : [],
    },
  };
}

export default async function ProductPage({ params }: Props) {
  const initial = await loadProduct(params.id);
  return <ProductClient key={params.id} id={params.id} initial={initial} />;
}
