import { Header } from "@/components/admin/console";
import MediaLibrary from "@/components/admin/media-library";

export default function Media() {
  return (
    <>
      <Header
        title="Media library"
        sub="Upload photos once and reuse them in products, categories and homepage banners."
      />
      <div className="a-panel a-pad">
        <MediaLibrary />
      </div>
    </>
  );
}
