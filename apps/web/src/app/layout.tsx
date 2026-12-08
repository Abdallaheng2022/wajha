import type { Metadata, Viewport } from "next";
// Self-hosted font files (bundled from npm): no request to Google Fonts.
import "@fontsource/ibm-plex-sans-arabic/400.css";
import "@fontsource/ibm-plex-sans-arabic/500.css";
import "@fontsource/ibm-plex-sans-arabic/600.css";
import "@fontsource/ibm-plex-sans-arabic/700.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "وِجهة · Wajha — كل الفروع على خريطة واحدة",
  description: "ابحث عن شاورما أو صيدلية أو أي علامة، وشاهد كل فروعها في حيّك والفرع المفتوح الآن.",
};

export const viewport: Viewport = { themeColor: "#0f4c5c", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ar" dir="rtl" className="h-full antialiased">
      <body className="h-full">{children}</body>
    </html>
  );
}
