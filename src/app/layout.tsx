import type { Metadata, Viewport } from "next";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/manrope";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/fraunces/wght-italic.css";
import "./globals.css";
import { LanguageProvider } from "@/components/language-context";
import { ShopProvider } from "@/lib/shop";
import { Storefront } from "@/components/storefront";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
};
export const metadata: Metadata = {
  metadataBase: new URL("https://carwogobsan.com"),
  title: "Carwo Gobsan | Kitchenware in Hargeisa",
  description:
    "Shop cookware, tea sets, glassware and tableware from Suuqa Hadhwanaag Mall, Hargeisa. Check delivery across Somaliland.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Carwo Gobsan", statusBarStyle: "default" },
  icons: { icon: "/icons/32.png", apple: "/icons/180.png" },
  openGraph: {
    title: "Carwo Gobsan",
    description: "Kitchenware and tableware from Hargeisa",
    images: ["/images/shop/collection.webp"],
    type: "website",
  },
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <LanguageProvider>
          <ShopProvider>
            <Storefront>{children}</Storefront>
          </ShopProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
