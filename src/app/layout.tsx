import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { MobileTabBar } from "@/components/MobileTabBar";

export const metadata: Metadata = {
  title: "Geestory - Read Books in Every Genre for ₦100",
  description: "Nigeria's all-genre bookstore. Romance, thriller, fantasy, sci-fi, business and more — load your wallet and read for just ₦100 per book.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <Providers>
          {children}
          <MobileTabBar />
        </Providers>
      </body>
    </html>
  );
}