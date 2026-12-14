import type { Metadata } from "next";
import { Providers } from "@/components/Providers";
import styles from "./admin.module.css";

export const metadata: Metadata = {
  title: "Admin Panel - Geestory",
  description: "Admin panel for managing books and sales",
  robots: { index: false, follow: false },
};

export default function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <Providers>
      <div className={styles.layout}>
        <main className={styles.main}>
          {children}
        </main>
      </div>
    </Providers>
  );
}
