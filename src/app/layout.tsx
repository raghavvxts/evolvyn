import type { Metadata, Viewport } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: process.env.APP_NAME || "LifeOS",
  description: "A little clarity. A better day.",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f7f8f5",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
