import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Stock Discrepancy Log",
  description: "Warehouse stock discrepancy tracking.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
