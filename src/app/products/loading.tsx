import { LoadingGrid } from "@/components/catalog/catalog";
import s from "@/components/catalog/catalog.module.css";

export default function ProductsLoading() {
  return (
    <div className={s.page}>
      <LoadingGrid />
    </div>
  );
}
