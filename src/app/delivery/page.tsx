import { permanentRedirect } from "next/navigation";

export default function LegacyDeliveryPage() {
  permanentRedirect("/cart#delivery");
}
