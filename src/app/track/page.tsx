import { Tracking } from "@/components/tracking/tracking";

export const metadata = {
  title: "Track your order | Carwo Gobsan",
  robots: { index: false, follow: false },
};

export default function TrackPage() {
  return <Tracking rider={false} />;
}
