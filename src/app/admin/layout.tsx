import type { Metadata } from "next";
import { ConsoleShell } from "@/components/admin/shell";
import "./admin.css";

export const metadata: Metadata = {
  title: "Mission Control | Carwo Gobsan",
  robots: { index: false, follow: false },
};
export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <ConsoleShell>{children}</ConsoleShell>;
}
