import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Analytics } from "@vercel/analytics/next";
import { Providers } from "@/components/Providers";
import { MobileTabBar } from "@/components/MobileTabBar";

export const metadata: Metadata = {
  metadataBase: new URL((process.env.NEXTAUTH_URL || "https://www.geestory.com.ng").replace(/\/$/, "")),
  title: {
    default: "Geestory — Read Nigerian Stories in Every Genre",
    template: "%s | Geestory",
  },
  description:
    "Nigeria's all-genre bookstore — romance, thrillers, fantasy, business and more. First chapters free, then pay per book or per chapter on serial stories.",
  keywords: [
    "Nigerian books online",
    "romance novels Nigeria",
    "thriller books",
    "fantasy books",
    "business books Nigeria",
    "read stories online Nigeria",
    "Lagos stories",
    "owambe",
  ],
  authors: [{ name: "Geestory" }],
  creator: "Geestory",
  publisher: "Geestory",
  applicationName: "Geestory",
  openGraph: {
    siteName: "Geestory",
    locale: "en_NG",
    type: "website",
    url: "/",
    title: "Geestory — Read Nigerian Stories in Every Genre",
    description:
      "Nigeria's all-genre bookstore — romance, thrillers, fantasy, business and more. First chapters free, then pay per book or per chapter on serial stories.",
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "Geestory — Nigerian stories in every genre",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Geestory — Read Nigerian Stories in Every Genre",
    description:
      "Nigeria's all-genre bookstore — romance, thrillers, fantasy, business and more. First chapters free, then pay per book or per chapter on serial stories.",
    images: ["/opengraph-image"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  alternates: {
    canonical: "/",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Required for env(safe-area-inset-*) to resolve on notched devices,
  // especially in the standalone PWA.
  viewportFit: "cover",
  themeColor: "#4A6B8A",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en-NG">
      <body>
        <Providers>
          {children}
          <MobileTabBar />
        </Providers>
        <Analytics />
      </body>
    </html>
  );
}