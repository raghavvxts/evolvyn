import type { Metadata, Viewport } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: process.env.APP_NAME || "Evolvyn",
  description: "Evolvyn — discover, learn, build.",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f8f9fc",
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
