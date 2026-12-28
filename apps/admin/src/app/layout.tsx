import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "مصلى الأسماء — لوحة التحكم الإدارية",
  description:
    "لوحة الإدارة الموحدة لمنصة مصلى الأسماء (الجانب الحضوري ومقرأة آل أسماء).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
