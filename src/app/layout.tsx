import type { Metadata, Viewport } from "next";
import "./globals.css";
import { headers } from "next/headers";
import { appearanceBootstrap } from "../components/theme/theme";
import { AppearanceProvider } from "../components/theme/provider";
export const metadata: Metadata = {
  title: process.env.APP_NAME || "Evolvyn",
  description: "Evolvyn — discover, learn, build.",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f4f1" },
    { media: "(prefers-color-scheme: dark)", color: "#151517" },
  ],
};
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{ __html: appearanceBootstrap }}
        />
      </head>
      <body>
        <AppearanceProvider>{children}</AppearanceProvider>
      </body>
    </html>
  );
}
