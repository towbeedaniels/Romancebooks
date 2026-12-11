import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { MobileTabBar } from "@/components/MobileTabBar";

export const metadata: Metadata = {
  title: "RomanceBooks - Read Romance Novels for ₦100",
  description: "Nigeria's premier romance novel reading platform. Load your wallet and read romantic stories for just ₦100.",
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