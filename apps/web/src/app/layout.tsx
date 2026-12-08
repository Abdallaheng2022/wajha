import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "وِجهة · Wajha — كل الفروع على خريطة واحدة",
  description: "ابحث عن شاورما أو صيدلية أو أي علامة، وشاهد كل فروعها في حيّك والفرع المفتوح الآن.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ar" dir="rtl" className="h-full antialiased">
      <body className="h-full">{children}</body>
    </html>
  );
}
